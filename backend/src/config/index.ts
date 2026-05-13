import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function required(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function optional(key: string, defaultValue: string): string {
  return process.env[key] || defaultValue;
}

function optionalInt(key: string, defaultValue: number): number {
  const value = process.env[key];
  return value ? parseInt(value, 10) : defaultValue;
}

function optionalBool(key: string, defaultValue: boolean): boolean {
  const value = process.env[key];
  if (value === undefined) return defaultValue;
  return value.toLowerCase() === 'true';
}

export const config = {
  env: optional('NODE_ENV', 'development'),
  isProduction: optional('NODE_ENV', 'development') === 'production',
  isDevelopment: optional('NODE_ENV', 'development') === 'development',
  isTest: optional('NODE_ENV', 'development') === 'test',
  port: optionalInt('PORT', 4000),
  frontendUrl: optional('FRONTEND_URL', 'http://localhost:3000'),
  apiPrefix: '/api/v1',

  db: {
    host: optional('DB_HOST', 'localhost'),
    port: optionalInt('DB_PORT', 5432),
    name: optional('DB_NAME', 'corebank'),
    user: optional('DB_USER', 'corebank_user'),
    password: optional('DB_PASSWORD', 'corebank_pass'),
    poolMin: optionalInt('DB_POOL_MIN', 2),
    poolMax: optionalInt('DB_POOL_MAX', 10),
    ssl: optionalBool('DB_SSL', false),
  },

  redis: {
    host: optional('REDIS_HOST', 'localhost'),
    port: optionalInt('REDIS_PORT', 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    ttl: optionalInt('REDIS_TTL', 3600),
  },

  jwt: {
    secret: optional('JWT_SECRET', 'dev-secret-change-in-production-min-32chars'),
    expiresIn: optional('JWT_EXPIRES_IN', '8h'),
    refreshExpiresIn: optional('JWT_REFRESH_EXPIRES_IN', '7d'),
    algorithm: 'HS256' as const,
  },

  session: {
    timeoutMinutes: optionalInt('SESSION_TIMEOUT_MINUTES', 30),
  },

  rateLimit: {
    windowMs: optionalInt('RATE_LIMIT_WINDOW_MS', 900000),
    max: optionalInt('RATE_LIMIT_MAX', 100),
  },

  cors: {
    origins: optional('CORS_ORIGINS', 'http://localhost:3000').split(','),
    credentials: optionalBool('CORS_CREDENTIALS', true),
  },

  logging: {
    level: optional('LOG_LEVEL', 'info'),
    format: optional('LOG_FORMAT', 'json'),
    dir: optional('LOG_DIR', './logs'),
  },

  security: {
    bcryptRounds: optionalInt('BCRYPT_ROUNDS', 12),
    csrfEnabled: optionalBool('CSRF_ENABLED', false), // disabled for API
    helmetEnabled: optionalBool('HELMET_ENABLED', true),
  },

  testing: {
    seedTestData: optionalBool('SEED_TEST_DATA', false),
    enableTestEndpoints: optionalBool('ENABLE_TEST_ENDPOINTS', false),
  },

  email: {
    provider: optional('EMAIL_PROVIDER', 'mock'),
    from: optional('EMAIL_FROM', 'noreply@corebank.test'),
  },

  sms: {
    provider: optional('SMS_PROVIDER', 'mock'),
    from: optional('SMS_FROM', 'COREBANK'),
  },
} as const;

export type Config = typeof config;
