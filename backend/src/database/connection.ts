import knex, { Knex } from 'knex';
import { config } from '../config';
import { logger } from '../utils/logger';

const knexConfig: Knex.Config = {
  client: 'pg',
  connection: {
    host: config.db.host,
    port: config.db.port,
    database: config.db.name,
    user: config.db.user,
    password: config.db.password,
    ssl: config.db.ssl ? { rejectUnauthorized: false } : false,
  },
  pool: {
    min: config.db.poolMin,
    max: config.db.poolMax,
    acquireTimeoutMillis: 30_000,
    createTimeoutMillis: 30_000,
    destroyTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    reapIntervalMillis: 1_000,
  },
  migrations: {
    directory: `${__dirname}/migrations`,
    tableName: 'knex_migrations',
    extension: 'ts',
  },
  seeds: {
    directory: `${__dirname}/seeds`,
    extension: 'ts',
  },
  debug: config.isDevelopment,
  log: {
    warn(message: string) { logger.warn(message); },
    error(message: string) { logger.error(message); },
    deprecate(message: string) { logger.warn(`[DEPRECATED] ${message}`); },
    debug(message: string) { if (config.isDevelopment) logger.debug(message); },
  },
};

export const db: Knex = knex(knexConfig);

// ─── Table names (centralized to avoid typos) ─────────────────────────────
export const TABLES = {
  USERS: 'users',
  ROLES: 'roles',
  USER_ROLES: 'user_roles',
  REFRESH_TOKENS: 'refresh_tokens',
  CUSTOMERS: 'customers',
  KYC_DOCUMENTS: 'kyc_documents',
  ACCOUNTS: 'accounts',
  TRANSACTIONS: 'transactions',
  SCHEDULED_TRANSFERS: 'scheduled_transfers',
  LOANS: 'loans',
  LOAN_REPAYMENTS: 'loan_repayments',
  NOTIFICATIONS: 'notifications',
  AUDIT_LOGS: 'audit_logs',
  API_REQUEST_LOGS: 'api_request_logs',
} as const;
