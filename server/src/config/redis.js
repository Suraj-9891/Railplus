import Redis from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

let redisClient = null;
const memoryFallback = new Map();

/**
 * In-memory fallback store used gracefully when Redis is offline in local dev
 * or when running isolated tests without an external Redis instance.
 */
const createFallbackClient = () => ({
  isFallback: true,
  status: 'ready',
  async get(key) {
    const entry = memoryFallback.get(key);
    if (!entry) return null;
    if (entry.expiresAt && entry.expiresAt <= Date.now()) {
      memoryFallback.delete(key);
      return null;
    }
    return entry.value;
  },
  async set(key, value, mode, ttlSeconds) {
    const expiresAt = mode === 'EX' && ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
    memoryFallback.set(key, { value: String(value), expiresAt });
    return 'OK';
  },
  async setex(key, ttlSeconds, value) {
    return this.set(key, value, 'EX', ttlSeconds);
  },
  async del(...keys) {
    let count = 0;
    for (const key of keys) {
      if (memoryFallback.delete(key)) count += 1;
    }
    return count;
  },
  async incr(key) {
    const current = Number((await this.get(key)) || 0) + 1;
    const prev = memoryFallback.get(key);
    memoryFallback.set(key, { value: String(current), expiresAt: prev?.expiresAt || null });
    return current;
  },
  async expire(key, ttlSeconds) {
    const prev = memoryFallback.get(key);
    if (!prev) return 0;
    prev.expiresAt = Date.now() + ttlSeconds * 1000;
    return 1;
  },
  async ping() {
    return 'PONG';
  },
  async quit() {
    return 'OK';
  },
});

export const initRedis = async () => {
  if (redisClient) return redisClient;

  if (env.isTest) {
    const { default: RedisMock } = await import('ioredis-mock');
    redisClient = new RedisMock();
    return redisClient;
  }

  try {
    const client = new Redis(env.redisUrl, {
      maxRetriesPerRequest: 1,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy: (times) => (times > 2 ? null : Math.min(times * 200, 1000)),
    });
    client.on('error', (err) => {
      logger.warn('Redis connection issue', { error: err.message });
    });
    await client.connect();
    await client.ping();
    redisClient = client;
    logger.info('Redis connected');
  } catch (err) {
    logger.warn('Redis unavailable, using in-memory cache fallback', { error: err.message });
    redisClient = createFallbackClient();
  }
  return redisClient;
};

export const getRedis = () => {
  if (!redisClient) {
    redisClient = createFallbackClient();
  }
  return redisClient;
};

export const setTestRedis = (client) => {
  redisClient = client;
};
