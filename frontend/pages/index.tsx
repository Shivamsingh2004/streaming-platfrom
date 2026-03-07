import { useEffect, useState } from 'react';
import { streamsAPI, Stream } from '@/services/api';
import StreamCard from '@/components/StreamCard';
import Head from 'next/head';

export default function Home() {
  const [streams, setStreams] = useState<Stream[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStreams = async () => {
      try {
        const res = await streamsAPI.getLive();
        setStreams(res.data.streams);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchStreams();
    const interval = setInterval(fetchStreams, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <>
      <Head>
        <title>StreamSphere – Live Streams</title>
      </Head>
      <main className="container mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-6">🔴 Live Now</h1>
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        ) : streams.length === 0 ? (
          <div className="text-center text-gray-400 mt-20">
            <p className="text-xl">No live streams right now.</p>
            <p className="mt-2">Be the first to go live!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {streams.map((stream) => (
              <StreamCard key={stream.id} stream={stream} />
            ))}
          </div>
        )}
      </main>
    </>
  );
}
