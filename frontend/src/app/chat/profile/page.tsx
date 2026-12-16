'use client';

import { ChangeEvent, FormEvent, useState } from 'react';
import { useAuth, UserPublic } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [username, setUsername] = useState(user?.username ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    user?.avatarUrl ?? null
  );
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  if (!user) return null;

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        setAvatarUrl(canvas.toDataURL('image/jpeg', 0.8));
        setStatus(null);
      }
      URL.revokeObjectURL(objectUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setStatus({ type: 'error', text: 'Could not read image file.' });
    };
    img.src = objectUrl;
  }

  async function handleRemoveAvatar() {
    setStatus(null);
    setSaving(true);
    try {
      const data = await apiFetch<{ user: UserPublic }>('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify({
          username: username.trim() || user!.username,
          avatarUrl: null,
        }),
      });
      setAvatarUrl(null);
      updateUser(data.user);
      setStatus({ type: 'success', text: 'Profile photo removed.' });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to remove photo',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus(null);
    setSaving(true);
    try {
      const data = await apiFetch<{ user: UserPublic }>('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify({
          username: username.trim(),
          avatarUrl,
        }),
      });
      updateUser(data.user);
      setStatus({ type: 'success', text: 'Profile updated.' });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update profile',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8">
      <div className="mx-auto max-w-lg space-y-6">
        <div>
          <h1 className="text-xl font-semibold">Profile</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Manage your account details and profile photo.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-zinc-200 bg-zinc-50 p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900/60"
        >
          {status && (
            <p
              className={`rounded-lg px-3 py-2 text-sm ${
                status.type === 'success'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
              }`}
            >
              {status.text}
            </p>
          )}

          {/* Avatar CRUD */}
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={user.username}
                className="h-16 w-16 rounded-full border border-zinc-300 object-cover dark:border-zinc-700"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-600 text-xl font-semibold text-white">
                {user.username.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800">
                Upload Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              {avatarUrl && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleRemoveAvatar}
                  className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Username
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={50}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Email
            </label>
            <input
              type="email"
              disabled
              value={user.email}
              className="mt-1 w-full rounded-lg border border-zinc-200 bg-zinc-100 px-3 py-2 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 pt-1 text-xs text-zinc-500 sm:grid-cols-2 dark:text-zinc-400">
            <div>
              <span className="font-medium">Member since:</span>{' '}
              {new Date(user.createdAt).toLocaleDateString()}
            </div>
            <div>
              <span className="font-medium">Last seen:</span>{' '}
              {user.lastSeenAt
                ? new Date(user.lastSeenAt).toLocaleString()
                : 'Active now'}
            </div>
          </div>

          <button
            type="submit"
            disabled={
              saving ||
              (username.trim() === user.username && avatarUrl === user.avatarUrl)
            }
            className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50 sm:w-auto sm:px-5"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
