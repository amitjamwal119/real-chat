import http from 'http';
import { Server, Socket } from 'socket.io';
import { ClientToServerEvents, ServerToClientEvents } from '@chat/shared';
import { verifyAccessToken } from '../utils/auth';
import {
  getUserRooms,
  isRoomMember,
  updateLastRead,
} from '../repositories/room.repo';
import { createMessage } from '../repositories/message.repo';
import { findUserById, updateLastSeen } from '../repositories/user.repo';

type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents> & {
  data: { userId: string };
};

export function initSocketServer(httpServer: http.Server): Server {
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(
    httpServer,
    {
      cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        credentials: true,
      },
    }
  );

  // 1. Handshake JWT authentication
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) {
      return next(new Error('Authentication token required'));
    }

    try {
      const { sub } = verifyAccessToken(token);
      socket.data.userId = sub;
      next();
    } catch {
      next(new Error('Invalid or expired access token'));
    }
  });

  io.on('connection', async (rawSocket) => {
    const socket = rawSocket as TypedSocket;
    const userId = socket.data.userId;

    // 2. Auto-join all active rooms for this user
    try {
      const rooms = await getUserRooms(userId);
      for (const room of rooms) {
        await socket.join(room.id);
      }
      io.emit('presence_update', { userId, status: 'online' });
    } catch (err) {
      console.error('Socket room auto-join error:', err);
    }

    // 3. Send message: verify membership, persist to PostgreSQL, broadcast
    socket.on('send_message', async ({ roomId, content }, callback) => {
      try {
        const trimmed = content?.trim();
        if (!trimmed) {
          callback?.({ ok: false, error: 'Message cannot be empty' });
          return;
        }

        const member = await isRoomMember(roomId, userId);
        if (!member) {
          callback?.({ ok: false, error: 'Not a member of this room' });
          return;
        }

        const [message, sender] = await Promise.all([
          createMessage(roomId, userId, trimmed),
          findUserById(userId),
        ]);
        const enriched = {
          ...message,
          senderUsername: sender?.username,
        };
        io.to(roomId).emit('new_message', enriched);
        callback?.({ ok: true, message: enriched });
      } catch (err) {
        console.error('send_message error:', err);
        callback?.({ ok: false, error: 'Failed to send message' });
      }
    });

    // 4. Typing indicators
    socket.on('typing_start', ({ roomId }) => {
      socket.to(roomId).emit('user_typing', { roomId, userId, isTyping: true });
    });

    socket.on('typing_stop', ({ roomId }) => {
      socket.to(roomId).emit('user_typing', { roomId, userId, isTyping: false });
    });

    // 5. Read receipts
    socket.on('mark_as_read', async ({ roomId, messageId }) => {
      try {
        const member = await isRoomMember(roomId, userId);
        if (!member) return;

        await updateLastRead(roomId, userId, messageId);
        io.to(roomId).emit('message_read', {
          roomId,
          userId,
          lastReadMessageId: messageId,
        });
      } catch (err) {
        console.error('mark_as_read error:', err);
      }
    });

    // 6. Presence tracking on disconnect
    socket.on('disconnect', async () => {
      try {
        await updateLastSeen(userId);
        io.emit('presence_update', {
          userId,
          status: 'offline',
          lastSeenAt: new Date().toISOString(),
        });
      } catch (err) {
        console.error('disconnect presence error:', err);
      }
    });
  });

  return io;
}
