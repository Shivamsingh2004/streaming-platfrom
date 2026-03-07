import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

interface Message {
  id: string;
  userId: string;
  username: string;
  message: string;
  createdAt: string;
}

interface Props {
  streamId: string;
}

export default function ChatBox({ streamId }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [viewerCount, setViewerCount] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:4000';
    const socket = io(WS_URL);
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      const token = localStorage.getItem('token');
      if (token) socket.emit('authenticate', token);
      socket.emit('join_stream', streamId);
    });

    socket.on('disconnect', () => setIsConnected(false));
    socket.on('viewer_count', (count: number) => setViewerCount(count));
    socket.on('chat_message', (msg: Message) => {
      setMessages((prev) => [...prev.slice(-199), msg]);
    });

    return () => {
      socket.emit('leave_stream', streamId);
      socket.disconnect();
    };
  }, [streamId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !socketRef.current) return;
    socketRef.current.emit('chat_message', { streamId, message: input.trim() });
    setInput('');
  };

  return (
    <div className="flex flex-col h-[600px] bg-surface rounded-lg border border-border">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h3 className="font-semibold text-sm">Live Chat</h3>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400">{viewerCount} viewers</span>
          <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></span>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {messages.map((msg) => (
          <div key={msg.id} className="text-sm">
            <span className="font-medium text-primary">{msg.username}: </span>
            <span className="text-gray-300">{msg.message}</span>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>
      <form onSubmit={handleSend} className="p-3 border-t border-border flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Say something..."
          maxLength={500}
          className="flex-1 bg-dark border border-border rounded px-2 py-1 text-sm text-white placeholder-gray-600"
        />
        <button
          type="submit"
          className="bg-primary text-white px-3 py-1 rounded text-sm hover:bg-opacity-90"
        >
          Send
        </button>
      </form>
    </div>
  );
}
