import request from 'supertest';
import { createApp } from '../../app';
import { db } from '../../database/connection';
import { SEED_IDS } from '../../database/seeds/001_test_data';

const app = createApp();

// ─── Test helpers ─────────────────────────────────────────────────────────
async function loginAs(email: string, password: string) {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password });
  return res.body.data.accessToken as string;
}

// ─── Auth API Tests ───────────────────────────────────────────────────────
describe('POST /api/v1/auth/login', () => {
  it('returns 200 and tokens for valid admin credentials', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@corebank.test', password: 'Admin@1234' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('accessToken');
    expect(res.body.data).toHaveProperty('refreshToken');
    expect(res.body.data.user.role).toBe('admin');
    expect(res.body.data.user).not.toHaveProperty('password');
    expect(res.body.data.user).not.toHaveProperty('passwordHash');
  });

  it('returns 401 for invalid credentials', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@corebank.test', password: 'WrongPass@99' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('returns 400 for invalid email format', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'notanemail', password: 'Pass@1234' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 for missing fields', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({});

    expect(res.status).toBe(400);
  });

  it('returns 403 for inactive account', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'carol@corebank.test', password: 'Carol@1234' });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_INACTIVE');
  });

  it('has consistent response time (< 3000ms)', async () => {
    const start = Date.now();
    await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@corebank.test', password: 'Admin@1234' });
    expect(Date.now() - start).toBeLessThan(3000);
  });
});

describe('GET /api/v1/auth/me', () => {
  let token: string;

  beforeEach(async () => {
    token = await loginAs('admin@corebank.test', 'Admin@1234');
  });

  it('returns user info for valid token', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('admin@corebank.test');
    expect(res.body.data.role).toBe('admin');
    expect(res.body.data).not.toHaveProperty('passwordHash');
  });

  it('returns 401 without token', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('MISSING_TOKEN');
  });

  it('returns 401 for malformed token', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not.a.valid.jwt');
    expect(res.status).toBe(401);
  });
});

// ─── Customers API Tests ──────────────────────────────────────────────────
describe('GET /api/v1/customers', () => {
  let adminToken: string;
  let customerToken: string;

  beforeEach(async () => {
    adminToken = await loginAs('admin@corebank.test', 'Admin@1234');
    customerToken = await loginAs('alice@corebank.test', 'Alice@1234');
  });

  it('admin can list customers', async () => {
    const res = await request(app)
      .get('/api/v1/customers')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.pagination).toBeDefined();
  });

  it('customer cannot list all customers', async () => {
    const res = await request(app)
      .get('/api/v1/customers')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it('supports search query parameter', async () => {
    const res = await request(app)
      .get('/api/v1/customers?search=Alice')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.every((c: { firstName: string }) => c.firstName === 'Alice')).toBe(true);
  });

  it('supports kyc status filter', async () => {
    const res = await request(app)
      .get('/api/v1/customers?kycStatus=approved')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.every((c: { kycStatus: string }) => c.kycStatus === 'approved')).toBe(true);
  });

  it('includes X-Total-Count header', async () => {
    const res = await request(app)
      .get('/api/v1/customers')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.headers['x-total-count']).toBeDefined();
  });
});

describe('POST /api/v1/customers', () => {
  let adminToken: string;

  beforeEach(async () => {
    adminToken = await loginAs('admin@corebank.test', 'Admin@1234');
  });

  it('admin can create a customer', async () => {
    const res = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: `test-${Date.now()}@corebank.test`,
        firstName: 'Test',
        lastName: 'User',
        phone: '+1-555-123-4567',
        city: 'TestCity',
        country: 'US',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.customerNumber).toMatch(/^CUST-\d{6}$/);
    expect(res.body.data.kycStatus).toBe('pending');
  });

  it('returns 409 for duplicate email', async () => {
    const res = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'alice@corebank.test',
        firstName: 'Alice',
        lastName: 'Duplicate',
      });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('DUPLICATE_EMAIL');
  });

  it('validates required fields', async () => {
    const res = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'incomplete@test.com' }); // missing firstName, lastName

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});

// ─── Transactions API Tests ───────────────────────────────────────────────
describe('POST /api/v1/transactions/deposit', () => {
  let tellerToken: string;
  let customerToken: string;

  beforeEach(async () => {
    tellerToken = await loginAs('teller@corebank.test', 'Teller@1234');
    customerToken = await loginAs('alice@corebank.test', 'Alice@1234');
  });

  it('teller can deposit to an account', async () => {
    const accountId = SEED_IDS.accounts.savingsAlice;
    const balanceBefore = (await db('accounts').where({ id: accountId }).select('balance').first()).balance;

    const res = await request(app)
      .post('/api/v1/transactions/deposit')
      .set('Authorization', `Bearer ${tellerToken}`)
      .send({ accountId, amount: 1000, description: 'API test deposit' });

    expect(res.status).toBe(201);
    expect(res.body.data.type).toBe('deposit');
    expect(res.body.data.amount).toBe(1000);
    expect(res.body.data.referenceNumber).toMatch(/^TXN-/);
    expect(res.body.data.status).toBe('completed');

    const balanceAfter = (await db('accounts').where({ id: accountId }).select('balance').first()).balance;
    expect(parseFloat(balanceAfter)).toBe(parseFloat(balanceBefore) + 1000);
  });

  it('customer cannot make deposits', async () => {
    const res = await request(app)
      .post('/api/v1/transactions/deposit')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ accountId: SEED_IDS.accounts.savingsAlice, amount: 100 });

    expect(res.status).toBe(403);
  });

  it('rejects deposit to frozen account', async () => {
    const res = await request(app)
      .post('/api/v1/transactions/deposit')
      .set('Authorization', `Bearer ${tellerToken}`)
      .send({ accountId: SEED_IDS.accounts.savingsCarol, amount: 100 });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('ACCOUNT_NOT_ACTIVE');
  });

  it('rejects negative amount', async () => {
    const res = await request(app)
      .post('/api/v1/transactions/deposit')
      .set('Authorization', `Bearer ${tellerToken}`)
      .send({ accountId: SEED_IDS.accounts.savingsAlice, amount: -100 });

    expect(res.status).toBe(400);
  });
});

describe('POST /api/v1/transactions/withdraw', () => {
  let customerToken: string;

  beforeEach(async () => {
    customerToken = await loginAs('alice@corebank.test', 'Alice@1234');
  });

  it('customer can withdraw from own account', async () => {
    const res = await request(app)
      .post('/api/v1/transactions/withdraw')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ accountId: SEED_IDS.accounts.savingsAlice, amount: 100 });

    expect(res.status).toBe(201);
    expect(res.body.data.type).toBe('withdrawal');
    expect(res.body.data.status).toBe('completed');
  });

  it('returns 400 for insufficient funds', async () => {
    const res = await request(app)
      .post('/api/v1/transactions/withdraw')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ accountId: SEED_IDS.accounts.savingsAlice, amount: 9_999_999 });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INSUFFICIENT_FUNDS');
    expect(res.body).toHaveProperty('availableForWithdrawal');
  });

  it('customer cannot withdraw from another customers account', async () => {
    const res = await request(app)
      .post('/api/v1/transactions/withdraw')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ accountId: SEED_IDS.accounts.savingsBob, amount: 100 });

    expect(res.status).toBe(403);
  });
});

describe('POST /api/v1/transactions/transfer', () => {
  let adminToken: string;

  beforeEach(async () => {
    adminToken = await loginAs('admin@corebank.test', 'Admin@1234');
  });

  it('transfers between accounts atomically', async () => {
    const fromId = SEED_IDS.accounts.savingsAlice;
    const toId = SEED_IDS.accounts.currentAlice;
    const amount = 500;

    const [fromBefore, toBefore] = await Promise.all([
      db('accounts').where({ id: fromId }).select('balance').first(),
      db('accounts').where({ id: toId }).select('balance').first(),
    ]);

    const res = await request(app)
      .post('/api/v1/transactions/transfer')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ fromAccountId: fromId, toAccountId: toId, amount });

    expect(res.status).toBe(201);

    const [fromAfter, toAfter] = await Promise.all([
      db('accounts').where({ id: fromId }).select('balance').first(),
      db('accounts').where({ id: toId }).select('balance').first(),
    ]);

    expect(parseFloat(fromAfter.balance)).toBeCloseTo(parseFloat(fromBefore.balance) - amount, 2);
    expect(parseFloat(toAfter.balance)).toBeCloseTo(parseFloat(toBefore.balance) + amount, 2);
  });

  it('returns 400 for same account transfer', async () => {
    const res = await request(app)
      .post('/api/v1/transactions/transfer')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fromAccountId: SEED_IDS.accounts.savingsAlice,
        toAccountId: SEED_IDS.accounts.savingsAlice,
        amount: 100,
      });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('SAME_ACCOUNT');
  });
});

// ─── Health API Tests ─────────────────────────────────────────────────────
describe('GET /api/v1/health', () => {
  it('returns healthy status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('healthy');
    expect(res.body).toHaveProperty('uptime');
    expect(res.body).toHaveProperty('checks');
    expect(res.body.checks.database.status).toBe('healthy');
  });

  it('returns proper Content-Type', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['content-type']).toMatch(/json/);
  });
});

describe('GET /api/v1/health/metrics', () => {
  it('returns Prometheus-format metrics', async () => {
    const res = await request(app).get('/api/v1/health/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toContain('corebank_users_total');
    expect(res.text).toContain('corebank_transactions_total');
  });
});

// ─── 404 Not Found ────────────────────────────────────────────────────────
describe('404 Handler', () => {
  it('returns 404 for unknown routes', async () => {
    const res = await request(app).get('/api/v1/this-route-does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });

  it('includes request method and path in error', async () => {
    const res = await request(app).get('/api/v1/unknown');
    expect(res.body.error).toContain('GET');
  });
});
