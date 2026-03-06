// ── API base URL (environment variable injected at build/runtime) ────────────
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';
export const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? 'http://localhost:4000';
export const HLS_BASE_URL = process.env.NEXT_PUBLIC_HLS_BASE_URL ?? 'http://localhost:8080/hls';
