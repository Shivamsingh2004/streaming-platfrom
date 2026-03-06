'use client';

import { useEffect, useRef } from 'react';
import videojs from 'video.js';
import 'video.js/dist/video-js.css';

interface VideoPlayerProps {
  hlsUrl: string;
  autoplay?: boolean;
  muted?: boolean;
  className?: string;
}

export default function VideoPlayer({
  hlsUrl,
  autoplay = true,
  muted = true,
  className = '',
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<ReturnType<typeof videojs> | null>(null);

  useEffect(() => {
    if (!videoRef.current) return;

    // Ensure only one player instance per mount
    if (!playerRef.current) {
      const videoEl = document.createElement('video-js');
      videoEl.classList.add('vjs-big-play-centered', 'w-full', 'h-full');
      videoRef.current.appendChild(videoEl);

      playerRef.current = videojs(videoEl, {
        autoplay,
        muted,
        controls: true,
        fluid: true,
        responsive: true,
        html5: {
          hls: {
            enableLowInitialPlaylist: true,
            smoothQualityChange: true,
            overrideNative: true,
          },
        },
        sources: [
          {
            src: hlsUrl,
            type: 'application/x-mpegURL',
          },
        ],
      });

      playerRef.current.on('error', () => {
        console.error('Video.js player error:', playerRef.current?.error());
      });
    }

    return () => {
      // Clean up on unmount
      if (playerRef.current && !playerRef.current.isDisposed()) {
        playerRef.current.dispose();
        playerRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Update src when hlsUrl changes (e.g. quality switch)
  useEffect(() => {
    if (playerRef.current && hlsUrl) {
      playerRef.current.src([{ src: hlsUrl, type: 'application/x-mpegURL' }]);
    }
  }, [hlsUrl]);

  return (
    <div className={`w-full aspect-video bg-black ${className}`}>
      <div ref={videoRef} className="w-full h-full" />
    </div>
  );
}
