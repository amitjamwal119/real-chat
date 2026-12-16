import { Router, Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.middleware';
import {
  createRoom,
  findOrCreateDM,
  getUserRooms,
  isRoomMember,
} from '../repositories/room.repo';
import { getRoomMessages } from '../repositories/message.repo';
import { searchUsers } from '../repositories/user.repo';

export const roomRouter = Router();

roomRouter.use(requireAuth);

const createRoomSchema = z.object({
  name: z.string().trim().min(1).max(100).nullable().optional(),
  description: z.string().trim().max(500).nullable().optional(),
  isGroup: z.boolean().optional().default(false),
  memberIds: z.array(z.string().uuid()).min(1),
});

const dmSchema = z.object({
  targetUserId: z.string().uuid(),
});

roomRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  const rooms = await getUserRooms(req.userId!);
  res.json({ rooms });
});

roomRouter.get(
  '/users/search',
  async (req: AuthenticatedRequest, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      res.json({ users: [] });
      return;
    }
    const users = await searchUsers(q, req.userId!);
    res.json({ users });
  }
);

roomRouter.post('/dm', async (req: AuthenticatedRequest, res: Response) => {
  const parsed = dmSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const room = await findOrCreateDM(req.userId!, parsed.data.targetUserId);
  res.status(200).json({ room });
});

roomRouter.post('/', async (req: AuthenticatedRequest, res: Response) => {
  const parsed = createRoomSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { name = null, description = null, isGroup, memberIds } = parsed.data;
  const allMembers = [...new Set([req.userId!, ...memberIds])];

  const room = await createRoom(
    isGroup ? name : null,
    isGroup ? description : null,
    isGroup,
    allMembers
  );
  res.status(201).json({ room });
});

roomRouter.get(
  '/:roomId/messages',
  async (req: AuthenticatedRequest, res: Response) => {
    const roomId = String(req.params.roomId);
    const isMember = await isRoomMember(roomId, req.userId!);
    if (!isMember) {
      res.status(403).json({ error: 'Not a member of this room' });
      return;
    }

    const cursor =
      typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
    const limit =
      typeof req.query.limit === 'string'
        ? parseInt(req.query.limit, 10) || 20
        : 20;

    const data = await getRoomMessages(roomId, cursor, limit);
    res.json(data);
  }
);
