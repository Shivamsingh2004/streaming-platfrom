# StreamSphere 🚀

### Real-Time Video Streaming Platform

StreamSphere is a **scalable real-time video streaming platform** designed for creators and viewers to broadcast and watch live content with minimal latency.
It combines modern web technologies, streaming protocols, and distributed system design to deliver **high-performance live streaming with chat and analytics**.

This project demonstrates **full-stack engineering, real-time communication, distributed streaming infrastructure, and DevOps deployment**, making it a strong portfolio project for backend, full-stack, and system design roles.

---

# ✨ Features

## Live Streaming

* Broadcast live video using RTMP ingest
* Real-time video delivery using HLS
* Adaptive bitrate streaming
* Low latency playback

## Live Chat

* Real-time chat using WebSockets
* Redis pub/sub architecture
* Scalable messaging system
* Moderation support

## Creator Dashboard

* Start and stop streams
* Manage stream title and category
* View stream analytics
* Monitor viewer count

## Viewer Experience

* Watch live streams instantly
* Follow streamers
* Browse trending streams
* Responsive UI

## Authentication

* Secure JWT authentication
* User login and registration
* Protected creator routes

---

# 🏗 System Architecture

The streaming pipeline follows a standard distributed streaming architecture:

```
Streamer (OBS)
      │
      ▼
RTMP Ingest Server (NGINX)
      │
      ▼
Transcoding (FFmpeg)
      │
      ▼
HLS Segments
      │
      ▼
CDN / HTTP Server
      │
      ▼
Video Player (Frontend)
```

### Flow Explanation

1. **Streamer broadcasts video** using OBS Studio.
2. The stream is sent to an **RTMP ingest server**.
3. The server uses **FFmpeg** to transcode the stream.
4. Video is converted into **HLS segments**.
5. Segments are delivered via HTTP/CDN.
6. The frontend player streams the content in real time.

---

# 🧠 Tech Stack

## Frontend

* Next.js
* React
* Tailwind CSS
* Video.js
* Socket.io Client

## Backend

* Node.js
* Express / NestJS
* WebSockets
* JWT Authentication

## Streaming Infrastructure

* NGINX RTMP Module
* FFmpeg
* HLS Protocol

## Database

* PostgreSQL (persistent data)
* Redis (cache and pub/sub)

## Storage

* AWS S3 (recorded streams and thumbnails)

## DevOps

* Docker
* Docker Compose
* Environment configuration

---

# 📂 Project Structure

```
streamsphere
│
├── frontend
│   ├── components
│   ├── pages
│   ├── services
│   └── styles
│
├── backend
│   ├── controllers
│   ├── routes
│   ├── services
│   ├── websocket
│   └── middleware
│
├── stream-server
│   └── nginx.conf
│
├── database
│   └── schema.sql
│
├── docker
│   ├── backend.Dockerfile
│   ├── frontend.Dockerfile
│   └── nginx.Dockerfile
│
├── docker-compose.yml
└── README.md
```

---

# 🗄 Database Schema

## Users

| Field      | Type      |
| ---------- | --------- |
| id         | UUID      |
| username   | varchar   |
| email      | varchar   |
| password   | varchar   |
| created_at | timestamp |

## Streams

| Field      | Type    |
| ---------- | ------- |
| id         | UUID    |
| user_id    | UUID    |
| title      | varchar |
| stream_key | varchar |
| is_live    | boolean |

## ChatMessages

| Field      | Type      |
| ---------- | --------- |
| id         | UUID      |
| stream_id  | UUID      |
| user_id    | UUID      |
| message    | text      |
| created_at | timestamp |

---

# 🔐 Authentication

Authentication uses **JWT tokens**.

### Endpoints

```
POST /api/auth/register
POST /api/auth/login
GET  /api/auth/profile
```

### Token Flow

1. User logs in
2. Server generates JWT
3. Client stores token
4. Token sent in Authorization header
5. Backend verifies token

---

# 🎥 Streaming Setup

### RTMP Ingest URL

```
rtmp://localhost/live
```

### Stream Key

Each user receives a unique stream key.

Example:

```
rtmp://localhost/live/stream_key
```

---

# ⚙ NGINX RTMP Configuration

Example configuration:

```
rtmp {
    server {
        listen 1935;
        chunk_size 4096;

        application live {
            live on;
            record off;
        }
    }
}
```

This server receives the RTMP stream and forwards it for transcoding.

---

# 🔄 Video Transcoding

FFmpeg converts RTMP streams to HLS.

Example command:

```
ffmpeg -i rtmp://localhost/live/stream_key \
-c:v libx264 \
-c:a aac \
-f hls \
-hls_time 4 \
-hls_list_size 5 \
stream.m3u8
```

Output files:

```
stream.m3u8
segment_001.ts
segment_002.ts
segment_003.ts
```

---

# 💬 Real-Time Chat

Chat is implemented using **WebSockets**.

Architecture:

```
Client
   │
   ▼
Socket.io Server
   │
   ▼
Redis Pub/Sub
   │
   ▼
Other Servers
```

Benefits:

* Real-time communication
* Horizontal scalability
* Low latency messaging

---

# 🖥 Video Player

The frontend uses **Video.js** for playback.

Example usage:

```
<video
  id="player"
  class="video-js"
  controls
  autoplay
>
  <source src="/streams/stream.m3u8" type="application/x-mpegURL">
</video>
```

---

# 🐳 Docker Setup

Run the full stack using Docker.

### Build containers

```
docker-compose build
```

### Start services

```
docker-compose up
```

Services started:

* frontend
* backend
* nginx-rtmp
* postgres
* redis

---

# 🚀 Running the Project

### 1. Clone repository

```
git clone https://github.com/username/streamsphere.git
```

### 2. Install dependencies

```
npm install
```

### 3. Start services

```
docker-compose up
```

### 4. Start frontend

```
npm run dev
```

---

# 📈 Scalability

The platform can scale using:

* Load balancers
* CDN distribution
* Horizontal server scaling
* Redis cluster
* Kubernetes orchestration

Large-scale architecture includes:

```
Load Balancer
     │
     ▼
Streaming Servers
     │
     ▼
Transcoding Workers
     │
     ▼
CDN Edge Nodes
```

---

# 🛡 Security

Security measures include:

* Stream key protection
* JWT authentication
* Rate limiting
* Input validation
* Chat moderation

---

# 🧪 Future Improvements

* AI-based chat moderation
* Stream recommendation system
* Multi-region deployment
* Mobile applications
* Recording highlights
* Stream monetization

---

# 📚 Learning Outcomes

This project demonstrates:

* Distributed system design
* Video streaming infrastructure
* Real-time WebSocket systems
* Backend API architecture
* DevOps containerization

---

# 📄 License

MIT License

---

# 👨‍💻 Author

**Shivam Singh**

Frontend Developer
React • Next.js • TypeScript • System Design

---

⭐ If you found this project helpful, consider giving it a star.
