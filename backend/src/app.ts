import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'path';
import YAML from 'yamljs';
import swaggerUi from 'swagger-ui-express';

import { config } from './config';
import { logger } from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import { notFound } from './middleware/notFound';

// Route modules
import authRoutes from './modules/auth/auth.routes';
import customerRoutes from './modules/customers/customers.routes';
import accountRoutes from './modules/accounts/accounts.routes';
import transactionRoutes from './modules/transactions/transactions.routes';
import loanRoutes from './modules/loans/loans.routes';
import auditRoutes from './modules/audit/audit.routes';
import notificationRoutes from './modules/notifications/notifications.routes';
import healthRoutes from './modules/health/health.routes';
import testRoutes from './modules/health/test.routes';

export function createApp(): Application {
  const app = express();

  // ─── Security Headers ──────────────────────────────────────────
  if (config.security.helmetEnabled) {
    app.use(
      helmet({
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:'],
          },
        },
        crossOriginEmbedderPolicy: false,
      })
    );
  }

  // ─── CORS ─────────────────────────────────────────────────────
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || config.cors.origins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`CORS blocked for origin: ${origin}`));
        }
      },
      credentials: config.cors.credentials,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
      exposedHeaders: ['X-Request-ID', 'X-Total-Count', 'X-Page', 'X-Per-Page'],
    })
  );

  // ─── Request Parsing ──────────────────────────────────────────
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(compression());

  // ─── HTTP Request Logging ─────────────────────────────────────
  if (!config.isTest) {
    app.use(
      morgan('combined', {
        stream: { write: (message) => logger.http(message.trim()) },
        skip: (req) => req.url === '/api/v1/health',
      })
    );
  }

  // ─── Custom Request Logger (attaches requestId) ───────────────
  app.use(requestLogger);

  // ─── Global Rate Limiting ─────────────────────────────────────
  app.use(
    rateLimit({
      windowMs: config.rateLimit.windowMs,
      max: config.rateLimit.max,
      message: {
        success: false,
        error: 'Too many requests. Please try again later.',
        code: 'RATE_LIMIT_EXCEEDED',
      },
      standardHeaders: true,
      legacyHeaders: false,
      skip: (req) => config.isTest && req.headers['x-test-skip-rate-limit'] === 'true',
    })
  );

  // ─── Swagger API Documentation ────────────────────────────────
  try {
    const swaggerDoc = YAML.load(path.join(__dirname, '../docs/openapi.yml'));
    app.use(
      '/api-docs',
      swaggerUi.serve,
      swaggerUi.setup(swaggerDoc, {
        customCss: '.swagger-ui .topbar { background-color: #1a365d; }',
        customSiteTitle: 'CoreBanking API Docs',
        swaggerOptions: { persistAuthorization: true },
      })
    );
  } catch (e) {
    logger.warn('OpenAPI spec not found; Swagger UI disabled');
  }

  // ─── Routes ───────────────────────────────────────────────────
  const apiRouter = express.Router();

  apiRouter.use('/health', healthRoutes);
  apiRouter.use('/auth', authRoutes);
  apiRouter.use('/customers', customerRoutes);
  apiRouter.use('/accounts', accountRoutes);
  apiRouter.use('/transactions', transactionRoutes);
  apiRouter.use('/loans', loanRoutes);
  apiRouter.use('/audit', auditRoutes);
  apiRouter.use('/notifications', notificationRoutes);

  // Test-only endpoints (enabled only in dev/test)
  if (config.testing.enableTestEndpoints) {
    apiRouter.use('/test', testRoutes);
    logger.warn('⚠️  Test endpoints ENABLED — disable in production');
  }

  app.use(config.apiPrefix, apiRouter);

  // ─── 404 Handler ──────────────────────────────────────────────
  app.use(notFound);

  // ─── Global Error Handler ─────────────────────────────────────
  app.use(errorHandler);

  return app;
}
