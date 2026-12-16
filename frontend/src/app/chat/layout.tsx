'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { ThemeToggle } from '@/components/ThemeToggle';
import { apiFetch } from '@/lib/api';
import { disconnectSocket } from '@/lib/socket';

interface Room {
  id: string;
  name: string | null;
  description: string | null;
  isGroup: boolean;
  memberCount: number;
  otherUsername?: string | null;
  createdAt: string;
}

interface SearchUser {
  id: string;
  username: string;
  email: string;
}

function ChatLayoutInner({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [filter, setFilter] = useState<'all' | 'personal' | 'groups'>('all');
  const [creating, setCreating] = useState(false);
  const [tab, setTab] = useState<'group' | 'dm'>('group');
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomDesc, setNewRoomDesc] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchUser[]>([]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ rooms: Room[] }>('/api/rooms')
      .then((data) => setRooms(data.rooms))
      .catch((err) => console.error('Failed to load rooms:', err));
  }, [user]);

  useEffect(() => {
    if (tab !== 'dm' || !userQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      apiFetch<{ users: SearchUser[] }>(
        `/api/rooms/users/search?q=${encodeURIComponent(userQuery.trim())}`
      )
        .then((data) => setSearchResults(data.users))
        .catch((err) => console.error('User search failed:', err));
    }, 250);
    return () => clearTimeout(timer);
  }, [userQuery, tab]);

  async function handleCreateGroup(e: FormEvent) {
    e.preventDefault();
    if (!user || !newRoomName.trim()) return;
    try {
      const { room } = await apiFetch<{ room: Room }>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({
          name: newRoomName.trim(),
          description: newRoomDesc.trim() || null,
          isGroup: true,
          memberIds: [user.id],
        }),
      });
      setRooms((prev) => [room, ...prev]);
      setNewRoomName('');
      setNewRoomDesc('');
      setCreating(false);
      router.push(`/chat/${room.id}`);
    } catch (err) {
      console.error('Failed to create group:', err);
    }
  }

  async function handleStartDM(targetUserId: string) {
    try {
      const { room } = await apiFetch<{ room: Room }>('/api/rooms/dm', {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      });
      setRooms((prev) =>
        prev.some((r) => r.id === room.id) ? prev : [room, ...prev]
      );
      setUserQuery('');
      setSearchResults([]);
      setCreating(false);
      router.push(`/chat/${room.id}`);
    } catch (err) {
      console.error('Failed to start DM:', err);
    }
  }

  async function handleLogout() {
    disconnectSocket();
    await logout();
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-white text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
        Loading workspace...
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-white text-zinc-900 md:flex-row dark:bg-zinc-950 dark:text-zinc-100">
      {/* Mobile top bar */}
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-4 py-3 md:hidden dark:border-zinc-800 dark:bg-zinc-900/60">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open conversations"
          className="rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-200 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          ☰ Chats
        </button>
        <Link href="/chat" className="text-sm font-semibold tracking-tight">
          Real-Chat
        </Link>
        <ThemeToggle />
      </div>

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col border-r border-zinc-200 bg-zinc-50 transition-transform duration-200 md:static md:w-72 md:translate-x-0 lg:w-80 dark:border-zinc-800 dark:bg-zinc-900 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3.5 dark:border-zinc-800">
          <Link href="/chat" className="text-base font-semibold tracking-tight">
            Real-Chat
          </Link>
          <div className="flex items-center gap-2">
            <div className="hidden md:block">
              <ThemeToggle />
            </div>
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="rounded-md border border-zinc-300 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-200 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              + New
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="rounded-md px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-200 md:hidden dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              ✕
            </button>
          </div>
        </div>

        {creating && (
          <div className="border-b border-zinc-200 p-3 dark:border-zinc-800">
            <div className="mb-2 flex gap-1 rounded-md bg-zinc-200/70 p-0.5 text-xs dark:bg-zinc-800">
              <button
                type="button"
                onClick={() => setTab('group')}
                className={`flex-1 rounded py-1 font-medium ${
                  tab === 'group'
                    ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                New Group
              </button>
              <button
                type="button"
                onClick={() => setTab('dm')}
                className={`flex-1 rounded py-1 font-medium ${
                  tab === 'dm'
                    ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                Direct Message
              </button>
            </div>

            {tab === 'group' ? (
              <form onSubmit={handleCreateGroup} className="space-y-2">
                <input
                  type="text"
                  required
                  placeholder="Group name..."
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  className="w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                />
                <input
                  type="text"
                  placeholder="Description (optional)..."
                  value={newRoomDesc}
                  onChange={(e) => setNewRoomDesc(e.target.value)}
                  className="w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                />
                <button
                  type="submit"
                  className="w-full rounded-md bg-indigo-600 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  Create Group
                </button>
              </form>
            ) : (
              <div className="space-y-2">
                <input
                  type="text"
                  placeholder="Search username or email..."
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  className="w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                />
                {searchResults.length > 0 && (
                  <div className="max-h-36 space-y-1 overflow-y-auto">
                    {searchResults.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => handleStartDM(u.id)}
                        className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <span className="font-medium">{u.username}</span>
                        <span className="text-[11px] text-zinc-500">Chat →</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Rooms list */}
        <div className="flex-1 space-y-1 overflow-y-auto p-3">
          {/* WhatsApp-style horizontal filter pills */}
          <div className="mb-2 flex gap-1.5 px-1">
            {(['all', 'personal', 'groups'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition ${
                  filter === f
                    ? 'bg-indigo-600 text-white'
                    : 'bg-zinc-200/80 text-zinc-700 hover:bg-zinc-300/80 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {(() => {
            const filtered = rooms.filter((r) => {
              if (filter === 'personal') return !r.isGroup;
              if (filter === 'groups') return r.isGroup;
              return true;
            });

            if (filtered.length === 0) {
              return (
                <div className="mt-2 rounded-lg border border-dashed border-zinc-300 p-4 text-center text-xs text-zinc-500 dark:border-zinc-800">
                  No conversations yet. Click <strong>+ New</strong> to start.
                </div>
              );
            }

            return filtered.map((room) => {
              const active = pathname === `/chat/${room.id}`;
              const label = room.isGroup
                ? `# ${room.name}`
                : room.otherUsername || 'Direct Message';
              return (
                <Link
                  key={room.id}
                  href={`/chat/${room.id}`}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-zinc-700 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <span className="truncate">{label}</span>
                  {room.isGroup && (
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] ${
                        active
                          ? 'bg-indigo-500 text-white'
                          : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {room.memberCount}
                    </span>
                  )}
                </Link>
              );
            });
          })()}
        </div>

        {/* User footer */}
        <div className="flex items-center justify-between border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <Link
            href="/chat/profile"
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md py-0.5 hover:opacity-80"
          >
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.username}
                className="h-8 w-8 shrink-0 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
                {user.username.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{user.username}</p>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                {user.email}
              </p>
            </div>
          </Link>
          <button
            onClick={handleLogout}
            className="ml-2 shrink-0 rounded-md bg-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
          >
            Log out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {children}
      </main>
    </div>
  );
}

export default function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-white text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
          Loading workspace...
        </div>
      }
    >
      <ChatLayoutInner>{children}</ChatLayoutInner>
    </Suspense>
  );
}
