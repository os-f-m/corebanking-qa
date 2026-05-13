import { createApp } from './app';
import { config } from './config';
import { logger } from './utils/logger';
import { db } from './database/connection';
import { redisClient } from './database/redis';

async function bootstrap() {
  try {
    // ─── Test database connection ──────────────────────────────
    await db.raw('SELECT 1');
    logger.info('✅ PostgreSQL connected');

    // ─── Run migrations ────────────────────────────────────────
    await db.migrate.latest();
    logger.info('✅ Database migrations applied');

    // ─── Seed test data in development/test ───────────────────
    if (config.testing.seedTestData) {
      await db.seed.run();
      logger.info('✅ Test data seeded');
    }

    // ─── Test Redis connection ─────────────────────────────────
    await redisClient.ping();
    logger.info('✅ Redis connected');

    // ─── Start HTTP server ─────────────────────────────────────
    const app = createApp();
    const server = app.listen(config.port, () => {
      logger.info(`🏦 CoreBanking API running on port ${config.port}`, {
        env: config.env,
        apiPrefix: config.apiPrefix,
        swaggerUrl: `http://localhost:${config.port}/api-docs`,
        healthUrl: `http://localhost:${config.port}/api/v1/health`,
      });
    });

    // ─── Graceful Shutdown ─────────────────────────────────────
    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}. Shutting down gracefully...`);

      server.close(async () => {
        try {
          await db.destroy();
          redisClient.disconnect();
          logger.info('Graceful shutdown complete');
          process.exit(0);
        } catch (err) {
          logger.error('Error during shutdown', { error: err });
          process.exit(1);
        }
      });

      // Force exit after 30s
      setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 30_000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception', { error: error.message, stack: error.stack });
      process.exit(1);
    });

    process.on('unhandledRejection', (reason) => {
      logger.error('Unhandled Rejection', { reason });
      process.exit(1);
    });

  } catch (error) {
    logger.error('Failed to start server', { error });
    process.exit(1);
  }
}

bootstrap();
