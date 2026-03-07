/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000',
    NEXT_PUBLIC_WS_URL: process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:4000',
    NEXT_PUBLIC_HLS_URL: process.env.NEXT_PUBLIC_HLS_URL || 'http://localhost:8080/hls',
    NEXT_PUBLIC_RTMP_URL: process.env.NEXT_PUBLIC_RTMP_URL || 'rtmp://localhost/live',
  },
}

module.exports = nextConfig
