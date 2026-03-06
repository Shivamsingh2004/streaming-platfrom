'use strict';

const Redis = require('ioredis');
const logger = require('../utils/logger');

let redisClient;
let redisSubscriber;

function createRedisClient() {
  const client = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: true,
  });

  client.on('connect', () => logger.info('Redis client connected'));
  client.on('error', (err) => logger.error('Redis client error:', err));
  client.on('reconnecting', () => logger.warn('Redis client reconnecting...'));

  return client;
}

async function connectRedis() {
  redisClient = createRedisClient();
  redisSubscriber = createRedisClient();

  await redisClient.connect();
  await redisSubscriber.connect();

  logger.info('Redis connected (publisher + subscriber clients)');
}

function getRedisClient() {
  if (!redisClient) throw new Error('Redis client not initialised – call connectRedis() first');
  return redisClient;
}

function getRedisSubscriber() {
  if (!redisSubscriber) throw new Error('Redis subscriber not initialised – call connectRedis() first');
  return redisSubscriber;
}

module.exports = { connectRedis, getRedisClient, getRedisSubscriber };
