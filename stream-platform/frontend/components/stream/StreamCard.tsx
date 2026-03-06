import Link from 'next/link';
import type { Stream } from '@/types';

interface StreamCardProps {
  stream: Stream;
}

export default function StreamCard({ stream }: StreamCardProps) {
  return (
    <Link href={`/watch/${stream.id}`} className="group block rounded-lg overflow-hidden bg-gray-800 hover:bg-gray-700 transition-colors border border-gray-700 hover:border-purple-500">
      {/* Thumbnail */}
      <div className="relative aspect-video bg-gray-900">
        {stream.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={stream.thumbnail_url}
            alt={stream.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-gray-600 text-4xl">📺</span>
          </div>
        )}
        {stream.is_live && (
          <span className="absolute top-2 left-2 bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded">
            LIVE
          </span>
        )}
        <span className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-1.5 py-0.5 rounded">
          {stream.viewer_count.toLocaleString()} viewers
        </span>
      </div>

      {/* Info */}
      <div className="p-3">
        <h3 className="text-white font-semibold text-sm line-clamp-2 group-hover:text-purple-400 transition-colors">
          {stream.title}
        </h3>
        <p className="text-gray-400 text-xs mt-1">{stream.display_name ?? stream.username}</p>
        {stream.category && (
          <span className="inline-block mt-1.5 text-xs bg-gray-700 text-gray-300 px-2 py-0.5 rounded-full">
            {stream.category}
          </span>
        )}
      </div>
    </Link>
  );
}
