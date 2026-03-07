import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface User {
  id: string;
  username: string;
  email: string;
  avatar_url?: string;
  bio?: string;
  created_at: string;
}

export interface Stream {
  id: string;
  user_id: string;
  title: string;
  description?: string;
  category?: string;
  stream_key?: string;
  is_live: boolean;
  viewer_count?: number;
  username?: string;
  avatar_url?: string;
  started_at?: string;
}

export const authAPI = {
  register: (data: { username: string; email: string; password: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  getProfile: () => api.get('/auth/profile'),
};

export const streamsAPI = {
  getLive: () => api.get('/streams/live'),
  getById: (id: string) => api.get(`/streams/${id}`),
  create: (data: { title: string; description?: string; category?: string }) =>
    api.post('/streams', data),
  start: (id: string) => api.post(`/streams/${id}/start`),
  stop: (id: string) => api.post(`/streams/${id}/stop`),
};

export default api;
