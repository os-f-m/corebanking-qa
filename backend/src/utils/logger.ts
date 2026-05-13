import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import { config } from '../config';

const { combine, timestamp, json, colorize, printf, errors } = winston.format;

const consoleFormat = printf(({ level, message, timestamp, stack, ...meta }) => {
  const metaStr = Object.keys(meta).length > 0 ? `\n  ${JSON.stringify(meta, null, 2)}` : '';
  const stackStr = stack ? `\n${stack}` : '';
  return `${timestamp} [${level}] ${message}${metaStr}${stackStr}`;
});

const logDir = path.resolve(config.logging.dir);

const fileTransports = config.isTest
  ? []
  : [
      new DailyRotateFile({
        filename: path.join(logDir, 'error-%DATE%.log'),
        datePattern: 'YYYY-MM-DD',
        level: 'error',
        maxSize: '20m',
        maxFiles: '14d',
        zippedArchive: true,
      }),
      new DailyRotateFile({
        filename: path.join(logDir, 'combined-%DATE%.log'),
        datePattern: 'YYYY-MM-DD',
        maxSize: '20m',
        maxFiles: '14d',
        zippedArchive: true,
      }),
    ];

export const logger = winston.createLogger({
  level: config.logging.level,
  format: combine(
    errors({ stack: true }),
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
    json()
  ),
  defaultMeta: {
    service: 'corebank-api',
    env: config.env,
  },
  transports: [
    ...fileTransports,
    ...(config.isTest
      ? [] // suppress logs in tests
      : [
          new winston.transports.Console({
            format: combine(
              colorize(),
              timestamp({ format: 'HH:mm:ss' }),
              consoleFormat
            ),
          }),
        ]),
  ],
});

// ─── Audit Logger (separate stream for compliance) ────────────────
export const auditLogger = winston.createLogger({
  level: 'info',
  format: combine(timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }), json()),
  defaultMeta: { service: 'corebank-audit' },
  transports: [
    ...(config.isTest
      ? []
      : [
          new DailyRotateFile({
            filename: path.join(logDir, 'audit-%DATE%.log'),
            datePattern: 'YYYY-MM-DD',
            maxSize: '50m',
            maxFiles: '90d',
            zippedArchive: true,
          }),
        ]),
  ],
});

export type LogLevel = 'error' | 'warn' | 'info' | 'http' | 'debug';
