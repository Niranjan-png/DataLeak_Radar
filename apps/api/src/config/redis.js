import { Redis } from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

let redisClient = null;

/**
 * Builds BullMQ-compatible ioredis client options with automatic TLS for rediss:// URLs.
 * @param {string} redisUrl
 */
export function buildRedisOptions(redisUrl) {
  const parsed = new URL(redisUrl);
  const useTls = parsed.protocol === 'rediss:';

  return {
    lazyConnect: true,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    connectTimeout: 5000,
    retryStrategy: (times) => {
      if (times > 5) {
        return null;
      }
      return Math.min(times * 250, 2000);
    },
    ...(useTls ? { tls: { rejectUnauthorized: true } } : {}),
  };
}

/**
 * @param {string} [redisUrl]
 */
export function getRedisClient(redisUrl = env.REDIS_URL) {
  if (redisClient) {
    return redisClient;
  }

  const client = new Redis(redisUrl, buildRedisOptions(redisUrl));

  client.on('connect', () => {
    logger.info('Connected to Redis');
  });

  client.on('error', (err) => {
    logger.warn({ err }, 'Redis client error');
  });

  redisClient = client;
  return client;
}

export function createRedisConnection(redisUrl = env.REDIS_URL) {
  const client = new Redis(redisUrl, buildRedisOptions(redisUrl));
  client.on('error', (err) => {
    logger.warn({ err }, 'Redis auxiliary connection error');
  });
  return client;
}

export async function connectRedis(redisUrl = env.REDIS_URL) {
  const client = getRedisClient(redisUrl);
  if (client.status === 'wait') {
    await client.connect();
  }
  return client;
}

export async function disconnectRedis() {
  if (!redisClient) {
    return;
  }

  const client = redisClient;
  redisClient = null;
  if (client.status === 'ready' || client.status === 'connecting') {
    await client.quit();
  } else {
    client.disconnect();
  }
}

export async function getRedisHealth() {
  const client = getRedisClient();
  const start = Date.now();

  try {
    if (client.status === 'wait') {
      await client.connect();
    }
    const pong = await client.ping();
    return pong === 'PONG' ? { status: 'up', latencyMs: Date.now() - start } : { status: 'down' };
  } catch (err) {
    logger.warn({ err }, 'Redis health check failed');
    return { status: 'down' };
  }
}
