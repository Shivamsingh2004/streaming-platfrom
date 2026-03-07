import Link from 'next/link';
import { Stream } from '@/services/api';

interface Props {
  stream: Stream;
}

export default function StreamCard({ stream }: Props) {
  return (
    <Link href={`/watch/${stream.id}`}>
      <div className="bg-surface rounded-lg overflow-hidden hover:ring-1 hover:ring-primary transition-all cursor-pointer">
        <div className="aspect-video bg-gray-800 relative flex items-center justify-center">
          <span className="text-4xl">🎥</span>
          <div className="absolute top-2 left-2 bg-red-600 text-white text-xs px-1.5 py-0.5 rounded">LIVE</div>
          <div className="absolute bottom-2 right-2 bg-black bg-opacity-70 text-white text-xs px-1.5 py-0.5 rounded">
            {stream.viewer_count || 0} viewers
          </div>
        </div>
        <div className="p-3">
          <h3 className="font-medium text-sm truncate">{stream.title}</h3>
          <p className="text-gray-400 text-xs mt-1">@{stream.username}</p>
          {stream.category && (
            <span className="inline-block mt-2 text-xs bg-primary bg-opacity-20 text-primary px-2 py-0.5 rounded">
              {stream.category}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
