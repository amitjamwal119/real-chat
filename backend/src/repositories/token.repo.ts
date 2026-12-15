import { Pool, PoolClient } from 'pg';
import { pool } from '../db/pool';

type DbExecutor = Pool | PoolClient;

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revoked: boolean;
  createdAt: Date;
}

interface RefreshTokenRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  revoked: boolean;
  created_at: Date;
}

function toRecord(row: RefreshTokenRow): RefreshTokenRecord {
  return {
    id: row.id,
    userId: row.user_id,
    tokenHash: row.token_hash,
    expiresAt: row.expires_at,
    revoked: row.revoked,
    createdAt: row.created_at,
  };
}

export async function createRefreshToken(
  userId: string,
  tokenHash: string,
  expiresAt: Date,
  db: DbExecutor = pool
): Promise<RefreshTokenRecord> {
  const { rows } = await db.query<RefreshTokenRow>(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)
     RETURNING id, user_id, token_hash, expires_at, revoked, created_at`,
    [userId, tokenHash, expiresAt]
  );
  return toRecord(rows[0]);
}

export async function findRefreshTokenByHash(
  tokenHash: string,
  db: DbExecutor = pool
): Promise<RefreshTokenRecord | null> {
  const { rows } = await db.query<RefreshTokenRow>(
    `SELECT id, user_id, token_hash, expires_at, revoked, created_at
     FROM refresh_tokens
     WHERE token_hash = $1`,
    [tokenHash]
  );
  return rows.length > 0 ? toRecord(rows[0]) : null;
}

export async function revokeRefreshToken(
  id: string,
  db: DbExecutor = pool
): Promise<void> {
  await db.query(
    `UPDATE refresh_tokens
     SET revoked = TRUE
     WHERE id = $1`,
    [id]
  );
}

export async function revokeAllUserTokens(
  userId: string,
  db: DbExecutor = pool
): Promise<void> {
  await db.query(
    `UPDATE refresh_tokens
     SET revoked = TRUE
     WHERE user_id = $1 AND revoked = FALSE`,
    [userId]
  );
}
