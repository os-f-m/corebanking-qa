import { Router, Request, Response } from 'express';
import { db } from '../../database/connection';
import { config } from '../../config';

const router = Router();

// ─── GUARD: These endpoints are ONLY available in test/dev mode ───────────
router.use((req, res, next) => {
  if (!config.testing.enableTestEndpoints) {
    return res.status(404).json({ success: false, error: 'Not found' });
  }
  if (config.isProduction) {
    return res.status(403).json({ success: false, error: 'Test endpoints disabled in production', code: 'FORBIDDEN' });
  }
  next();
});

/**
 * POST /api/v1/test/reset
 * Resets database to clean state with seed data.
 * Used by test automation to ensure deterministic state.
 */
router.post('/reset', async (req: Request, res: Response) => {
  try {
    await db.migrate.rollback(undefined, true);
    await db.migrate.latest();
    await db.seed.run();

    res.status(200).json({
      success: true,
      message: 'Database reset and reseeded successfully',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Reset failed',
      details: (error as Error).message,
    });
  }
});

/**
 * POST /api/v1/test/seed
 * Runs seed scripts without migration rollback.
 */
router.post('/seed', async (req: Request, res: Response) => {
  try {
    await db.seed.run();
    res.status(200).json({ success: true, message: 'Database seeded' });
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message });
  }
});

/**
 * GET /api/v1/test/fixtures
 * Returns deterministic test fixture IDs and credentials.
 * Test suites use these to build test cases without hardcoding.
 */
router.get('/fixtures', async (req: Request, res: Response) => {
  const { SEED_IDS } = await import('../../database/seeds/001_test_data');

  res.status(200).json({
    success: true,
    data: {
      credentials: {
        admin: { email: 'admin@corebank.test', password: 'Admin@1234', role: 'admin' },
        teller: { email: 'teller@corebank.test', password: 'Teller@1234', role: 'teller' },
        auditor: { email: 'auditor@corebank.test', password: 'Auditor@1234', role: 'auditor' },
        customer: { email: 'alice@corebank.test', password: 'Alice@1234', role: 'customer' },
        inactiveCustomer: { email: 'carol@corebank.test', password: 'Carol@1234', role: 'customer', status: 'inactive' },
      },
      ids: SEED_IDS,
    },
  });
});

/**
 * POST /api/v1/test/users
 * Creates a one-off test user. Returns user + token for test isolation.
 */
router.post('/users', async (req: Request, res: Response) => {
  try {
    const bcrypt = await import('bcryptjs');
    const { v4: uuidv4 } = await import('uuid');
    const jwt = await import('jsonwebtoken');

    const email = `test-${uuidv4().slice(0, 8)}@test.local`;
    const password = 'TestPass@1234';

    const [user] = await db('users').insert({
      id: uuidv4(),
      email,
      password_hash: await bcrypt.default.hash(password, 10),
      first_name: 'Test',
      last_name: 'User',
      role: req.body.role || 'customer',
      status: 'active',
    }).returning('*');

    const token = jwt.default.sign(
      { sub: user.id, email: user.email, role: user.role, jti: uuidv4(), type: 'access' },
      config.jwt.secret,
      { expiresIn: '1h' }
    );

    res.status(201).json({ success: true, data: { user: { id: user.id, email, role: user.role }, token, password } });
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message });
  }
});

export default router;
