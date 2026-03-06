-- ============================================================
-- Real-Time Streaming Platform - PostgreSQL Schema
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- USERS TABLE
-- Stores registered users (streamers and viewers)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id            UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    username      VARCHAR(50)  NOT NULL UNIQUE,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    display_name  VARCHAR(100),
    avatar_url    TEXT,
    bio           TEXT,
    is_streamer   BOOLEAN      DEFAULT FALSE,
    stream_key    VARCHAR(64)  UNIQUE,       -- Secret key used for RTMP ingest
    created_at    TIMESTAMPTZ  DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  DEFAULT NOW()
);

CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_email    ON users(email);
CREATE INDEX idx_users_stream_key ON users(stream_key);

-- ============================================================
-- STREAMS TABLE
-- Represents a single streaming session
-- ============================================================
CREATE TABLE IF NOT EXISTS streams (
    id            UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id       UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title         VARCHAR(255) NOT NULL,
    description   TEXT,
    thumbnail_url TEXT,
    category      VARCHAR(100),
    tags          TEXT[],
    is_live       BOOLEAN      DEFAULT FALSE,
    started_at    TIMESTAMPTZ,
    ended_at      TIMESTAMPTZ,
    hls_url       TEXT,               -- URL to HLS playlist (.m3u8)
    viewer_count  INTEGER      DEFAULT 0,
    peak_viewers  INTEGER      DEFAULT 0,
    created_at    TIMESTAMPTZ  DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  DEFAULT NOW()
);

CREATE INDEX idx_streams_user_id  ON streams(user_id);
CREATE INDEX idx_streams_is_live  ON streams(is_live);
CREATE INDEX idx_streams_category ON streams(category);

-- ============================================================
-- FOLLOWERS TABLE
-- Tracks follower/following relationships between users
-- ============================================================
CREATE TABLE IF NOT EXISTS followers (
    id          UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    follower_id UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    following_id UUID       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(follower_id, following_id),
    CHECK (follower_id <> following_id)
);

CREATE INDEX idx_followers_follower_id  ON followers(follower_id);
CREATE INDEX idx_followers_following_id ON followers(following_id);

-- ============================================================
-- CHAT MESSAGES TABLE
-- Stores chat messages for streams (archive / moderation)
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_messages (
    id         UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    stream_id  UUID        NOT NULL REFERENCES streams(id) ON DELETE CASCADE,
    user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message    TEXT        NOT NULL,
    is_deleted BOOLEAN     DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_chat_messages_stream_id  ON chat_messages(stream_id);
CREATE INDEX idx_chat_messages_user_id    ON chat_messages(user_id);
CREATE INDEX idx_chat_messages_created_at ON chat_messages(created_at);

-- ============================================================
-- STREAM ANALYTICS TABLE
-- Aggregated viewer metrics per stream, collected every minute
-- ============================================================
CREATE TABLE IF NOT EXISTS stream_analytics (
    id           UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    stream_id    UUID        NOT NULL REFERENCES streams(id) ON DELETE CASCADE,
    viewer_count INTEGER     DEFAULT 0,
    chat_rate    FLOAT       DEFAULT 0.0,  -- messages per minute
    recorded_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_stream_analytics_stream_id   ON stream_analytics(stream_id);
CREATE INDEX idx_stream_analytics_recorded_at ON stream_analytics(recorded_at);

-- ============================================================
-- TRIGGER: auto-update updated_at on users
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_streams_updated_at
    BEFORE UPDATE ON streams
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
