// Shared TypeScript types between backend and frontend

export interface UserPublic {
  id: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  lastSeenAt: string | null;
  createdAt: string;
}

export interface RoomDTO {
  id: string;
  name: string | null;
  description: string | null;
  isGroup: boolean;
  memberCount: number;
  otherUsername?: string | null;
  createdAt: string;
}

export interface MessageDTO {
  id: string;
  roomId: string;
  senderId: string;
  senderUsername?: string;
  content: string;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: UserPublic;
}

// Socket.IO typed events
export interface ServerToClientEvents {
  new_message: (message: MessageDTO) => void;
  user_typing: (payload: { roomId: string; userId: string; isTyping: boolean }) => void;
  message_read: (payload: { roomId: string; userId: string; lastReadMessageId: string }) => void;
  presence_update: (payload: { userId: string; status: 'online' | 'offline'; lastSeenAt?: string }) => void;
}

export interface ClientToServerEvents {
  send_message: (
    payload: { roomId: string; content: string },
    callback?: (res: { ok: boolean; error?: string; message?: MessageDTO }) => void
  ) => void;
  typing_start: (payload: { roomId: string }) => void;
  typing_stop: (payload: { roomId: string }) => void;
  mark_as_read: (payload: { roomId: string; messageId: string }) => void;
}
