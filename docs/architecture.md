# StreamSphere Architecture

## Table of Contents
1. [System Overview](#system-overview)
2. [Component Diagram](#component-diagram)
3. [Tech Stack Rationale](#tech-stack-rationale)
4. [Streaming Pipeline](#streaming-pipeline)
5. [Backend API Design](#backend-api-design)
6. [Database Design](#database-design)
7. [Authentication Design](#authentication-design)
8. [Real-time Chat Design](#real-time-chat-design)
9. [Scalability Plan](#scalability-plan)
10. [Error Handling](#error-handling)
11. [Security Practices](#security-practices)
12. [Folder Structure](#folder-structure)

---

## System Overview

StreamSphere is a production-ready real-time video streaming platform similar to Twitch or YouTube Live. The platform allows streamers to broadcast live video using standard RTMP-compatible software (OBS, Streamlabs, etc.) and viewers to watch streams in their browser via HLS.

### Lifecycle

```
Streamer → [OBS/Encoder] → RTMP Ingest (Nginx) → FFmpeg Transcoder
         → HLS Segments (multiple quality) → CDN/Static Serve
         → Viewer Browser (Video.js HLS player)
                                    ↕
                             Socket.io Chat
                                    ↕
                          Backend API (Node.js)
                                    ↕
                         PostgreSQL + Redis Cache
```

### Key Flows

**Stream Start:**
1. Streamer registers on platform and gets a stream key
2. Streamer configures OBS with `rtmp://<server>/live` + stream key
3. Nginx RTMP module receives the stream on port 1935
4. FFmpeg transcodes to 480p/720p/1080p HLS segments
5. Segments written to shared volume `/tmp/hls/<stream_key>/`
6. Streamer clicks "Start" in dashboard → backend marks stream as live
7. Viewers navigate to stream URL and Video.js loads HLS playlist

**Viewing:**
1. Browser loads `GET /streams/:id` → API returns stream metadata + stream_key
2. Video.js fetches `http://<nginx>:8080/hls/<stream_key>/index.m3u8`
3. Video.js auto-selects quality based on bandwidth (ABR)
4. Nginx serves .m3u8 and .ts segments with CORS headers
5. Socket.io client connects, joins `stream:<id>` room
6. Viewer count incremented in Redis atomically

**Chat:**
1. Client sends `authenticate` event with JWT
2. Client sends `join_stream` event with stream ID
3. Messages broadcast to all clients in `stream:<id>` room
4. Messages persisted to PostgreSQL asynchronously

---

## Component Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENT LAYER                            │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  Next.js Frontend (React + TypeScript)                  │   │
│  │  ┌──────────┐ ┌──────────┐ ┌────────────┐ ┌─────────┐  │   │
│  │  │  Video.js│ │ ChatBox  │ │  Dashboard │ │  Auth   │  │   │
│  │  │ HLS Play │ │Socket.io │ │  Pages     │ │  Pages  │  │   │
│  │  └──────────┘ └──────────┘ └────────────┘ └─────────┘  │   │
│  └────────────────────────┬────────────────────────────────┘   │
└───────────────────────────┼─────────────────────────────────────┘
                            │ HTTP / WebSocket
         ┌──────────────────┼──────────────────┐
         │                  │                  │
         ▼                  ▼                  ▼
┌──────────────┐  ┌──────────────────┐  ┌───────────────┐
│ Nginx Stream │  │  Node.js Backend │  │  Nginx HTTP   │
│ Server       │  │  (Express)       │  │  (HLS Serve)  │
│              │  │                  │  │               │
│ Port 1935    │  │  Port 4000       │  │  Port 8080    │
│ RTMP Ingest  │  │  REST API        │  │  /hls/**      │
│              │  │  Socket.io       │  │               │
└──────┬───────┘  └────────┬─────────┘  └───────────────┘
       │                   │
       │ Notify            │ Read/Write
       ▼                   ▼
┌──────────────┐  ┌──────────────────┐  ┌───────────────┐
│  FFmpeg      │  │   PostgreSQL     │  │    Redis      │
│  Transcoder  │  │   (Persistent)   │  │    (Cache)    │
│              │  │                  │  │               │
│ 480p/720p/   │  │  users           │  │  viewer_count │
│ 1080p HLS    │  │  streams         │  │  session data │
│              │  │  chat_messages   │  │  pub/sub      │
└──────┬───────┘  │  stream_analytics│  └───────────────┘
       │          │  followers       │
       ▼          └──────────────────┘
┌──────────────┐
│ /tmp/hls/    │
│ Shared Vol   │
│              │
│ stream_key/  │
│  index.m3u8  │
│  480p/       │
│  720p/       │
│  1080p/      │
└──────────────┘
```

---

## Tech Stack Rationale

### Frontend: Next.js + React + TypeScript
- **Next.js**: SSR capability for SEO on stream pages, file-based routing, optimized builds
- **TailwindCSS**: Rapid dark-mode UI development without CSS bloat
- **Video.js**: Battle-tested HLS player with adaptive bitrate support, wide browser compatibility
- **Socket.io client**: Automatic WebSocket fallback, reconnection handling built-in

### Backend: Node.js + Express + TypeScript
- **Node.js**: Event-driven, non-blocking I/O ideal for real-time WebSocket connections
- **Express**: Lightweight, flexible, extensive middleware ecosystem
- **TypeScript**: Type safety reduces runtime errors, better IDE support
- **Socket.io**: Room-based broadcasting, Redis adapter for horizontal scaling

### Streaming: Nginx RTMP + FFmpeg
- **Nginx RTMP module**: Production-proven RTMP ingest server, low latency
- **FFmpeg**: Industry-standard transcoder, supports hardware acceleration, ABR ladders
- **HLS**: Universal browser/device support, CDN-friendly, chunk-based delivery

### Database: PostgreSQL
- ACID transactions for user/stream data integrity
- UUID primary keys for distributed-safe IDs
- TIMESTAMPTZ for timezone-aware timestamps
- GIN/B-tree indexes for query performance

### Cache: Redis
- Atomic INCR/DECR for accurate concurrent viewer counts
- Pub/Sub for Socket.io horizontal scaling (Redis adapter)
- Low-latency key-value lookups (sub-millisecond)

### Container: Docker + Docker Compose
- Reproducible environments, isolated services
- Easy horizontal scaling with `docker-compose scale`
- Volume sharing between Nginx RTMP and HTTP servers

---

## Streaming Pipeline

### RTMP Ingest
```
OBS Studio → rtmp://server:1935/live/<stream_key>
             └── Nginx RTMP module receives stream
                 └── nginx.conf: application live { live on; hls on; }
```

### HLS Packaging (Nginx Built-in)
Nginx RTMP module packages incoming RTMP to HLS segments:
```
hls_fragment 3s;         # Each segment = 3 seconds
hls_playlist_length 20s; # Keep last 20s in playlist (low latency)
hls_nested on;           # Per-stream subdirectories
hls_path /tmp/hls;       # Output: /tmp/hls/<stream_key>/index.m3u8
```

### FFmpeg Transcoding (ABR Ladder)
For multi-quality output, the transcoder service runs FFmpeg:

| Quality | Resolution  | Video Bitrate | Audio Bitrate |
|---------|-------------|---------------|---------------|
| 480p    | 854×480     | 1400k         | 128k          |
| 720p    | 1280×720    | 2800k         | 128k          |
| 1080p   | 1920×1080   | 5000k         | 192k          |

FFmpeg uses `libx264` with `veryfast` preset for real-time encoding. The master playlist `index.m3u8` allows Video.js to automatically select quality based on available bandwidth.

### HLS Delivery
```
GET http://server:8080/hls/<stream_key>/index.m3u8
    └── Nginx HTTP serves from /tmp/hls/
        ├── CORS headers: Access-Control-Allow-Origin: *
        ├── Cache-Control: no-cache (live content)
        └── Proper MIME types for .m3u8 and .ts
```

### Latency Characteristics
- **RTMP → HLS**: ~6-10s glass-to-glass (3s segments + buffering)
- **Ultra-low latency** option: Use LL-HLS (Low Latency HLS) with 0.5s parts
- **WebRTC** (future): Sub-second latency for interactive streams

---

## Backend API Design

### Base URL: `http://server:4000`

### Authentication Endpoints

| Method | Path             | Auth | Description            |
|--------|------------------|------|------------------------|
| POST   | /auth/register   | No   | Register new user      |
| POST   | /auth/login      | No   | Login, get JWT token   |
| GET    | /auth/profile    | JWT  | Get current user info  |

**POST /auth/register**
```json
// Request
{ "username": "streamer1", "email": "user@example.com", "password": "securepass" }
// Response 201
{ "user": { "id": "uuid", "username": "streamer1", "email": "...", "created_at": "..." }, "token": "jwt..." }
```

**POST /auth/login**
```json
// Request
{ "email": "user@example.com", "password": "securepass" }
// Response 200
{ "user": { ... }, "token": "jwt..." }
```

### Stream Endpoints

| Method | Path                  | Auth | Description               |
|--------|-----------------------|------|---------------------------|
| GET    | /streams/live         | No   | List all live streams      |
| GET    | /streams/:id          | No   | Get stream by ID          |
| POST   | /streams              | JWT  | Create new stream          |
| POST   | /streams/:id/start    | JWT  | Mark stream as live        |
| POST   | /streams/:id/stop     | JWT  | Mark stream as ended       |

**GET /streams/live**
```json
// Response 200
{
  "streams": [
    {
      "id": "uuid", "title": "My Stream", "username": "streamer1",
      "is_live": true, "viewer_count": 42, "category": "gaming",
      "started_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

**POST /streams** (requires JWT)
```json
// Request
{ "title": "My Gaming Stream", "description": "Playing Minecraft", "category": "gaming" }
// Response 201
{ "stream": { "id": "uuid", "stream_key": "abc123...", "is_live": false, ... } }
```

### Health Check
```
GET /health → { "status": "ok" }
```

---

## Database Design

### Entity Relationship

```
users ──< streams ──< chat_messages
  │                        │
  └──< followers >──┘      │
                           │
streams ──< stream_analytics
```

### Tables

#### users
```sql
id          UUID PK        -- Distributed-safe primary key
username    VARCHAR(30)    -- Unique, alphanumeric + underscore
email       VARCHAR(255)   -- Unique, normalized
password_hash VARCHAR(255) -- bcrypt hash, cost factor 12
avatar_url  VARCHAR(500)   -- Optional profile picture URL
bio         TEXT           -- Optional user bio
created_at  TIMESTAMPTZ    -- Creation timestamp
updated_at  TIMESTAMPTZ    -- Last update timestamp
```
Indexes: `idx_users_email`, `idx_users_username` (both lookup-critical)

#### streams
```sql
id          UUID PK
user_id     UUID FK→users  -- Cascade delete
title       VARCHAR(200)   -- Stream title shown to viewers
description TEXT           -- Optional extended description
category    VARCHAR(100)   -- Gaming, Music, Talk, etc.
stream_key  VARCHAR(64)    -- Secret key for RTMP auth, UNIQUE
is_live     BOOLEAN        -- Currently broadcasting flag
thumbnail_url VARCHAR(500) -- Optional preview image
started_at  TIMESTAMPTZ    -- When stream went live
ended_at    TIMESTAMPTZ    -- When stream ended
created_at  TIMESTAMPTZ
```
Indexes: `idx_streams_user_id`, `idx_streams_is_live` (hot query path), `idx_streams_stream_key`

#### followers
```sql
id           UUID PK
follower_id  UUID FK→users  -- The user who follows
following_id UUID FK→users  -- The user being followed
created_at   TIMESTAMPTZ
UNIQUE(follower_id, following_id)  -- Prevent duplicate follows
```

#### chat_messages
```sql
id         UUID PK
stream_id  UUID FK→streams  -- Cascade delete
user_id    UUID FK→users    -- Cascade delete
message    TEXT             -- Chat content, max 500 chars enforced in app
is_deleted BOOLEAN          -- Soft delete for moderation
created_at TIMESTAMPTZ
```
Indexes: `idx_chat_messages_stream_id`, `idx_chat_messages_created_at DESC`

#### stream_analytics
```sql
id             UUID PK
stream_id      UUID UNIQUE FK→streams  -- One record per stream
peak_viewers   INT DEFAULT 0           -- Max concurrent viewers
total_messages INT DEFAULT 0           -- Total chat messages
created_at     TIMESTAMPTZ
```

### Query Performance Notes
- `WHERE is_live = true` uses partial index on boolean column
- `ORDER BY started_at DESC` benefits from default B-tree index
- Viewer counts use Redis INCR (not DB polling) for sub-millisecond reads
- Chat history loaded from DB on page load, then real-time via Socket.io

---

## Authentication Design

### JWT Token Lifecycle

```
Register/Login
     │
     ▼
Server generates JWT:
  payload: { id, email, username }
  secret: JWT_SECRET (env var)
  expiry: 7 days
     │
     ▼
Client stores in localStorage
(production: consider httpOnly cookies)
     │
     ▼
Every API request:
  Authorization: Bearer <token>
     │
     ▼
authenticate middleware:
  jwt.verify(token, secret)
  → attach req.user = decoded
     │
     ├── Valid → next()
     └── Invalid/Expired → 401
```

### Token Security
- **Secret rotation**: JWT_SECRET is environment variable, never committed to code
- **Short-lived tokens**: 7-day expiry limits damage from token theft
- **No refresh tokens** (simplicity): Users re-login after expiry
- **Production upgrade**: Use httpOnly cookies + CSRF protection instead of localStorage
- **bcrypt cost factor 12**: ~250ms hash time prevents brute force attacks

### Stream Key Security
- Generated as UUID v4 with hyphens removed (32 hex chars)
- Stored in DB, returned to owner only via authenticated API
- Used as RTMP path segment: `rtmp://server/live/<stream_key>`
- Never exposed in public stream listings (only returned to stream owner)

---

## Real-time Chat Design

### Socket.io Architecture

```
Client                    Socket.io Server           Redis
  │                             │                      │
  ├── connect ──────────────────►                      │
  ├── authenticate(jwt) ────────►                      │
  │                        verify JWT                  │
  │◄── authenticated ───────────┤                      │
  ├── join_stream(streamId) ────►                      │
  │                        INCR viewers:streamId ──────►
  │                        join room stream:streamId   │
  │◄── viewer_count(n) ─────────┤                      │
  ├── chat_message({streamId,   │                      │
  │      message}) ─────────────►                      │
  │                        INSERT chat_messages        │
  │                        emit to room ───────────────►
  │◄── chat_message(msg) ──────◄── broadcast ──────────┤
  ├── disconnect ───────────────►                      │
  │                        DECR viewers:streamId ──────►
```

### Redis Pub/Sub for Scaling
The `@socket.io/redis-adapter` enables multi-server Socket.io:
```typescript
io.adapter(createAdapter(redisPub, redisSub));
```
- Events published to Redis channel are received by all server instances
- Viewer count updates broadcast correctly across horizontal pod replicas
- Required for Kubernetes/Docker Swarm multi-instance deployments

### Message Validation
- Authentication required before sending messages
- Message length: 1–500 characters (enforced server-side)
- Empty/whitespace-only messages rejected
- Messages stored to PostgreSQL for replay/moderation
- Client-side buffer: last 200 messages in memory, oldest dropped

### Moderation Hooks
The `is_deleted` flag on `chat_messages` enables:
- Moderator soft-delete without losing audit trail
- Filtered queries for chat history
- Future: rate limiting per user per stream (Redis sorted sets)

---

## Scalability Plan

### Phase 1: Single Server (0–1k viewers/stream)
Current architecture handles this well:
- Nginx RTMP on single VM with adequate CPU for FFmpeg
- Node.js with Redis adapter ready for future scaling
- PostgreSQL connection pool (max: 20 connections)
- Redis single instance

### Phase 2: Multi-Server (1k–100k viewers)
```
               ┌─────────────┐
               │  Load Bal.  │ (HAProxy / AWS ALB)
               └──────┬──────┘
          ┌───────────┼───────────┐
          ▼           ▼           ▼
    ┌─────────┐ ┌─────────┐ ┌─────────┐
    │Backend 1│ │Backend 2│ │Backend 3│ (Node.js instances)
    └─────────┘ └─────────┘ └─────────┘
          └───────────┼───────────┘
                      ▼
               ┌─────────────┐
               │  Redis Clus.│ (Redis Cluster / ElastiCache)
               └─────────────┘
```
- Socket.io Redis adapter synchronizes events across all backends
- Stateless JWT auth works with any backend instance
- HLS served from CDN (CloudFront / Cloudflare) instead of Nginx HTTP

### Phase 3: Global Scale (100k–1M+ viewers)
```
Streamer → RTMP Edge (Nginx) → Origin Packager
                                      │
                    ┌─────────────────┴─────────────────┐
                    ▼                                     ▼
            CDN PoP (US-East)                    CDN PoP (EU-West)
             └── Viewer 1..N                     └── Viewer 1..N
```
- **RTMP Ingest**: Multiple regional ingest points with stream replication
- **CDN Integration**: HLS segments pushed to S3/GCS, CDN pulls from origin
- **Stream replication**: Primary ingest → multi-region origin servers
- **Database**: PostgreSQL read replicas for viewer queries, writes to primary
- **Chat scaling**: Kafka message bus between chat services, Redis Cluster
- **Viewer counting**: Redis HyperLogLog for approximate unique viewer counts
- **Kubernetes**: HPA (Horizontal Pod Autoscaler) based on connection count

---

## Error Handling

### Backend
- All async route handlers wrapped in try/catch → `next(error)`
- Global `errorHandler` middleware catches all unhandled errors
- Winston logger records errors with stack traces and request context
- Database connection errors handled in pool `error` event → graceful restart
- Redis connection errors logged, retried with exponential backoff

### Frontend
- API calls in try/catch blocks, errors shown to user
- Socket.io automatic reconnection on disconnect
- JWT expiry → redirect to login page
- Invalid stream ID → redirect to home page

### Stream Lifecycle
- Streamer disconnects unexpectedly → Nginx RTMP marks stream ended
- Future: webhook from Nginx `on_done` → API automatically stops stream

---

## Security Practices

### Input Validation
- `express-validator` on all POST routes (email format, password length, username regex)
- Message length validated server-side in Socket.io handlers
- SQL injection prevented via parameterized queries (`$1, $2` placeholders)
- No raw SQL string interpolation anywhere in codebase

### Authentication & Authorization
- Passwords hashed with bcrypt (cost 12)
- JWT verified on every protected route
- Stream operations (start/stop) verify `user_id` matches JWT user
- No sensitive data (password_hash, stream_key) in public API responses

### Transport Security
- CORS configured to allow only frontend origin (not `*`)
- Production: HTTPS enforced via reverse proxy (Caddy/nginx)
- Stream key treated as secret, only returned to authenticated owner

### Infrastructure
- Database password via environment variables (not hardcoded)
- JWT secret via environment variables
- Docker secrets or Kubernetes Secrets for production credentials
- Redis password support via `REDIS_PASSWORD` env var

### Known Limitations (Future Work)
- Rate limiting not yet implemented (add `express-rate-limit`)
- CSRF protection not implemented (relevant if switching to cookies)
- Chat message XSS: frontend uses React which escapes by default
- Stream key rotation endpoint not yet implemented
- No IP-based stream key authentication in Nginx RTMP

---

## Folder Structure

```
streaming-platform/
├── backend/                  # Node.js/Express API server
│   ├── src/
│   │   ├── config/           # Database, Redis, Logger setup
│   │   │   ├── database.ts   # PostgreSQL pool configuration
│   │   │   ├── redis.ts      # Redis client instances
│   │   │   └── logger.ts     # Winston logger
│   │   ├── controllers/      # Route handler logic
│   │   │   ├── authController.ts    # Register, login, profile
│   │   │   └── streamController.ts  # CRUD + start/stop streams
│   │   ├── middleware/       # Express middleware
│   │   │   ├── auth.ts       # JWT authentication middleware
│   │   │   ├── validate.ts   # express-validator middleware
│   │   │   └── errorHandler.ts  # Global error handler
│   │   ├── routes/           # Express router definitions
│   │   │   ├── auth.ts       # /auth routes
│   │   │   └── streams.ts    # /streams routes
│   │   ├── socket/           # Socket.io event handlers
│   │   │   └── chat.ts       # Chat, viewer count events
│   │   └── index.ts          # App entry point
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
├── frontend/                 # Next.js React application
│   ├── pages/                # Next.js file-based routing
│   │   ├── _app.tsx          # Global layout wrapper
│   │   ├── index.tsx         # Home page (live streams grid)
│   │   ├── login.tsx         # Login form
│   │   ├── register.tsx      # Registration form
│   │   ├── dashboard.tsx     # Streamer control panel
│   │   └── watch/[id].tsx    # Dynamic stream viewer page
│   ├── components/           # Reusable React components
│   │   ├── Navbar.tsx        # Navigation bar
│   │   ├── StreamCard.tsx    # Stream preview card
│   │   ├── VideoPlayer.tsx   # Video.js HLS player
│   │   └── ChatBox.tsx       # Real-time chat component
│   ├── services/
│   │   └── api.ts            # Axios API client + TypeScript interfaces
│   ├── styles/
│   │   └── globals.css       # Tailwind base + global styles
│   ├── next.config.js        # Next.js configuration
│   ├── tailwind.config.js    # Tailwind customization
│   ├── postcss.config.js     # PostCSS plugins
│   └── tsconfig.json
├── stream-server/
│   └── nginx.conf            # Nginx RTMP + HTTP config
├── transcoder/
│   └── transcode.sh          # FFmpeg ABR transcoding script
├── database/
│   └── migrations/
│       └── 001_init.sql      # Schema initialization
├── docker/
│   ├── backend.Dockerfile    # Multi-stage Node.js build
│   ├── frontend.Dockerfile   # Multi-stage Next.js build
│   ├── nginx.Dockerfile      # Nginx RTMP image
│   └── transcoder.Dockerfile # FFmpeg image
├── docs/
│   └── architecture.md       # This document
├── docker-compose.yml        # Full stack orchestration
├── .env.example              # Environment variable template
├── .gitignore
└── README.md
```
