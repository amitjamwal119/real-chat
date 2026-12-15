export default function ChatEmptyPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
      <div className="max-w-sm space-y-2">
        <h2 className="text-lg font-semibold text-zinc-800 dark:text-zinc-200">
          No conversation selected
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Select a conversation from the sidebar or start a new chat once rooms
          are connected.
        </p>
      </div>
    </div>
  );
}
