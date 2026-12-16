import { Pool, PoolClient } from 'pg';
import { MessageDTO } from '@chat/shared';
import { pool } from '../db/pool';

type DbExecutor = Pool | PoolClient;

export interface MessageWithSender extends MessageDTO {
  senderUsername: string;
}

interface MessageRow {
  id: string;
  room_id: string;
  sender_id: string;
  sender_username?: string;
  content: string;
  created_at: Date;
}

function toMessageDTO(row: MessageRow): MessageDTO {
  return {
    id: row.id,
    roomId: row.room_id,
    senderId: row.sender_id,
    content: row.content,
    createdAt: row.created_at.toISOString(),
  };
}

export async function createMessage(
  roomId: string,
  senderId: string,
  content: string,
  db: DbExecutor = pool
): Promise<MessageDTO> {
  const { rows } = await db.query<MessageRow>(
    `INSERT INTO messages (room_id, sender_id, content)
     VALUES ($1, $2, $3)
     RETURNING id, room_id, sender_id, content, created_at`,
    [roomId, senderId, content]
  );
  return toMessageDTO(rows[0]);
}

export async function getRoomMessages(
  roomId: string,
  cursor?: string,
  limit = 20,
  db: DbExecutor = pool
): Promise<{ messages: MessageWithSender[]; nextCursor: string | null }> {
  const safeLimit = Math.min(Math.max(limit, 1), 100);

  const params: unknown[] = [roomId];
  let cursorClause = '';
  if (cursor) {
    params.push(cursor);
    cursorClause = `AND m.created_at < $${params.length}`;
  }
  params.push(safeLimit + 1);

  const { rows } = await db.query<MessageRow>(
    `SELECT m.id, m.room_id, m.sender_id, u.username AS sender_username, m.content, m.created_at
     FROM messages m
     INNER JOIN users u ON u.id = m.sender_id
     WHERE m.room_id = $1 ${cursorClause}
     ORDER BY m.created_at DESC
     LIMIT $${params.length}`,
    params
  );

  const hasMore = rows.length > safeLimit;
  const sliced = hasMore ? rows.slice(0, safeLimit) : rows;
  const nextCursor = hasMore
    ? sliced[sliced.length - 1].created_at.toISOString()
    : null;

  const messages: MessageWithSender[] = sliced.map((row) => ({
    ...toMessageDTO(row),
    senderUsername: row.sender_username!,
  }));

  return { messages, nextCursor };
}
