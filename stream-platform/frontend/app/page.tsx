'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import StreamCard from '@/components/stream/StreamCard';
import type { Stream, Pagination } from '@/types';

const CATEGORIES = ['All', 'Gaming', 'Music', 'IRL', 'Creative', 'Tech', 'Sports'];

export default function HomePage() {
  const [streams, setStreams] = useState<Stream[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: '12' });
    if (category !== 'All') params.set('category', category);

    api
      .get(`/streams?${params}`)
      .then((res) => {
        setStreams(res.data.streams);
        setPagination(res.data.pagination);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [category, page]);

  return (
    <div>
      {/* Hero */}
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-bold text-white mb-2">
          Watch Live Streams 🔴
        </h1>
        <p className="text-gray-400">Discover streamers broadcasting right now</p>
      </div>

      {/* Category filter */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => { setCategory(cat); setPage(1); }}
            className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
              category === cat
                ? 'bg-purple-600 text-white'
                : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Stream grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-lg bg-gray-800 animate-pulse aspect-video" />
          ))}
        </div>
      ) : streams.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-gray-400 text-lg">No live streams right now 😴</p>
          <p className="text-gray-600 text-sm mt-1">Check back later or start your own stream!</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {streams.map((stream) => (
              <StreamCard key={stream.id} stream={stream} />
            ))}
          </div>

          {/* Pagination */}
          {pagination && pagination.total > pagination.limit && (
            <div className="flex justify-center gap-4 mt-8">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-4 py-2 bg-gray-800 text-white rounded disabled:opacity-40 hover:bg-gray-700 transition-colors"
              >
                Previous
              </button>
              <span className="text-gray-400 text-sm self-center">
                Page {page} of {Math.ceil(pagination.total / pagination.limit)}
              </span>
              <button
                disabled={page >= Math.ceil(pagination.total / pagination.limit)}
                onClick={() => setPage((p) => p + 1)}
                className="px-4 py-2 bg-gray-800 text-white rounded disabled:opacity-40 hover:bg-gray-700 transition-colors"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
