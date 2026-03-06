'use strict';

const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { getRedisClient, getRedisSubscriber } = require('../config/redis');
const { query } = require('../config/database');
const logger = require('../utils/logger');

// ── Rate-limit helpers ─────────────────────────────────────────────────────────
const MESSAGE_RATE_LIMIT = 5; // max messages per window
const MESSAGE_WINDOW_MS = 3000; // window size in ms

async function isRateLimited(userId, streamId, redis) {
  const key = `ratelimit:chat:${userId}:${streamId}`;
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.pexpire(key, MESSAGE_WINDOW_MS);
  }
  return count > MESSAGE_RATE_LIMIT;
}

// ── Socket.io initialisation ───────────────────────────────────────────────────
function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : '*',
      credentials: true,
    },
  });

  // ── Auth middleware ──────────────────────────────────────────────────────────
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) {
      // Allow unauthenticated viewers (read-only)
      socket.user = null;
      return next();
    }
    try {
      socket.user = jwt.verify(token, process.env.JWT_SECRET);
      next();
    } catch (err) {
      logger.warn('Socket auth failed:', err.message);
      next(new Error('Authentication failed'));
    }
  });

  // ── Redis pub/sub for horizontal scaling ────────────────────────────────────
  const publisher = getRedisClient();
  const subscriber = getRedisSubscriber();

  // Subscribe to all stream chat channels
  subscriber.psubscribe('chat:*', (err) => {
    if (err) logger.error('Redis psubscribe error:', err);
  });

  subscriber.on('pmessage', (_pattern, channel, rawMessage) => {
    const streamId = channel.split(':')[1];
    try {
      const message = JSON.parse(rawMessage);
      io.to(`stream:${streamId}`).emit('chat:message', message);
    } catch (e) {
      logger.error('Failed to parse Redis chat message:', e);
    }
  });

  // ── Connection handler ───────────────────────────────────────────────────────
  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id} user=${socket.user?.username || 'guest'}`);

    // ── Join stream room ───────────────────────────────────────────────────────
    socket.on('stream:join', async (streamId) => {
      if (!streamId || typeof streamId !== 'string') return;

      socket.join(`stream:${streamId}`);

      const redis = getRedisClient();
      const viewerCount = await redis.incr(`stream:viewers:${streamId}`);
      await redis.expire(`stream:viewers:${streamId}`, 86400);

      // Broadcast updated viewer count to everyone in the room
      io.to(`stream:${streamId}`).emit('stream:viewer-count', { stream_id: streamId, count: viewerCount });
      socket.data.currentStream = streamId;
    });

    // ── Leave stream room ──────────────────────────────────────────────────────
    socket.on('stream:leave', async (streamId) => {
      if (!streamId) return;
      socket.leave(`stream:${streamId}`);
      await decrementViewerCount(streamId);
    });

    // ── Send chat message ──────────────────────────────────────────────────────
    socket.on('chat:send', async (data) => {
      if (!socket.user) {
        return socket.emit('error', { message: 'Authentication required to chat' });
      }

      const { streamId, message } = data || {};
      if (!streamId || !message || typeof message !== 'string') {
        return socket.emit('error', { message: 'Invalid message format' });
      }

      const trimmed = message.trim();
      if (trimmed.length === 0 || trimmed.length > 500) {
        return socket.emit('error', { message: 'Message must be 1–500 characters' });
      }

      const redis = getRedisClient();

      // Rate limiting
      const limited = await isRateLimited(socket.user.id, streamId, redis);
      if (limited) {
        return socket.emit('error', { message: 'Sending messages too fast – please slow down' });
      }

      // Persist to DB
      let savedMessage;
      try {
        const result = await query(
          `INSERT INTO chat_messages (stream_id, user_id, message)
           VALUES ($1, $2, $3)
           RETURNING id, message, created_at`,
          [streamId, socket.user.id, trimmed],
        );
        savedMessage = result.rows[0];
      } catch (err) {
        logger.error('Failed to persist chat message:', err);
        return socket.emit('error', { message: 'Failed to send message' });
      }

      const chatEvent = {
        id: savedMessage.id,
        stream_id: streamId,
        user: {
          id: socket.user.id,
          username: socket.user.username,
        },
        message: trimmed,
        created_at: savedMessage.created_at,
      };

      // Publish to Redis so all server instances broadcast it
      await publisher.publish(`chat:${streamId}`, JSON.stringify(chatEvent));
    });

    // ── Disconnect ─────────────────────────────────────────────────────────────
    socket.on('disconnect', async () => {
      logger.info(`Socket disconnected: ${socket.id}`);
      const streamId = socket.data.currentStream;
      if (streamId) await decrementViewerCount(streamId);
    });
  });

  async function decrementViewerCount(streamId) {
    try {
      const redis = getRedisClient();
      const newCount = await redis.decr(`stream:viewers:${streamId}`);
      const safeCount = Math.max(0, newCount);
      if (safeCount !== newCount) await redis.set(`stream:viewers:${streamId}`, '0');

      io.to(`stream:${streamId}`).emit('stream:viewer-count', {
        stream_id: streamId,
        count: safeCount,
      });
    } catch (err) {
      logger.error('decrementViewerCount error:', err);
    }
  }

  logger.info('Socket.io server initialised');
  return io;
}

module.exports = { initSocketServer };
