import Redis from 'ioredis';
import { logger } from './logger';

export const createRedisClient = (): Redis => {
  const client = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || undefined,
    retryStrategy: (times) => Math.min(times * 50, 2000),
  });

  client.on('connect', () => logger.info('Redis connected'));
  client.on('error', (err) => logger.error('Redis error', err));

  return client;
};

export const redisClient = createRedisClient();
export const redisSub = createRedisClient();
export const redisPub = createRedisClient();
