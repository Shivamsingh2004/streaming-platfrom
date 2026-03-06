export interface User {
  id: string;
  username: string;
  email: string;
  display_name: string;
  avatar_url?: string;
  bio?: string;
  is_streamer: boolean;
  stream_key?: string;
  created_at: string;
}

export interface Stream {
  id: string;
  user_id: string;
  title: string;
  description?: string;
  thumbnail_url?: string;
  category?: string;
  tags?: string[];
  is_live: boolean;
  started_at?: string;
  ended_at?: string;
  hls_url?: string;
  viewer_count: number;
  peak_viewers: number;
  created_at: string;
  updated_at: string;
  // joined from users table
  username?: string;
  display_name?: string;
  avatar_url?: string;
}

export interface ChatMessage {
  id: string;
  stream_id: string;
  user: {
    id: string;
    username: string;
  };
  message: string;
  created_at: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
}
