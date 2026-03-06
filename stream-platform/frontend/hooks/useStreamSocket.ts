'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { SOCKET_URL } from '@/lib/constants';
import type { ChatMessage } from '@/types';

interface UseStreamSocketOptions {
  streamId: string;
  token?: string | null;
  onViewerCount?: (count: number) => void;
}

export function useStreamSocket({ streamId, token, onViewerCount }: UseStreamSocketOptions) {
  const socketRef = useRef<Socket | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      auth: token ? { token } : undefined,
      transports: ['websocket'],
      reconnectionAttempts: 5,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('stream:join', streamId);
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('chat:message', (msg: ChatMessage) => {
      setMessages((prev) => [...prev.slice(-199), msg]); // keep last 200 messages
    });

    socket.on('stream:viewer-count', ({ count }: { count: number }) => {
      onViewerCount?.(count);
    });

    return () => {
      socket.emit('stream:leave', streamId);
      socket.disconnect();
    };
  }, [streamId, token]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendMessage = useCallback(
    (message: string) => {
      socketRef.current?.emit('chat:send', { streamId, message });
    },
    [streamId],
  );

  return { messages, connected, sendMessage };
}
