# StreamFlow – Real-Time Video Streaming Platform

A production-grade live streaming platform inspired by Twitch / YouTube Live, built with:

| Layer | Technology |
|---|---|
| Frontend | Next.js 14, TailwindCSS, Video.js (HLS), Socket.io-client |
| Backend | Node.js, Express, Socket.io, JWT auth |
| Streaming | Nginx RTMP module, FFmpeg (HLS transcoding) |
| Database | PostgreSQL 16 |
| Cache / Pub-Sub | Redis 7 |
| Infrastructure | Docker, Docker Compose, Kubernetes |
| Monitoring | Prometheus, Grafana |

---

## 1. System Overview

### Streaming Lifecycle

```
Streamer (OBS/FFmpeg)
       │  RTMP (rtmp://server:1935/live/<stream_key>)
       ▼
 Nginx RTMP Server
       │  Validates stream key via backend webhook
       │  Calls FFmpeg (exec directive)
       ▼
    FFmpeg
       │  Transcodes RTMP → HLS segments (1080p / 720p / 480p)
       │  Writes .ts segments + .m3u8 playlists to /tmp/hls/<key>/
       ▼
 Nginx HTTP server
       │  Serves HLS files at http://server:8080/hls/<key>/index.m3u8
       ▼
    Viewer Browser
       │  Video.js player fetches HLS segments over HTTP
       │  Adaptive Bitrate (ABR): switches between quality levels
       ▼
   Real-time Chat
       │  Socket.io WebSocket connection to backend
       │  Redis pub/sub fans out messages to all backend instances
```

### Why streaming protocols?

| Protocol | Role | Reason |
|---|---|---|
| **RTMP** | Ingest | Low-latency push protocol; natively supported by OBS, Streamlabs, hardware encoders |
| **HLS** | Playback | Works in every browser without plugins; supports ABR; CDN-friendly |
| **WebRTC** | Ultra-low-latency | Sub-second latency; used for two-way video calls; higher complexity |

HLS segments (2-second chunks) give ~6-10 seconds of end-to-end latency, which is acceptable for live streaming. WebRTC would give sub-1-second latency but is harder to scale.

---

## 2. Architecture

```
┌─────────────┐    RTMP     ┌──────────────────┐   HTTP/HLS   ┌────────────────┐
│  Streamer   │────────────▶│  Nginx RTMP      │─────────────▶│   Viewer CDN   │
│  (OBS/FFmpeg)│            │  + FFmpeg worker  │              │   (CloudFront) │
└─────────────┘            └──────────────────┘              └────────────────┘
                                    │ webhook
                                    ▼
┌────────────┐   REST/WS   ┌──────────────────┐   queries   ┌─────────────────┐
│  Frontend  │────────────▶│  Express Backend  │────────────▶│  PostgreSQL 16  │
│  (Next.js) │             │  (Socket.io)      │             │  (Users/Streams)│
└────────────┘             └──────────────────┘             └─────────────────┘
                                    │ pub/sub
                                    ▼
                           ┌──────────────────┐
                           │     Redis 7       │
                           │  (chat, counters) │
                           └──────────────────┘
```

---

## 3. Project Structure

```
stream-platform/
├── backend/                  # Node.js/Express API
│   ├── src/
│   │   ├── index.js          # Entry point
│   │   ├── config/           # Database + Redis connections
│   │   ├── controllers/      # Business logic per domain
│   │   ├── middleware/        # JWT auth, validation
│   │   ├── routes/           # Express routers
│   │   ├── services/         # Socket.io real-time service
│   │   └── utils/            # Logger, helpers
│   └── package.json
│
├── frontend/                 # Next.js 14 App Router
│   ├── app/
│   │   ├── page.tsx          # Home – live stream grid
│   │   ├── watch/[id]/page.tsx  # Stream watch page
│   │   ├── dashboard/page.tsx   # Streamer dashboard
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── components/
│   │   ├── stream/           # VideoPlayer, StreamCard
│   │   ├── chat/             # ChatBox
│   │   └── layout/           # Navbar
│   ├── context/              # AuthContext (JWT state)
│   ├── hooks/                # useStreamSocket
│   └── lib/                  # API client, constants
│
├── stream-server/
│   ├── nginx.conf            # Nginx RTMP + HTTP config
│   └── transcode.sh          # FFmpeg HLS transcoding script
│
├── database/
│   └── schema.sql            # PostgreSQL schema + indexes
│
├── docker/
│   ├── Dockerfile.backend
│   ├── Dockerfile.frontend
│   └── Dockerfile.stream-server
│
├── kubernetes/
│   └── deployment.yml        # Full k8s manifests (StatefulSet, Deployment, HPA, Ingress)
│
├── monitoring/
│   ├── docker-compose.monitoring.yml
│   ├── prometheus/
│   │   ├── prometheus.yml
│   │   └── alerts.yml
│   └── grafana/
│       └── datasources.yml
│
└── docker-compose.yml        # Full local stack
```

---

## 4. Database Schema

### Tables

| Table | Purpose |
|---|---|
| `users` | Registered users with stream key |
| `streams` | Streaming sessions (live/offline) |
| `followers` | Follower/following graph |
| `chat_messages` | Persistent chat history |
| `stream_analytics` | Minute-by-minute viewer/chat metrics |

### Key relationships
- `streams.user_id` → `users.id` (one-to-many)
- `followers.(follower_id, following_id)` → `users.id` (many-to-many self-join)
- `chat_messages.stream_id` → `streams.id`, `.user_id` → `users.id`

---

## 5. API Endpoints

### Authentication
| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Get JWT |
| GET | `/api/auth/profile` | Get own profile (auth required) |
| POST | `/api/auth/refresh-stream-key` | Rotate stream key (auth required) |

### Streams
| Method | Path | Description |
|---|---|---|
| GET | `/api/streams` | List live streams (paginated, filterable by category) |
| GET | `/api/streams/:id` | Get stream details |
| POST | `/api/streams` | Create stream (auth required) |
| POST | `/api/streams/:id/start` | Mark stream as live |
| POST | `/api/streams/:id/stop` | Mark stream offline |
| GET | `/api/streams/:id/viewer-count` | Real-time viewer count from Redis |
| GET | `/api/streams/:id/analytics` | Analytics (owner only) |
| POST | `/api/streams/webhook/on-publish` | Nginx RTMP webhook – validate key |
| POST | `/api/streams/webhook/on-done` | Nginx RTMP webhook – stream ended |

### Users
| Method | Path | Description |
|---|---|---|
| GET | `/api/users/:username` | Public profile |
| GET | `/api/users/:username/streams` | User's streams |
| GET | `/api/users/:username/followers` | Followers list |
| POST | `/api/users/:username/follow` | Follow user |
| DELETE | `/api/users/:username/follow` | Unfollow user |

### Chat
| Method | Path | Description |
|---|---|---|
| GET | `/api/chat/:streamId/messages` | Fetch message history |
| DELETE | `/api/chat/:streamId/messages/:id` | Delete message (stream owner) |

---

## 6. Real-Time Events (Socket.io)

### Client → Server
| Event | Payload | Description |
|---|---|---|
| `stream:join` | `streamId` | Join a stream room, increments viewer count |
| `stream:leave` | `streamId` | Leave room, decrements viewer count |
| `chat:send` | `{ streamId, message }` | Send a chat message |

### Server → Client
| Event | Payload | Description |
|---|---|---|
| `chat:message` | `ChatMessage` | New message (via Redis pub/sub) |
| `stream:viewer-count` | `{ stream_id, count }` | Updated viewer count |
| `error` | `{ message }` | Rate limit exceeded, auth error, etc. |

---

## 7. Setup & Running

### Prerequisites
- Docker & Docker Compose v2
- (Optional) OBS Studio for testing RTMP streaming

### Quick Start

```bash
# 1. Clone and enter the platform directory
cd stream-platform

# 2. Start all services
docker compose up --build

# 3. Open the frontend
open http://localhost:3000
```

Services exposed:
| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:4000 |
| HLS playback | http://localhost:8080/hls |
| RTMP ingest | rtmp://localhost:1935/live |
| PostgreSQL | localhost:5432 |
| Redis | localhost:6379 |

### Start Monitoring Stack

```bash
cd monitoring
docker compose -f docker-compose.monitoring.yml up -d

# Grafana: http://localhost:3001  (admin / admin123)
# Prometheus: http://localhost:9090
```

### Run Backend Tests

```bash
cd backend
npm install
npm test
```

### Test a Stream with FFmpeg (no OBS needed)

```bash
# Register a user and get your stream key
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"teststreamer","email":"test@example.com","password":"password123"}'

# Create a stream and start it via the dashboard at http://localhost:3000/dashboard

# Push a test stream with FFmpeg (replace SK with your stream key)
ffmpeg -re -f lavfi -i testsrc=size=1280x720:rate=30 \
       -f lavfi -i sine=frequency=440 \
       -c:v libx264 -preset veryfast -b:v 2000k \
       -c:a aac -b:a 128k \
       -f flv rtmp://localhost:1935/live/SK
```

---

## 8. Scalability Design

### 10 Viewers (single server)
- All services run on one Docker host
- No load balancing needed

### 1,000 Viewers (horizontal scaling)
- Run 2–3 backend instances behind Nginx load balancer
- Redis pub/sub ensures chat messages reach all instances
- HLS files served by CDN (CloudFront / Cloudflare)
- Read replicas for PostgreSQL

### 1,000,000 Viewers (large-scale)
1. **Kubernetes** – auto-scale backend with HPA based on CPU/memory
2. **CDN** – HLS segment distribution via CloudFront or Fastly (cache control: short TTL for .m3u8, long TTL for .ts)
3. **Multiple RTMP ingest nodes** – DNS round-robin, each with own FFmpeg worker
4. **Dedicated transcoding cluster** – offload FFmpeg to GPU instances
5. **Database sharding** – separate write primary, multiple read replicas
6. **Redis Cluster** – shard pub/sub channels across nodes

---

## 9. Security

| Concern | Solution |
|---|---|
| Stream key theft | Generated with `crypto.randomBytes(16)`, stored hashed in DB, never exposed in logs |
| JWT security | Short expiry (7d), `HS256`, stored in `localStorage` (can be moved to HttpOnly cookie) |
| Rate limiting | `express-rate-limit`: 100 req / 15 min per IP |
| Chat flooding | Redis-based per-user per-stream rate limit: 5 msg / 3 seconds |
| DDoS protection | Cloudflare in front of all HTTP/RTMP endpoints |
| Helmet | HTTP security headers set by `helmet` middleware |
| CORS | Restricted to known frontend origins via `ALLOWED_ORIGINS` env var |

---

## 10. Error Handling

| Scenario | Handling |
|---|---|
| Stream disconnect | Nginx `on_done` webhook marks stream offline; Redis viewer count cleared |
| Server overload | Express rate limiter returns 429; k8s HPA scales up pods |
| Video buffering | Video.js retries HLS segment fetch; ABR drops to lower quality |
| Chat flooding | Per-user Redis counter; socket emits `error` event after limit |
| Auth failure | 401 returned; client-side interceptor redirects to `/login` |
| DB connection lost | pg Pool retries; 500 returned to client with generic message |

---

## 11. Sequence Diagrams

### Stream Start
```
Streamer → OBS → RTMP (rtmp://server/live/<key>)
           Nginx → POST /api/streams/webhook/on-publish {name: key}
           Backend → SELECT user WHERE stream_key = key
           Backend → 200 OK (or 403 Forbidden → stream rejected)
           Nginx → exec FFmpeg → HLS segments written to disk
           Streamer → POST /api/streams/:id/start  (sets is_live=true, hls_url)
           Redis → SET stream:live:<id> 1
```

### Viewer Joins
```
Viewer → GET /watch/:id (Next.js page)
       → GET /api/streams/:id  (stream details, hls_url)
       → GET /api/chat/:id/messages  (seed last 50 messages)
       → socket.emit('stream:join', streamId)
       → Socket.io → Redis INCR stream:viewers:<id>
       → io.to(room).emit('stream:viewer-count', count)
       → Video.js → GET /hls/<key>/index.m3u8  (master playlist)
       → Video.js → GET /hls/<key>/720p.m3u8   (quality playlist)
       → Video.js → GET /hls/<key>/720p_00001.ts (segment)
```

---

*Built with ❤️ as a full production-grade streaming platform.*
