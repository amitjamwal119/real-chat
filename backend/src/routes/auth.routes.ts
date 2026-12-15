import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { AuthResponse } from '@chat/shared';
import { withTransaction } from '../db/transaction';
import {
  createUser,
  findUserByEmail,
  findUserById,
} from '../repositories/user.repo';
import {
  createRefreshToken,
  findRefreshTokenByHash,
  revokeAllUserTokens,
  revokeRefreshToken,
} from '../repositories/token.repo';
import {
  generateRefreshToken,
  hashPassword,
  hashToken,
  signAccessToken,
  verifyPassword,
} from '../utils/auth';

export const authRouter = Router();

const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const registerSchema = z.object({
  username: z.string().trim().min(3).max(50),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

function setRefreshCookie(res: Response, token: string): void {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: REFRESH_TTL_MS,
    path: '/api/auth',
  });
}

function clearRefreshCookie(res: Response): void {
  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/api/auth',
  });
}

authRouter.post('/register', async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { username, email, password } = parsed.data;
  const passwordHash = await hashPassword(password);
  const rawRefreshToken = generateRefreshToken();
  const refreshHash = hashToken(rawRefreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  try {
    const user = await withTransaction(async (client) => {
      const created = await createUser(username, email, passwordHash, client);
      await createRefreshToken(created.id, refreshHash, expiresAt, client);
      return created;
    });

    const accessToken = signAccessToken(user.id);
    setRefreshCookie(res, rawRefreshToken);
    const body: AuthResponse = { accessToken, user };
    res.status(201).json(body);
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code: string }).code === '23505'
    ) {
      res.status(409).json({ error: 'Username or email already in use' });
      return;
    }
    throw err;
  }
});

authRouter.post('/login', async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { email, password } = parsed.data;
  const userWithPass = await findUserByEmail(email);
  if (!userWithPass || !(await verifyPassword(password, userWithPass.passwordHash))) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const rawRefreshToken = generateRefreshToken();
  const refreshHash = hashToken(rawRefreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  await createRefreshToken(userWithPass.id, refreshHash, expiresAt);

  const { passwordHash: _, ...user } = userWithPass;
  const accessToken = signAccessToken(user.id);
  setRefreshCookie(res, rawRefreshToken);
  const body: AuthResponse = { accessToken, user };
  res.json(body);
});

authRouter.post('/refresh', async (req: Request, res: Response) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  if (!rawToken) {
    res.status(401).json({ error: 'Missing refresh token' });
    return;
  }

  const tokenHash = hashToken(rawToken);

  const result = await withTransaction(async (client) => {
    const record = await findRefreshTokenByHash(tokenHash, client);
    if (!record) {
      return { status: 'invalid' as const };
    }

    // Replay-attack detection: a previously rotated/revoked token was reused
    if (record.revoked) {
      await revokeAllUserTokens(record.userId, client);
      return { status: 'reused' as const };
    }

    if (record.expiresAt.getTime() <= Date.now()) {
      await revokeRefreshToken(record.id, client);
      return { status: 'expired' as const };
    }

    await revokeRefreshToken(record.id, client);

    const newRawToken = generateRefreshToken();
    const newHash = hashToken(newRawToken);
    const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);
    await createRefreshToken(record.userId, newHash, expiresAt, client);

    const user = await findUserById(record.userId, client);
    if (!user) {
      return { status: 'invalid' as const };
    }

    return { status: 'ok' as const, newRawToken, user };
  });

  if (result.status !== 'ok') {
    clearRefreshCookie(res);
    res.status(401).json({ error: 'Invalid or expired refresh token' });
    return;
  }

  const accessToken = signAccessToken(result.user.id);
  setRefreshCookie(res, result.newRawToken);
  const body: AuthResponse = { accessToken, user: result.user };
  res.json(body);
});

authRouter.post('/logout', async (req: Request, res: Response) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  if (rawToken) {
    const record = await findRefreshTokenByHash(hashToken(rawToken));
    if (record && !record.revoked) {
      await revokeRefreshToken(record.id);
    }
  }
  clearRefreshCookie(res);
  res.status(204).send();
});
