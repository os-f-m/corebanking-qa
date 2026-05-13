import { Router, Request, Response } from 'express';
import { db } from '../../database/connection';
import { redisClient } from '../../database/redis';
import { config } from '../../config';

const router = Router();

// ─── GET /health ──────────────────────────────────────────────────────────
// Used by Docker health checks, load balancers, CI pipelines
router.get('/', async (req: Request, res: Response) => {
  const checks: Record<string, { status: string; latency?: number; error?: string }> = {};

  // Check PostgreSQL
  const dbStart = Date.now();
  try {
    await db.raw('SELECT 1');
    checks.database = { status: 'healthy', latency: Date.now() - dbStart };
  } catch (err) {
    checks.database = { status: 'unhealthy', error: (err as Error).message };
  }

  // Check Redis
  const redisStart = Date.now();
  try {
    await redisClient.ping();
    checks.redis = { status: 'healthy', latency: Date.now() - redisStart };
  } catch (err) {
    checks.redis = { status: 'degraded', error: (err as Error).message };
  }

  const allHealthy = Object.values(checks).every((c) => c.status === 'healthy');
  const anyUnhealthy = Object.values(checks).some((c) => c.status === 'unhealthy');

  const status = anyUnhealthy ? 'unhealthy' : allHealthy ? 'healthy' : 'degraded';
  const httpStatus = anyUnhealthy ? 503 : 200;

  res.status(httpStatus).json({
    status,
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    version: process.env.npm_package_version || '1.0.0',
    environment: config.env,
    checks,
  });
});

// ─── GET /health/ready ────────────────────────────────────────────────────
// Kubernetes readiness probe
router.get('/ready', async (req: Request, res: Response) => {
  try {
    await db.raw('SELECT 1');
    res.status(200).json({ ready: true });
  } catch {
    res.status(503).json({ ready: false });
  }
});

// ─── GET /health/live ─────────────────────────────────────────────────────
// Kubernetes liveness probe
router.get('/live', (req: Request, res: Response) => {
  res.status(200).json({ alive: true });
});

// ─── GET /metrics ─────────────────────────────────────────────────────────
// Minimal Prometheus-compatible metrics
router.get('/metrics', async (req: Request, res: Response) => {
  try {
    const [userCount] = await db('users').count('id as count');
    const [txnCount] = await db('transactions').count('id as count');
    const [accountCount] = await db('accounts').count('id as count');

    const metrics = [
      `# HELP corebank_users_total Total number of users`,
      `# TYPE corebank_users_total gauge`,
      `corebank_users_total ${userCount.count}`,
      `# HELP corebank_transactions_total Total number of transactions`,
      `# TYPE corebank_transactions_total gauge`,
      `corebank_transactions_total ${txnCount.count}`,
      `# HELP corebank_accounts_total Total number of accounts`,
      `# TYPE corebank_accounts_total gauge`,
      `corebank_accounts_total ${accountCount.count}`,
      `# HELP corebank_process_uptime_seconds Process uptime`,
      `# TYPE corebank_process_uptime_seconds gauge`,
      `corebank_process_uptime_seconds ${process.uptime().toFixed(2)}`,
      `# HELP corebank_heap_used_bytes Node.js heap used`,
      `# TYPE corebank_heap_used_bytes gauge`,
      `corebank_heap_used_bytes ${process.memoryUsage().heapUsed}`,
    ].join('\n');

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.status(200).send(metrics);
  } catch (error) {
    res.status(500).send('# Error collecting metrics\n');
  }
});

export default router;
