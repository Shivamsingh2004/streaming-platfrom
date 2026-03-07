import { useEffect, useRef } from 'react';

interface Props {
  src: string;
}

export default function VideoPlayer({ src }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<unknown>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const initPlayer = async () => {
      const videojs = (await import('video.js')).default;

      if (videoRef.current && !playerRef.current) {
        playerRef.current = videojs(videoRef.current, {
          autoplay: true,
          controls: true,
          responsive: true,
          fluid: true,
          sources: [{ src, type: 'application/x-mpegURL' }],
        });
      }
    };

    initPlayer();

    return () => {
      if (playerRef.current) {
        (playerRef.current as { dispose: () => void }).dispose();
        playerRef.current = null;
      }
    };
  }, [src]);

  return (
    <div data-vjs-player>
      <video
        ref={videoRef}
        className="video-js vjs-big-play-centered"
        playsInline
      />
    </div>
  );
}
