'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import api from '@/lib/api';
import ChatBox from '@/components/chat/ChatBox';
import { useStreamSocket } from '@/hooks/useStreamSocket';
import { useAuth } from '@/context/AuthContext';
import type { Stream, ChatMessage } from '@/types';

// Video.js uses browser APIs so we must load it client-side only
const VideoPlayer = dynamic(() => import('@/components/stream/VideoPlayer'), { ssr: false });

export default function WatchPage() {
  const { id } = useParams<{ id: string }>();
  const { user, token } = useAuth();

  const [stream, setStream] = useState<Stream | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewerCount, setViewerCount] = useState(0);

  // Seed messages from REST API for late joiners
  const [seedMessages, setSeedMessages] = useState<ChatMessage[]>([]);

  const { messages: liveMessages, connected, sendMessage } = useStreamSocket({
    streamId: id,
    token,
    onViewerCount: setViewerCount,
  });

  useEffect(() => {
    Promise.all([
      api.get(`/streams/${id}`),
      api.get(`/chat/${id}/messages?limit=50`),
    ])
      .then(([streamRes, chatRes]) => {
        setStream(streamRes.data.stream);
        setViewerCount(streamRes.data.stream.viewer_count);
        setSeedMessages(chatRes.data.messages);
      })
      .catch(() => setError('Stream not found'))
      .finally(() => setLoading(false));
  }, [id]);

  const allMessages = [...seedMessages, ...liveMessages].filter(
    (m, i, arr) => arr.findIndex((x) => x.id === m.id) === i,
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500" />
      </div>
    );
  }

  if (error || !stream) {
    return (
      <div className="text-center py-20">
        <p className="text-red-400 text-xl">{error ?? 'Stream not found'}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-4">
      {/* Left: Video + info */}
      <div className="flex-1 min-w-0">
        {/* Video Player */}
        {stream.is_live && stream.hls_url ? (
          <VideoPlayer hlsUrl={stream.hls_url} />
        ) : (
          <div className="w-full aspect-video bg-gray-800 flex items-center justify-center rounded-lg">
            <p className="text-gray-400">Stream is offline</p>
          </div>
        )}

        {/* Stream info */}
        <div className="mt-4">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-white text-xl font-bold">{stream.title}</h1>
              <p className="text-gray-400 text-sm mt-0.5">
                {stream.display_name ?? stream.username}
                {stream.category && (
                  <span className="ml-2 bg-gray-700 px-2 py-0.5 rounded-full text-xs">
                    {stream.category}
                  </span>
                )}
              </p>
            </div>
            <div className="text-right">
              {stream.is_live && (
                <span className="bg-red-600 text-white text-xs font-bold px-2 py-1 rounded">LIVE</span>
              )}
              <p className="text-gray-400 text-sm mt-1">
                {viewerCount.toLocaleString()} viewers
              </p>
            </div>
          </div>

          {stream.description && (
            <p className="text-gray-300 text-sm mt-3 leading-relaxed">{stream.description}</p>
          )}
        </div>
      </div>

      {/* Right: Chat */}
      <div className="w-full lg:w-80 xl:w-96 h-[600px] lg:h-[calc(100vh-8rem)] flex-shrink-0">
        <ChatBox
          messages={allMessages}
          connected={connected}
          onSend={sendMessage}
          disabled={!user}
        />
      </div>
    </div>
  );
}
