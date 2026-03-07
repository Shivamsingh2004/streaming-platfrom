import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { pool } from '../config/database';
import { redisClient } from '../config/redis';
import { logger } from '../config/logger';

interface ChatUser {
  id: string;
  username: string;
}

const verifyToken = (token: string): ChatUser | null => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET || 'secret') as ChatUser;
  } catch {
    return null;
  }
};

export const setupChatSocket = (io: Server): void => {
  io.on('connection', (socket: Socket) => {
    let currentUser: ChatUser | null = null;
    let currentStreamId: string | null = null;

    socket.on('authenticate', (token: string) => {
      currentUser = verifyToken(token);
      if (!currentUser) {
        socket.emit('error', { message: 'Invalid token' });
      } else {
        socket.emit('authenticated', { userId: currentUser.id });
      }
    });

    socket.on('join_stream', async (streamId: string) => {
      currentStreamId = streamId;
      socket.join(`stream:${streamId}`);
      // Increment viewer count
      const count = await redisClient.incr(`viewers:${streamId}`);
      io.to(`stream:${streamId}`).emit('viewer_count', count);
      logger.info(`User joined stream ${streamId}, viewers: ${count}`);
    });

    socket.on('leave_stream', async (streamId: string) => {
      socket.leave(`stream:${streamId}`);
      const count = await redisClient.decr(`viewers:${streamId}`);
      const safeCount = Math.max(0, count);
      if (count < 0) await redisClient.set(`viewers:${streamId}`, '0');
      io.to(`stream:${streamId}`).emit('viewer_count', safeCount);
    });

    socket.on('chat_message', async (data: { streamId: string; message: string }) => {
      if (!currentUser) {
        socket.emit('error', { message: 'Not authenticated' });
        return;
      }
      const { streamId, message } = data;
      if (!message || message.trim().length === 0 || message.length > 500) {
        socket.emit('error', { message: 'Invalid message' });
        return;
      }
      try {
        const id = uuidv4();
        await pool.query(
          'INSERT INTO chat_messages (id, stream_id, user_id, message) VALUES ($1, $2, $3, $4)',
          [id, streamId, currentUser.id, message.trim()]
        );
        const chatMessage = {
          id,
          streamId,
          userId: currentUser.id,
          username: currentUser.username,
          message: message.trim(),
          createdAt: new Date().toISOString(),
        };
        io.to(`stream:${streamId}`).emit('chat_message', chatMessage);
      } catch (error) {
        logger.error('Failed to save chat message', error);
      }
    });

    socket.on('disconnect', async () => {
      if (currentStreamId) {
        const count = await redisClient.decr(`viewers:${currentStreamId}`);
        const safeCount = Math.max(0, count);
        if (count < 0) await redisClient.set(`viewers:${currentStreamId}`, '0');
        io.to(`stream:${currentStreamId}`).emit('viewer_count', safeCount);
      }
    });
  });
};
