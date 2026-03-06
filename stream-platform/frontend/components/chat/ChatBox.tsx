'use client';

import { useState, useRef, useEffect } from 'react';
import type { ChatMessage } from '@/types';

interface ChatBoxProps {
  messages: ChatMessage[];
  connected: boolean;
  onSend: (message: string) => void;
  disabled?: boolean;
}

export default function ChatBox({ messages, connected, onSend, disabled = false }: ChatBoxProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll to latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setInput('');
  }

  return (
    <div className="flex flex-col h-full bg-gray-900 rounded-lg overflow-hidden border border-gray-700">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <h3 className="text-white font-semibold text-sm">Stream Chat</h3>
        <span
          className={`text-xs font-medium px-2 py-0.5 rounded-full ${
            connected ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
          }`}
        >
          {connected ? 'Live' : 'Disconnected'}
        </span>
      </div>

      {/* Message list */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
        {messages.length === 0 && (
          <p className="text-gray-500 text-xs text-center mt-4">
            No messages yet. Say hello!
          </p>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className="text-sm">
            <span className="font-semibold text-purple-400">{msg.user.username}</span>
            <span className="text-gray-300 ml-1">{msg.message}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="p-2 border-t border-gray-700">
        {disabled ? (
          <p className="text-gray-500 text-xs text-center py-1">
            <a href="/login" className="text-purple-400 underline">Sign in</a> to chat
          </p>
        ) : (
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
              placeholder="Send a message…"
              className="flex-1 bg-gray-700 text-white text-sm rounded px-3 py-1.5 outline-none focus:ring-1 focus:ring-purple-500"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-sm px-3 py-1.5 rounded transition-colors"
            >
              Send
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
