'use client';

import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { ThemeToggle } from '@/components/ThemeToggle';

export default function LandingPage() {
  const { user, loading } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Navbar */}
      <header className="border-b border-zinc-200 dark:border-zinc-800">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4">
          <Link href="/" className="text-base font-bold tracking-tight sm:text-lg">
            Real-Chat
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            {!loading && user ? (
              <Link
                href="/chat"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 sm:px-4 sm:py-2 sm:text-sm"
              >
                Open Chat
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 sm:px-3 sm:py-2 sm:text-sm dark:text-zinc-300 dark:hover:text-white"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 sm:px-4 sm:py-2 sm:text-sm"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-12 sm:px-6 sm:py-20">
        <div className="max-w-2xl">
          <span className="inline-block rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300">
            Real-Time PWA Chat
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:mt-5 sm:text-5xl">
            Fast, private messaging built from first principles.
          </h1>
          <p className="mt-4 text-sm text-zinc-600 sm:text-base dark:text-zinc-400">
            Powered by raw PostgreSQL, Socket.IO WebSockets, rotating refresh
            tokens, and an offline-capable Progressive Web App.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {!loading && user ? (
              <Link
                href="/chat"
                className="w-full rounded-lg bg-indigo-600 px-6 py-3 text-center text-sm font-medium text-white hover:bg-indigo-500 sm:w-auto"
              >
                Go to Workspace
              </Link>
            ) : (
              <>
                <Link
                  href="/register"
                  className="w-full rounded-lg bg-indigo-600 px-6 py-3 text-center text-sm font-medium text-white hover:bg-indigo-500 sm:w-auto"
                >
                  Create Free Account
                </Link>
                <Link
                  href="/login"
                  className="w-full rounded-lg border border-zinc-300 px-6 py-3 text-center text-sm font-medium text-zinc-700 hover:bg-zinc-100 sm:w-auto dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-900"
                >
                  Sign In
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Feature Grid */}
        <section className="mt-14 grid grid-cols-1 gap-4 sm:mt-20 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
            <h3 className="text-sm font-semibold">Real-Time WebSockets</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Instant message delivery, typing indicators, read receipts, and
              online presence via Socket.IO.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
            <h3 className="text-sm font-semibold">Custom JWT + Rotation</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              15-minute access tokens paired with HttpOnly SHA-256 refresh
              tokens and replay-attack detection.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
            <h3 className="text-sm font-semibold">Offline-First PWA</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Installable on desktop and mobile with IndexedDB local caching and
              automatic theme sync.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
