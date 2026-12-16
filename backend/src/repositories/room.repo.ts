import { Pool, PoolClient } from 'pg';
import { RoomDTO } from '@chat/shared';
import { pool } from '../db/pool';
import { withTransaction } from '../db/transaction';

type DbExecutor = Pool | PoolClient;

interface RoomRow {
  id: string;
  name: string | null;
  description: string | null;
  is_group: boolean;
  member_count?: number;
  other_username?: string | null;
  created_at: Date;
}

function toRoomDTO(row: RoomRow): RoomDTO {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? null,
    isGroup: row.is_group,
    memberCount: Number(row.member_count ?? 0),
    otherUsername: row.other_username ?? null,
    createdAt: row.created_at.toISOString(),
  };
}

export async function createRoom(
  name: string | null,
  description: string | null,
  isGroup: boolean,
  memberIds: string[]
): Promise<RoomDTO> {
  return withTransaction(async (client) => {
    const { rows } = await client.query<RoomRow>(
      `INSERT INTO rooms (name, description, is_group)
       VALUES ($1, $2, $3)
       RETURNING id, name, description, is_group, created_at`,
      [name, description, isGroup]
    );

    const uniqueMembers = [...new Set(memberIds)];
    for (const userId of uniqueMembers) {
      await client.query(
        `INSERT INTO room_members (room_id, user_id)
         VALUES ($1, $2)
         ON CONFLICT (room_id, user_id) DO NOTHING`,
        [rows[0].id, userId]
      );
    }

    return toRoomDTO({ ...rows[0], member_count: uniqueMembers.length });
  });
}

export async function findOrCreateDM(
  userA: string,
  userB: string
): Promise<RoomDTO> {
  const existing = await pool.query<RoomRow>(
    `SELECT r.id, r.name, r.description, r.is_group, r.created_at,
            (SELECT COUNT(*)::int FROM room_members rm_all WHERE rm_all.room_id = r.id) AS member_count,
            (SELECT u.username FROM room_members rm_other INNER JOIN users u ON u.id = rm_other.user_id WHERE rm_other.room_id = r.id AND rm_other.user_id <> $1 LIMIT 1) AS other_username
     FROM rooms r
     INNER JOIN room_members rm1 ON rm1.room_id = r.id AND rm1.user_id = $1
     INNER JOIN room_members rm2 ON rm2.room_id = r.id AND rm2.user_id = $2
     WHERE r.is_group = FALSE
     LIMIT 1`,
    [userA, userB]
  );

  if (existing.rows.length > 0) {
    return toRoomDTO(existing.rows[0]);
  }

  return createRoom(null, null, false, [userA, userB]);
}

export async function getUserRooms(
  userId: string,
  db: DbExecutor = pool
): Promise<RoomDTO[]> {
  const { rows } = await db.query<RoomRow>(
    `SELECT r.id, r.name, r.description, r.is_group, r.created_at,
            (SELECT COUNT(*)::int FROM room_members rm_all WHERE rm_all.room_id = r.id) AS member_count,
            (SELECT u.username FROM room_members rm_other INNER JOIN users u ON u.id = rm_other.user_id WHERE rm_other.room_id = r.id AND rm_other.user_id <> $1 LIMIT 1) AS other_username
     FROM rooms r
     INNER JOIN room_members rm ON rm.room_id = r.id
     WHERE rm.user_id = $1
     ORDER BY r.created_at DESC`,
    [userId]
  );
  return rows.map(toRoomDTO);
}

export async function isRoomMember(
  roomId: string,
  userId: string,
  db: DbExecutor = pool
): Promise<boolean> {
  const { rows } = await db.query(
    `SELECT 1
     FROM room_members
     WHERE room_id = $1 AND user_id = $2`,
    [roomId, userId]
  );
  return rows.length > 0;
}

export async function updateLastRead(
  roomId: string,
  userId: string,
  messageId: string,
  db: DbExecutor = pool
): Promise<void> {
  await db.query(
    `UPDATE room_members
     SET last_read_message_id = $1
     WHERE room_id = $2 AND user_id = $3`,
    [messageId, roomId, userId]
  );
}
