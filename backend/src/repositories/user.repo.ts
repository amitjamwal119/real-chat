import { Pool, PoolClient } from 'pg';
import { UserPublic } from '@chat/shared';
import { pool } from '../db/pool';

type DbExecutor = Pool | PoolClient;

export interface UserWithPassword extends UserPublic {
  passwordHash: string;
}

interface UserRow {
  id: string;
  username: string;
  email: string;
  avatar_url: string | null;
  password_hash?: string;
  last_seen_at: Date | null;
  created_at: Date;
}

function toUserPublic(row: UserRow): UserPublic {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    avatarUrl: row.avatar_url ?? null,
    lastSeenAt: row.last_seen_at ? row.last_seen_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
  };
}

export async function createUser(
  username: string,
  email: string,
  passwordHash: string,
  db: DbExecutor = pool
): Promise<UserPublic> {
  const { rows } = await db.query<UserRow>(
    `INSERT INTO users (username, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, username, email, avatar_url, last_seen_at, created_at`,
    [username, email, passwordHash]
  );
  return toUserPublic(rows[0]);
}

export async function findUserByEmail(
  email: string,
  db: DbExecutor = pool
): Promise<UserWithPassword | null> {
  const { rows } = await db.query<UserRow>(
    `SELECT id, username, email, avatar_url, password_hash, last_seen_at, created_at
     FROM users
     WHERE email = $1`,
    [email]
  );
  if (rows.length === 0) return null;

  const row = rows[0];
  return {
    ...toUserPublic(row),
    passwordHash: row.password_hash!,
  };
}

export async function findUserById(
  id: string,
  db: DbExecutor = pool
): Promise<UserPublic | null> {
  const { rows } = await db.query<UserRow>(
    `SELECT id, username, email, avatar_url, last_seen_at, created_at
     FROM users
     WHERE id = $1`,
    [id]
  );
  return rows.length > 0 ? toUserPublic(rows[0]) : null;
}

export async function updateLastSeen(
  userId: string,
  db: DbExecutor = pool
): Promise<void> {
  await db.query(
    `UPDATE users
     SET last_seen_at = NOW()
     WHERE id = $1`,
    [userId]
  );
}

export async function searchUsers(
  query: string,
  excludeUserId: string,
  db: DbExecutor = pool
): Promise<UserPublic[]> {
  const { rows } = await db.query<UserRow>(
    `SELECT id, username, email, avatar_url, last_seen_at, created_at
     FROM users
     WHERE id <> $1
       AND (username ILIKE $2 OR email ILIKE $2)
     ORDER BY username ASC
     LIMIT 20`,
    [excludeUserId, `%${query}%`]
  );
  return rows.map(toUserPublic);
}

export async function updateUserProfile(
  userId: string,
  username: string,
  avatarUrl: string | null | undefined,
  db: DbExecutor = pool
): Promise<UserPublic | null> {
  const { rows } = await db.query<UserRow>(
    `UPDATE users
     SET username = $1,
         avatar_url = CASE WHEN $2::boolean THEN $3 ELSE avatar_url END
     WHERE id = $4
     RETURNING id, username, email, avatar_url, last_seen_at, created_at`,
    [username, avatarUrl !== undefined, avatarUrl ?? null, userId]
  );
  return rows.length > 0 ? toUserPublic(rows[0]) : null;
}
