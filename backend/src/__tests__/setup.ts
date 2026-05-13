import { db } from '../database/connection';
import { redisClient } from '../database/redis';

// ─── Global test setup ────────────────────────────────────────────────────
beforeAll(async () => {
  // Run migrations on test DB
  await db.migrate.latest();
  await db.seed.run();
});

afterAll(async () => {
  await db.destroy();
  redisClient.disconnect();
});

// Reset DB before each test file for isolation
beforeEach(async () => {
  // Individual tests can call db.seed.run() if they need fresh state
});

// Suppress console output during tests
global.console.log = jest.fn();
global.console.info = jest.fn();
global.console.warn = jest.fn();
// Keep error for debugging
// global.console.error = jest.fn();
