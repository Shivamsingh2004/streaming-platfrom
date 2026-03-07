import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { authAPI, streamsAPI, User, Stream } from '@/services/api';

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [streams, setStreams] = useState<Stream[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('gaming');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }
    const fetchData = async () => {
      try {
        const profileRes = await authAPI.getProfile();
        setUser(profileRes.data.user);
        const streamsRes = await streamsAPI.getLive();
        // Filter to user's streams would need a user-specific endpoint
        // For now show all live streams
        setStreams(streamsRes.data.streams);
      } catch {
        localStorage.removeItem('token');
        router.push('/login');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [router]);

  const handleCreateStream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      const res = await streamsAPI.create({ title, description, category });
      const newStream = res.data.stream;
      setStreams((prev) => [newStream, ...prev]);
      setTitle('');
      setDescription('');
    } catch (err) {
      console.error(err);
    } finally {
      setCreating(false);
    }
  };

  const handleStart = async (id: string) => {
    try {
      await streamsAPI.start(id);
      setStreams((prev) => prev.map((s) => s.id === id ? { ...s, is_live: true } : s));
    } catch (err) {
      console.error(err);
    }
  };

  const handleStop = async (id: string) => {
    try {
      await streamsAPI.stop(id);
      setStreams((prev) => prev.map((s) => s.id === id ? { ...s, is_live: false } : s));
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <div className="flex justify-center items-center h-screen">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
  </div>;

  return (
    <>
      <Head>
        <title>Dashboard – StreamSphere</title>
      </Head>
      <main className="container mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-6">Streamer Dashboard</h1>

        {/* Create Stream */}
        <div className="bg-surface rounded-lg p-6 mb-8">
          <h2 className="text-lg font-semibold mb-4">Create New Stream</h2>
          <form onSubmit={handleCreateStream} className="space-y-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-dark border border-border rounded px-3 py-2 text-white"
                placeholder="Stream title"
                required
              />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-dark border border-border rounded px-3 py-2 text-white"
                rows={3}
                placeholder="Stream description"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-dark border border-border rounded px-3 py-2 text-white"
              >
                <option value="gaming">Gaming</option>
                <option value="music">Music</option>
                <option value="talk">Talk</option>
                <option value="creative">Creative</option>
                <option value="general">General</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={creating}
              className="bg-primary text-white px-6 py-2 rounded font-medium hover:bg-opacity-90 disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Stream'}
            </button>
          </form>
        </div>

        {/* Streams List */}
        <div>
          <h2 className="text-lg font-semibold mb-4">Your Streams</h2>
          {streams.length === 0 ? (
            <p className="text-gray-400">No streams yet. Create your first stream above.</p>
          ) : (
            <div className="space-y-4">
              {streams.map((stream) => (
                <div key={stream.id} className="bg-surface rounded-lg p-4 border border-border">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-medium">{stream.title}</h3>
                      {stream.stream_key && (
                        <div className="mt-2">
                          <p className="text-xs text-gray-400">Stream Key:</p>
                          <code className="text-xs bg-dark px-2 py-1 rounded text-green-400">
                            {stream.stream_key}
                          </code>
                        </div>
                      )}
                      <div className="mt-2 text-sm text-gray-400">
                        <p>RTMP URL: <code className="text-green-400">{process.env.NEXT_PUBLIC_RTMP_URL || 'rtmp://localhost/live'}</code></p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {stream.is_live ? (
                        <>
                          <span className="bg-red-600 text-white text-xs px-2 py-1 rounded self-start">LIVE</span>
                          <button
                            onClick={() => handleStop(stream.id)}
                            className="bg-red-700 text-white px-3 py-1 rounded text-sm hover:bg-red-800"
                          >
                            Stop
                          </button>
                          <a
                            href={`/watch/${stream.id}`}
                            className="bg-gray-700 text-white px-3 py-1 rounded text-sm hover:bg-gray-600"
                          >
                            Preview
                          </a>
                        </>
                      ) : (
                        <button
                          onClick={() => handleStart(stream.id)}
                          className="bg-green-700 text-white px-3 py-1 rounded text-sm hover:bg-green-800"
                        >
                          Start
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
