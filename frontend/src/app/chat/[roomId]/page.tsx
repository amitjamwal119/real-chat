'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { getSocket } from '@/lib/socket';

interface Message {
  id: string;
  roomId: string;
  senderId: string;
  senderUsername?: string;
  content: string;
  createdAt: string;
}

interface RoomInfo {
  id: string;
  name: string | null;
  isGroup: boolean;
  memberCount: number;
  otherUsername?: string | null;
}

export default function RoomPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { user } = useAuth();
  const [roomInfo, setRoomInfo] = useState<RoomInfo | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [connected, setConnected] = useState(false);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!roomId) return;
    apiFetch<{ rooms: RoomInfo[] }>('/api/rooms')
      .then((data) => {
        const found = data.rooms.find((r) => r.id === roomId) ?? null;
        setRoomInfo(found);
      })
      .catch(() => {});
    apiFetch<{ messages: Message[]; nextCursor: string | null }>(
      `/api/rooms/${roomId}/messages?limit=30`
    )
      .then((data) => {
        setMessages([...data.messages].reverse());
        setNextCursor(data.nextCursor);
      })
      .catch((err) => console.error('Failed to load messages:', err));
  }, [roomId]);

  useEffect(() => {
    const socket = getSocket();
    setConnected(socket.connected);

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onNewMessage = (msg: Message) => {
      if (msg.roomId === roomId) {
        setMessages((prev) => [...prev, msg]);
      }
    };
    const onTyping = (payload: {
      roomId: string;
      userId: string;
      isTyping: boolean;
    }) => {
      if (payload.roomId === roomId && payload.userId !== user?.id) {
        setTypingUser(payload.isTyping ? 'Someone is typing...' : null);
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('new_message', onNewMessage);
    socket.on('user_typing', onTyping);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('new_message', onNewMessage);
      socket.off('user_typing', onTyping);
    };
  }, [roomId, user?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function loadOlder() {
    if (!nextCursor) return;
    const data = await apiFetch<{ messages: Message[]; nextCursor: string | null }>(
      `/api/rooms/${roomId}/messages?cursor=${encodeURIComponent(nextCursor)}&limit=30`
    );
    setMessages((prev) => [...[...data.messages].reverse(), ...prev]);
    setNextCursor(data.nextCursor);
  }

  function handleSend(e: FormEvent) {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;

    const socket = getSocket();
    socket.emit('send_message', { roomId, content });
    socket.emit('typing_stop', { roomId });
    setText('');
  }

  function handleTyping(val: string) {
    setText(val);
    const socket = getSocket();
    socket.emit(val.trim() ? 'typing_start' : 'typing_stop', { roomId });
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {/* Room header */}
      <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 sm:px-6 sm:py-3.5 dark:border-zinc-800">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {roomInfo
              ? roomInfo.isGroup
                ? `# ${roomInfo.name} (${roomInfo.memberCount})`
                : roomInfo.otherUsername || 'Direct Message'
              : `Room ${roomId.slice(0, 8)}...`}
          </h2>
          <p className="text-xs text-zinc-500">
            {connected ? '● Live' : '○ Connecting...'}
            {typingUser ? ` · ${typingUser}` : ''}
          </p>
        </div>
      </header>

      {/* Messages area */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">
        {nextCursor && (
          <div className="text-center">
            <button
              type="button"
              onClick={loadOlder}
              className="rounded-md border border-zinc-300 px-3 py-1 text-xs text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Load older messages
            </button>
          </div>
        )}

        {messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-zinc-500">
            No messages yet. Say hello!
          </p>
        ) : (
          messages.map((m) => {
            const isMe = m.senderId === user?.id;
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm sm:max-w-md ${
                    isMe
                      ? 'bg-indigo-600 text-white'
                      : 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                  }`}
                >
                  <p className="mb-0.5 text-[11px] font-semibold opacity-75">
                    {isMe ? user?.username || 'You' : m.senderUsername || 'User'}
                  </p>
                  <p className="break-words">{m.content}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="border-t border-zinc-200 p-3 sm:p-4 dark:border-zinc-800"
      >
        <div className="flex gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => handleTyping(e.target.value)}
            placeholder="Type a message..."
            className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none sm:px-4 sm:py-2.5 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="shrink-0 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50 sm:px-4 sm:py-2.5"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
