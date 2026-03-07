# StreamSphere 🎥

A production-ready real-time video streaming platform (Twitch/YouTube Live-like) built with modern web technologies.

## Features

- 🔴 **Live RTMP Streaming** — Broadcast with OBS, Streamlabs, or any RTMP encoder
- 📺 **HLS Playback** — Adaptive bitrate streaming (480p/720p/1080p) in browser
- 💬 **Real-time Chat** — Socket.io powered live chat with viewer counts
- 🔐 **Authentication** — JWT-based registration and login
- 📊 **Stream Dashboard** — Manage streams, get stream keys, start/stop live sessions
- 🐳 **Fully Dockerized** — One-command deployment with Docker Compose

## Tech Stack

| Layer       | Technology                                      |
|-------------|-------------------------------------------------|
| Frontend    | Next.js 13, React 18, TypeScript, TailwindCSS   |
| Video       | Video.js (HLS playback)                         |
| Realtime    | Socket.io (WebSocket + fallback)                |
| Backend     | Node.js, Express, TypeScript                    |
| Database    | PostgreSQL 15                                   |
| Cache       | Redis 7                                         |
| Streaming   | Nginx RTMP module                               |
| Transcoding | FFmpeg (multi-quality ABR)                      |
| Container   | Docker + Docker Compose                         |

## Quick Start

### Prerequisites
- Docker & Docker Compose installed

### 1. Clone and configure
```bash
git clone <repo>
cd streaming-platform
cp .env.example .env
# Edit .env and set a secure JWT_SECRET
```

### 2. Start all services
```bash
docker-compose up --build
```

### 3. Access the platform
| Service   | URL                         |
|-----------|-----------------------------|
| Frontend  | http://localhost:3000       |
| Backend   | http://localhost:4000       |
| HLS       | http://localhost:8080/hls   |
| RTMP      | rtmp://localhost:1935/live  |

### 4. Start streaming
1. Register at http://localhost:3000/register
2. Go to Dashboard → Create a stream
3. Copy your **Stream Key**
4. In OBS: Settings → Stream → Custom RTMP
   - Server: `rtmp://localhost/live`
   - Stream Key: `<your-stream-key>`
5. Start streaming in OBS
6. Click **Start** in your dashboard
7. Share the stream URL with viewers

## Development

### Backend
```bash
cd backend
cp .env.example .env
npm install
npm run dev   # ts-node-dev with hot reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev   # Next.js dev server
```

## Architecture

See [docs/architecture.md](docs/architecture.md) for the full architecture document covering:
- Streaming pipeline (RTMP → FFmpeg → HLS)
- API design & endpoints
- Database schema
- Real-time chat design
- Scalability plan (10 → 1M viewers)
- Security practices

## Project Structure

```
├── backend/          # Express API + Socket.io server
├── frontend/         # Next.js React application
├── stream-server/    # Nginx RTMP configuration
├── transcoder/       # FFmpeg transcoding script
├── database/         # SQL migrations
├── docker/           # Dockerfiles
├── docs/             # Architecture documentation
└── docker-compose.yml
```

## Environment Variables

Copy `.env.example` to `.env` and configure:

| Variable              | Description                     | Default                    |
|-----------------------|---------------------------------|----------------------------|
| `JWT_SECRET`          | JWT signing secret (change!)    | `changeme...`              |
| `DB_PASSWORD`         | PostgreSQL password             | `password`                 |
| `REDIS_PASSWORD`      | Redis password (optional)       | (empty)                    |
| `FRONTEND_URL`        | Frontend origin for CORS        | `http://localhost:3000`    |
| `NEXT_PUBLIC_API_URL` | Backend API URL                 | `http://localhost:4000`    |
| `NEXT_PUBLIC_HLS_URL` | Nginx HLS base URL              | `http://localhost:8080/hls`|

## License

MIT
