'use client';

import { useParams } from 'next/navigation';

export default function RoomPage() {
  const { roomId } = useParams<{ roomId: string }>();

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {/* Room header */}
      <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 sm:px-6 sm:py-3.5 dark:border-zinc-800">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Room {roomId}
          </h2>
          <p className="text-xs text-zinc-500">Connecting...</p>
        </div>
      </header>

      {/* Messages area */}
      <div className="flex flex-1 items-center justify-center p-4 text-center text-sm text-zinc-500 sm:p-6">
        Messages will appear here.
      </div>

      {/* Composer */}
      <form className="border-t border-zinc-200 p-3 sm:p-4 dark:border-zinc-800">
        <div className="flex gap-2">
          <input
            type="text"
            disabled
            placeholder="Message input (coming in Milestone 3)..."
            className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-700 placeholder:text-zinc-400 focus:outline-none sm:px-4 sm:py-2.5 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:placeholder:text-zinc-500"
          />
          <button
            type="submit"
            disabled
            className="shrink-0 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white opacity-50 sm:px-4 sm:py-2.5"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
