'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { Stream } from '@/types';

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [streams, setStreams] = useState<Stream[]>([]);
  const [streamKey, setStreamKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('');

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!user) return;
    setStreamKey(user.stream_key ?? '');
    api
      .get(`/users/${user.username}/streams`)
      .then((res) => setStreams(res.data.streams))
      .catch(console.error);
  }, [user]);

  async function createStream(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await api.post('/streams', { title: newTitle, category: newCategory || undefined });
      setStreams((prev) => [res.data.stream, ...prev]);
      setNewTitle('');
      setNewCategory('');
    } catch (err) {
      console.error(err);
    } finally {
      setCreating(false);
    }
  }

  async function startStream(streamId: string) {
    await api.post(`/streams/${streamId}/start`);
    setStreams((prev) =>
      prev.map((s) => (s.id === streamId ? { ...s, is_live: true } : s)),
    );
  }

  async function stopStream(streamId: string) {
    await api.post(`/streams/${streamId}/stop`);
    setStreams((prev) =>
      prev.map((s) => (s.id === streamId ? { ...s, is_live: false } : s)),
    );
  }

  async function refreshKey() {
    const res = await api.post('/auth/refresh-stream-key');
    setStreamKey(res.data.stream_key);
  }

  if (authLoading || !user) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-500" />
      </div>
    );
  }

  const rtmpUrl = process.env.NEXT_PUBLIC_RTMP_URL ?? 'rtmp://localhost:1935/live';

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <h1 className="text-3xl font-bold text-white">Streamer Dashboard</h1>

      {/* Stream Key section */}
      <section className="bg-gray-900 rounded-xl border border-gray-700 p-6">
        <h2 className="text-white font-semibold text-lg mb-4">Stream Settings</h2>
        <div className="space-y-3">
          <div>
            <label className="block text-sm text-gray-400 mb-1">RTMP Ingest URL</label>
            <input
              readOnly
              value={rtmpUrl}
              className="w-full bg-gray-800 border border-gray-600 rounded px-3 py-2 text-gray-300 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Stream Key</label>
            <div className="flex gap-2">
              <input
                readOnly
                type={showKey ? 'text' : 'password'}
                value={streamKey}
                className="flex-1 bg-gray-800 border border-gray-600 rounded px-3 py-2 text-gray-300 text-sm font-mono"
              />
              <button
                onClick={() => setShowKey((v) => !v)}
                className="px-3 py-2 bg-gray-700 text-white text-sm rounded hover:bg-gray-600 transition-colors"
              >
                {showKey ? 'Hide' : 'Show'}
              </button>
              <button
                onClick={refreshKey}
                className="px-3 py-2 bg-yellow-600 text-white text-sm rounded hover:bg-yellow-700 transition-colors"
              >
                Regenerate
              </button>
            </div>
            <p className="text-gray-600 text-xs mt-1">
              ⚠️ Keep your stream key secret. Never share it publicly.
            </p>
          </div>
        </div>
      </section>

      {/* Create stream */}
      <section className="bg-gray-900 rounded-xl border border-gray-700 p-6">
        <h2 className="text-white font-semibold text-lg mb-4">Create a new stream</h2>
        <form onSubmit={createStream} className="space-y-3">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            required
            placeholder="Stream title"
            className="w-full bg-gray-800 border border-gray-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500"
          />
          <input
            type="text"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="Category (optional)"
            className="w-full bg-gray-800 border border-gray-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500"
          />
          <button
            type="submit"
            disabled={creating}
            className="bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white px-4 py-2 rounded text-sm font-medium transition-colors"
          >
            {creating ? 'Creating…' : 'Create stream'}
          </button>
        </form>
      </section>

      {/* Stream list */}
      <section className="bg-gray-900 rounded-xl border border-gray-700 p-6">
        <h2 className="text-white font-semibold text-lg mb-4">Your streams</h2>
        {streams.length === 0 ? (
          <p className="text-gray-500 text-sm">No streams yet. Create one above.</p>
        ) : (
          <div className="space-y-3">
            {streams.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between bg-gray-800 rounded-lg px-4 py-3"
              >
                <div>
                  <p className="text-white text-sm font-medium">{s.title}</p>
                  <p className="text-gray-500 text-xs">
                    {s.category || 'No category'} · {s.is_live ? '🔴 Live' : '⚪ Offline'}
                    {s.viewer_count > 0 && ` · ${s.viewer_count} viewers`}
                  </p>
                </div>
                <div className="flex gap-2">
                  {!s.is_live ? (
                    <button
                      onClick={() => startStream(s.id)}
                      className="text-xs bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded transition-colors"
                    >
                      Go Live
                    </button>
                  ) : (
                    <button
                      onClick={() => stopStream(s.id)}
                      className="text-xs bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded transition-colors"
                    >
                      End Stream
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* OBS Setup guide */}
      <section className="bg-gray-900 rounded-xl border border-gray-700 p-6">
        <h2 className="text-white font-semibold text-lg mb-3">How to go live with OBS</h2>
        <ol className="text-gray-300 text-sm space-y-2 list-decimal list-inside">
          <li>Open OBS Studio → Settings → Stream</li>
          <li>Service: Custom, Server: <code className="bg-gray-800 px-1 rounded">{rtmpUrl}</code></li>
          <li>Stream Key: paste your stream key from above</li>
          <li>Click &quot;Create stream&quot; on this page to get a stream ID</li>
          <li>Click &quot;Go Live&quot; to register the stream as live</li>
          <li>Press &quot;Start Streaming&quot; in OBS</li>
        </ol>
      </section>
    </div>
  );
}
