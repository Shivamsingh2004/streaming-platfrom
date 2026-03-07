import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import authRoutes from './routes/auth';
import streamRoutes from './routes/streams';
import { errorHandler } from './middleware/errorHandler';
import { connectDatabase } from './config/database';
import { redisSub, redisPub } from './config/redis';
import { setupChatSocket } from './socket/chat';
import { logger } from './config/logger';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
  },
});

// Redis adapter for horizontal scaling
io.adapter(createAdapter(redisPub, redisSub));

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000' }));
app.use(express.json());
app.use(morgan('combined', { stream: { write: (msg) => logger.http(msg.trim()) } }));

app.use('/auth', authRoutes);
app.use('/streams', streamRoutes);

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.use(errorHandler);

setupChatSocket(io);

const PORT = parseInt(process.env.PORT || '4000');

const start = async () => {
  try {
    await connectDatabase();
    httpServer.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
    });
  } catch (error) {
    logger.error('Failed to start server', error);
    process.exit(1);
  }
};

start();
