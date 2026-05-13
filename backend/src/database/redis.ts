import Redis from 'ioredis';
import { config } from '../config';
import { logger } from '../utils/logger';

const redisOptions: Redis.RedisOptions = {
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
  retryStrategy: (times) => {
    if (times > 10) {
      logger.error('Redis: max retry attempts reached');
      return null;
    }
    return Math.min(times * 100, 3000);
  },
  reconnectOnError: (err) => {
    logger.warn('Redis reconnect on error', { error: err.message });
    return true;
  },
  enableOfflineQueue: true,
  lazyConnect: true,
};

export const redisClient = new Redis(redisOptions);

redisClient.on('connect', () => logger.info('Redis: connecting...'));
redisClient.on('ready', () => logger.info('Redis: ready'));
redisClient.on('error', (err) => logger.error('Redis error', { error: err.message }));
redisClient.on('close', () => logger.info('Redis: connection closed'));

// ─── Session/Token cache helpers ──────────────────────────────────────────

export async function cacheSet(key: string, value: string, ttl?: number): Promise<void> {
  const t = ttl ?? config.redis.ttl;
  await redisClient.setex(key, t, value);
}

export async function cacheGet(key: string): Promise<string | null> {
  return redisClient.get(key);
}

export async function cacheDel(key: string): Promise<void> {
  await redisClient.del(key);
}

export async function cacheExists(key: string): Promise<boolean> {
  const result = await redisClient.exists(key);
  return result === 1;
}

// ─── JWT Blocklist (for logout) ───────────────────────────────────────────

export async function blockToken(jti: string, expiresInSeconds: number): Promise<void> {
  await redisClient.setex(`blocklist:${jti}`, expiresInSeconds, '1');
}

export async function isTokenBlocked(jti: string): Promise<boolean> {
  return cacheExists(`blocklist:${jti}`);
}
