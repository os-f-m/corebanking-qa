import { Router, Response, NextFunction } from 'express';
import { body, param, validationResult } from 'express-validator';
import { v4 as uuidv4 } from 'uuid';
import { db, TABLES } from '../../database/connection';
import { authenticate, authorize, AuthRequest } from '../../middleware/authenticate';
import { createAuditLog } from '../audit/audit.service';

const router = Router();
router.use(authenticate);

function generateAccountNumber(): string {
  const num = Math.floor(Math.random() * 9_000_000_000) + 1_000_000_000;
  return `ACC-${num}`;
}

// ─── POST /accounts ──────────────────────────────────────────────────────
router.post('/', authorize('admin', 'teller'), [
  body('customerId').isUUID(),
  body('accountType').isIn(['savings', 'current', 'checking']),
  body('initialDeposit').optional().isFloat({ min: 0 }),
  body('currency').optional().isLength({ min: 3, max: 3 }),
], async (req: AuthRequest, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: 'Validation failed', details: errors.array() });
  }

  try {
    const { customerId, accountType, initialDeposit = 0, currency = 'USD' } = req.body;

    const customer = await db(TABLES.CUSTOMERS).where({ id: customerId }).first();
    if (!customer) return res.status(404).json({ success: false, error: 'Customer not found', code: 'CUSTOMER_NOT_FOUND' });

    if (customer.kyc_status !== 'approved') {
      return res.status(400).json({
        success: false,
        error: 'Customer KYC must be approved before opening an account',
        code: 'KYC_NOT_APPROVED',
        kycStatus: customer.kyc_status,
      });
    }

    const interestRates: Record<string, number> = { savings: 0.035, current: 0, checking: 0 };
    const minBalances: Record<string, number> = { savings: 500, current: 0, checking: 0 };

    const accountId = uuidv4();
    const [account] = await db(TABLES.ACCOUNTS).insert({
      id: accountId,
      account_number: generateAccountNumber(),
      customer_id: customerId,
      account_type: accountType,
      status: 'active',
      balance: parseFloat(initialDeposit).toFixed(4),
      available_balance: parseFloat(initialDeposit).toFixed(4),
      minimum_balance: minBalances[accountType] || 0,
      interest_rate: interestRates[accountType] || 0,
      currency,
      opened_by: req.user!.sub,
    }).returning('*');

    // Record opening deposit if any
    if (parseFloat(initialDeposit) > 0) {
      await db(TABLES.TRANSACTIONS).insert({
        id: uuidv4(),
        reference_number: `TXN-${Date.now()}-OPEN`,
        account_id: accountId,
        type: 'deposit',
        status: 'completed',
        amount: parseFloat(initialDeposit).toFixed(4),
        balance_before: '0.0000',
        balance_after: parseFloat(initialDeposit).toFixed(4),
        currency,
        description: 'Account opening deposit',
        channel: 'branch',
        initiated_by: req.user!.sub,
        completed_at: new Date(),
      });
    }

    await createAuditLog({
      userId: req.user!.sub,
      action: 'ACCOUNT_OPENED',
      resourceType: 'account',
      resourceId: accountId,
      newValues: { accountType, customerId, initialDeposit },
      severity: 'medium',
      description: `${accountType} account opened for customer ${customerId}`,
    });

    res.status(201).json({
      success: true,
      data: formatAccount(account),
    });
  } catch (error) {
    next(error);
  }
});

// ─── GET /accounts ────────────────────────────────────────────────────────
router.get('/', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    let qry = db(TABLES.ACCOUNTS)
      .select('accounts.*',
        db.raw("CONCAT(users.first_name, ' ', users.last_name) as customer_name"),
        'customers.customer_number'
      )
      .join('customers', 'accounts.customer_id', 'customers.id')
      .join('users', 'customers.user_id', 'users.id');

    if (req.user!.role === 'customer') {
      qry = qry.where('customers.user_id', req.user!.sub);
    }

    const accounts = await qry.orderBy('accounts.created_at', 'desc');
    res.status(200).json({ success: true, data: accounts.map(formatAccount) });
  } catch (error) {
    next(error);
  }
});

// ─── GET /accounts/:id ────────────────────────────────────────────────────
router.get('/:id', [param('id').isUUID()], async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const account = await db(TABLES.ACCOUNTS)
      .select('accounts.*',
        db.raw("CONCAT(users.first_name, ' ', users.last_name) as customer_name"),
        'customers.customer_number', 'customers.user_id'
      )
      .join('customers', 'accounts.customer_id', 'customers.id')
      .join('users', 'customers.user_id', 'users.id')
      .where('accounts.id', req.params.id)
      .first();

    if (!account) return res.status(404).json({ success: false, error: 'Account not found', code: 'ACCOUNT_NOT_FOUND' });

    if (req.user!.role === 'customer' && account.user_id !== req.user!.sub) {
      return res.status(403).json({ success: false, error: 'Forbidden', code: 'FORBIDDEN' });
    }

    res.status(200).json({ success: true, data: formatAccount(account) });
  } catch (error) {
    next(error);
  }
});

// ─── GET /accounts/:id/balance ────────────────────────────────────────────
router.get('/:id/balance', [param('id').isUUID()], async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const account = await db(TABLES.ACCOUNTS)
      .select('id', 'account_number', 'balance', 'available_balance', 'minimum_balance', 'currency', 'status')
      .where({ id: req.params.id })
      .first();

    if (!account) return res.status(404).json({ success: false, error: 'Account not found', code: 'ACCOUNT_NOT_FOUND' });

    res.status(200).json({
      success: true,
      data: {
        accountId: account.id,
        accountNumber: account.account_number,
        balance: parseFloat(account.balance),
        availableBalance: parseFloat(account.available_balance),
        minimumBalance: parseFloat(account.minimum_balance),
        currency: account.currency,
        status: account.status,
        asOf: new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
});

// ─── PATCH /accounts/:id/close ────────────────────────────────────────────
router.patch('/:id/close', authorize('admin'), [
  param('id').isUUID(),
  body('notes').optional().isString(),
], async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const account = await db(TABLES.ACCOUNTS).where({ id: req.params.id }).first();
    if (!account) return res.status(404).json({ success: false, error: 'Account not found', code: 'ACCOUNT_NOT_FOUND' });

    if (account.status === 'closed') {
      return res.status(400).json({ success: false, error: 'Account is already closed', code: 'ALREADY_CLOSED' });
    }

    if (parseFloat(account.balance) > 0) {
      return res.status(400).json({
        success: false,
        error: 'Cannot close account with non-zero balance. Please withdraw remaining funds first.',
        code: 'NON_ZERO_BALANCE',
        currentBalance: parseFloat(account.balance),
      });
    }

    await db(TABLES.ACCOUNTS).where({ id: req.params.id }).update({
      status: 'closed',
      closed_at: new Date(),
      closed_by: req.user!.sub,
      closing_notes: req.body.notes || null,
      updated_at: new Date(),
    });

    await createAuditLog({
      userId: req.user!.sub,
      action: 'ACCOUNT_CLOSED',
      resourceType: 'account',
      resourceId: req.params.id,
      severity: 'high',
      description: `Account ${account.account_number} closed`,
    });

    res.status(200).json({ success: true, message: 'Account closed successfully' });
  } catch (error) {
    next(error);
  }
});

function formatAccount(a: Record<string, unknown>) {
  return {
    id: a.id,
    accountNumber: a.account_number,
    accountType: a.account_type,
    status: a.status,
    balance: parseFloat(a.balance as string),
    availableBalance: parseFloat(a.available_balance as string),
    minimumBalance: parseFloat(a.minimum_balance as string),
    interestRate: parseFloat(a.interest_rate as string),
    currency: a.currency,
    customerId: a.customer_id,
    customerName: a.customer_name,
    customerNumber: a.customer_number,
    openedAt: a.opened_at,
    closedAt: a.closed_at,
    createdAt: a.created_at,
  };
}

export default router;
