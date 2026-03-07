import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { streamsAPI, Stream } from '@/services/api';
import VideoPlayer from '@/components/VideoPlayer';
import ChatBox from '@/components/ChatBox';

export default function WatchPage() {
  const router = useRouter();
  const { id } = router.query;
  const [stream, setStream] = useState<Stream | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    const fetchStream = async () => {
      try {
        const res = await streamsAPI.getById(id as string);
        setStream(res.data.stream);
      } catch {
        router.push('/');
      } finally {
        setLoading(false);
      }
    };
    fetchStream();
  }, [id, router]);

  if (loading) return <div className="flex justify-center items-center h-screen">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
  </div>;

  if (!stream) return null;

  const hlsUrl = `${process.env.NEXT_PUBLIC_HLS_URL || 'http://localhost:8080/hls'}/${stream.stream_key}/index.m3u8`;

  return (
    <>
      <Head>
        <title>{stream.title} – StreamSphere</title>
      </Head>
      <main className="container mx-auto px-4 py-4">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1">
            <VideoPlayer src={hlsUrl} />
            <div className="mt-4 p-4 bg-surface rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-xl font-bold">{stream.title}</h1>
                  <p className="text-gray-400 mt-1">@{stream.username}</p>
                </div>
                <div className="flex items-center gap-2">
                  {stream.is_live && (
                    <span className="bg-red-600 text-white text-xs px-2 py-1 rounded">LIVE</span>
                  )}
                  <span className="text-gray-400 text-sm">
                    {stream.viewer_count || 0} viewers
                  </span>
                </div>
              </div>
              {stream.description && (
                <p className="mt-3 text-gray-300 text-sm">{stream.description}</p>
              )}
            </div>
          </div>
          <div className="lg:w-80">
            <ChatBox streamId={stream.id} />
          </div>
        </div>
      </main>
    </>
  );
}
