import { Router, Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.middleware';
import { findUserById, updateUserProfile } from '../repositories/user.repo';

export const userRouter = Router();

userRouter.use(requireAuth);

const updateProfileSchema = z.object({
  username: z.string().trim().min(3).max(50),
  avatarUrl: z.string().max(300000).nullable().optional(),
});

userRouter.get('/me', async (req: AuthenticatedRequest, res: Response) => {
  const user = await findUserById(req.userId!);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ user });
});

userRouter.patch('/me', async (req: AuthenticatedRequest, res: Response) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const user = await updateUserProfile(
      req.userId!,
      parsed.data.username,
      parsed.data.avatarUrl
    );
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user });
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code: string }).code === '23505'
    ) {
      res.status(409).json({ error: 'Username is already taken' });
      return;
    }
    throw err;
  }
});
