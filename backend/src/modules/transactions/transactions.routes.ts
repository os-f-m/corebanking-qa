import { Router, Response, NextFunction } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { v4 as uuidv4 } from 'uuid';

import { db, TABLES } from '../../database/connection';
import { authenticate, authorize, AuthRequest } from '../../middleware/authenticate';
import { AppError } from '../../middleware/errorHandler';
import { createAuditLog } from '../audit/audit.service';
import { sendNotification } from '../notifications/notifications.service';

const router = Router();
router.use(authenticate);

// ─── Reference Number Generator ──────────────────────────────────────────
function generateRefNumber(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0');
  return `TXN-${date}-${rand}`;
}

// ─── Validation ───────────────────────────────────────────────────────────

const depositValidation = [
  body('accountId').isUUID().withMessage('Valid account ID required'),
  body('amount').isFloat({ min: 0.01, max: 1_000_000 }).withMessage('Amount must be between 0.01 and 1,000,000'),
  body('description').optional().isLength({ max: 255 }),
  body('channel').optional().isIn(['branch', 'atm', 'online', 'mobile', 'api']),
];

const withdrawalValidation = [
  body('accountId').isUUID(),
  body('amount').isFloat({ min: 0.01, max: 100_000 }),
  body('description').optional().isLength({ max: 255 }),
];

const transferValidation = [
  body('fromAccountId').isUUID(),
  body('toAccountId').isUUID(),
  body('amount').isFloat({ min: 0.01, max: 100_000 }),
  body('description').optional().isLength({ max: 255 }),
];

// ─── POST /transactions/deposit ───────────────────────────────────────────

router.post('/deposit', authorize('admin', 'teller'), depositValidation, async (req: AuthRequest, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: 'Validation failed', details: errors.array() });
  }

  const trx = await db.transaction();
  try {
    const { accountId, amount, description, channel = 'api' } = req.body;

    // Lock the account row for update
    const account = await trx(TABLES.ACCOUNTS)
      .where({ id: accountId })
      .forUpdate()
      .first();

    if (!account) {
      await trx.rollback();
      return res.status(404).json({ success: false, error: 'Account not found', code: 'ACCOUNT_NOT_FOUND' });
    }

    if (account.status !== 'active') {
      await trx.rollback();
      return res.status(400).json({
        success: false,
        error: `Cannot deposit to account with status: ${account.status}`,
        code: 'ACCOUNT_NOT_ACTIVE',
      });
    }

    const newBalance = parseFloat(account.balance) + parseFloat(amount);
    const newAvailable = parseFloat(account.available_balance) + parseFloat(amount);

    // Update account balance
    await trx(TABLES.ACCOUNTS).where({ id: accountId }).update({
      balance: newBalance.toFixed(4),
      available_balance: newAvailable.toFixed(4),
      updated_at: new Date(),
    });

    // Create transaction record
    const transaction = {
      id: uuidv4(),
      reference_number: generateRefNumber(),
      account_id: accountId,
      type: 'deposit',
      status: 'completed',
      amount: parseFloat(amount).toFixed(4),
      balance_before: parseFloat(account.balance).toFixed(4),
      balance_after: newBalance.toFixed(4),
      currency: account.currency,
      description: description || 'Cash deposit',
      channel,
      initiated_by: req.user!.sub,
      ip_address: req.ip,
      completed_at: new Date(),
    };

    const [created] = await trx(TABLES.TRANSACTIONS).insert(transaction).returning('*');
    await trx.commit();

    // Async post-actions (don't block response)
    createAuditLog({
      userId: req.user!.sub,
      action: 'DEPOSIT',
      resourceType: 'transaction',
      resourceId: created.id,
      newValues: { amount, accountId, balance: newBalance },
      severity: 'low',
      description: `Deposit of ${amount} to account ${account.account_number}`,
    }).catch(() => {});

    // Notify customer
    const customer = await db(TABLES.CUSTOMERS).where({ id: account.customer_id }).first();
    if (customer) {
      sendNotification({
        userId: customer.user_id,
        channel: 'in_app',
        type: 'transaction_alert',
        title: 'Deposit Successful',
        message: `A deposit of $${parseFloat(amount).toFixed(2)} has been credited to your account ending ${account.account_number.slice(-4)}.`,
      }).catch(() => {});
    }

    res.status(201).json({
      success: true,
      data: {
        transactionId: created.id,
        referenceNumber: created.reference_number,
        type: 'deposit',
        amount: parseFloat(created.amount),
        balanceBefore: parseFloat(created.balance_before),
        balanceAfter: parseFloat(created.balance_after),
        currency: created.currency,
        status: created.status,
        timestamp: created.created_at,
      },
    });
  } catch (error) {
    await trx.rollback();
    next(error);
  }
});

// ─── POST /transactions/withdraw ──────────────────────────────────────────

router.post('/withdraw', authorize('admin', 'teller', 'customer'), withdrawalValidation, async (req: AuthRequest, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: 'Validation failed', details: errors.array() });
  }

  const trx = await db.transaction();
  try {
    const { accountId, amount, description } = req.body;
    const withdrawAmount = parseFloat(amount);

    const account = await trx(TABLES.ACCOUNTS).where({ id: accountId }).forUpdate().first();

    if (!account) {
      await trx.rollback();
      return res.status(404).json({ success: false, error: 'Account not found', code: 'ACCOUNT_NOT_FOUND' });
    }

    // Authorization: customers can only withdraw from their own account
    if (req.user!.role === 'customer') {
      const customer = await db(TABLES.CUSTOMERS).where({ user_id: req.user!.sub, id: account.customer_id }).first();
      if (!customer) {
        await trx.rollback();
        return res.status(403).json({ success: false, error: 'Forbidden: Not your account', code: 'FORBIDDEN' });
      }
    }

    if (account.status !== 'active') {
      await trx.rollback();
      return res.status(400).json({ success: false, error: `Account status is ${account.status}`, code: 'ACCOUNT_NOT_ACTIVE' });
    }

    const availableBalance = parseFloat(account.available_balance);
    const minimumBalance = parseFloat(account.minimum_balance);

    if (availableBalance - withdrawAmount < minimumBalance) {
      await trx.rollback();
      return res.status(400).json({
        success: false,
        error: `Insufficient funds. Available: $${(availableBalance - minimumBalance).toFixed(2)}`,
        code: 'INSUFFICIENT_FUNDS',
        availableForWithdrawal: (availableBalance - minimumBalance).toFixed(2),
      });
    }

    const dailyLimit = parseFloat(account.daily_withdrawal_limit);
    if (withdrawAmount > dailyLimit) {
      await trx.rollback();
      return res.status(400).json({
        success: false,
        error: `Amount exceeds daily withdrawal limit of $${dailyLimit.toFixed(2)}`,
        code: 'DAILY_LIMIT_EXCEEDED',
      });
    }

    const newBalance = parseFloat(account.balance) - withdrawAmount;
    const newAvailable = availableBalance - withdrawAmount;

    await trx(TABLES.ACCOUNTS).where({ id: accountId }).update({
      balance: newBalance.toFixed(4),
      available_balance: newAvailable.toFixed(4),
      updated_at: new Date(),
    });

    const [created] = await trx(TABLES.TRANSACTIONS).insert({
      id: uuidv4(),
      reference_number: generateRefNumber(),
      account_id: accountId,
      type: 'withdrawal',
      status: 'completed',
      amount: withdrawAmount.toFixed(4),
      balance_before: parseFloat(account.balance).toFixed(4),
      balance_after: newBalance.toFixed(4),
      currency: account.currency,
      description: description || 'Cash withdrawal',
      channel: 'api',
      initiated_by: req.user!.sub,
      ip_address: req.ip,
      completed_at: new Date(),
    }).returning('*');

    await trx.commit();

    res.status(201).json({
      success: true,
      data: {
        transactionId: created.id,
        referenceNumber: created.reference_number,
        type: 'withdrawal',
        amount: parseFloat(created.amount),
        balanceBefore: parseFloat(created.balance_before),
        balanceAfter: parseFloat(created.balance_after),
        currency: created.currency,
        status: created.status,
        timestamp: created.created_at,
      },
    });
  } catch (error) {
    await trx.rollback();
    next(error);
  }
});

// ─── POST /transactions/transfer ──────────────────────────────────────────

router.post('/transfer', authorize('admin', 'teller', 'customer'), transferValidation, async (req: AuthRequest, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: 'Validation failed', details: errors.array() });
  }

  const trx = await db.transaction();
  try {
    const { fromAccountId, toAccountId, amount, description } = req.body;
    const transferAmount = parseFloat(amount);

    if (fromAccountId === toAccountId) {
      return res.status(400).json({ success: false, error: 'Cannot transfer to same account', code: 'SAME_ACCOUNT' });
    }

    // Lock both accounts (consistent ordering to prevent deadlock)
    const [idA, idB] = [fromAccountId, toAccountId].sort();
    const accounts = await trx(TABLES.ACCOUNTS)
      .whereIn('id', [idA, idB])
      .forUpdate()
      .orderBy('id');

    const fromAccount = accounts.find((a: { id: string }) => a.id === fromAccountId);
    const toAccount = accounts.find((a: { id: string }) => a.id === toAccountId);

    if (!fromAccount || !toAccount) {
      await trx.rollback();
      return res.status(404).json({ success: false, error: 'One or both accounts not found', code: 'ACCOUNT_NOT_FOUND' });
    }

    if (fromAccount.status !== 'active' || toAccount.status !== 'active') {
      await trx.rollback();
      return res.status(400).json({ success: false, error: 'Both accounts must be active', code: 'ACCOUNT_NOT_ACTIVE' });
    }

    const available = parseFloat(fromAccount.available_balance) - parseFloat(fromAccount.minimum_balance);
    if (transferAmount > available) {
      await trx.rollback();
      return res.status(400).json({
        success: false,
        error: `Insufficient funds. Available: $${available.toFixed(2)}`,
        code: 'INSUFFICIENT_FUNDS',
      });
    }

    const fromNewBalance = parseFloat(fromAccount.balance) - transferAmount;
    const toNewBalance = parseFloat(toAccount.balance) + transferAmount;

    // Update both accounts atomically
    await trx(TABLES.ACCOUNTS).where({ id: fromAccountId }).update({
      balance: fromNewBalance.toFixed(4),
      available_balance: (parseFloat(fromAccount.available_balance) - transferAmount).toFixed(4),
      updated_at: new Date(),
    });

    await trx(TABLES.ACCOUNTS).where({ id: toAccountId }).update({
      balance: toNewBalance.toFixed(4),
      available_balance: (parseFloat(toAccount.available_balance) + transferAmount).toFixed(4),
      updated_at: new Date(),
    });

    const refNumber = generateRefNumber();
    const now = new Date();

    // Debit transaction
    const [debitTxn] = await trx(TABLES.TRANSACTIONS).insert({
      id: uuidv4(),
      reference_number: refNumber,
      account_id: fromAccountId,
      related_account_id: toAccountId,
      type: 'transfer_out',
      status: 'completed',
      amount: transferAmount.toFixed(4),
      balance_before: parseFloat(fromAccount.balance).toFixed(4),
      balance_after: fromNewBalance.toFixed(4),
      currency: fromAccount.currency,
      description: description || 'Internal transfer',
      channel: 'api',
      initiated_by: req.user!.sub,
      ip_address: req.ip,
      completed_at: now,
    }).returning('*');

    // Credit transaction
    await trx(TABLES.TRANSACTIONS).insert({
      id: uuidv4(),
      reference_number: refNumber,
      account_id: toAccountId,
      related_account_id: fromAccountId,
      type: 'transfer_in',
      status: 'completed',
      amount: transferAmount.toFixed(4),
      balance_before: parseFloat(toAccount.balance).toFixed(4),
      balance_after: toNewBalance.toFixed(4),
      currency: toAccount.currency,
      description: description || 'Internal transfer',
      channel: 'api',
      initiated_by: req.user!.sub,
      completed_at: now,
    });

    await trx.commit();

    res.status(201).json({
      success: true,
      data: {
        referenceNumber: refNumber,
        fromAccount: {
          accountId: fromAccountId,
          accountNumber: fromAccount.account_number,
          debitAmount: transferAmount,
          newBalance: fromNewBalance,
        },
        toAccount: {
          accountId: toAccountId,
          accountNumber: toAccount.account_number,
          creditAmount: transferAmount,
          newBalance: toNewBalance,
        },
        status: 'completed',
        timestamp: now,
      },
    });
  } catch (error) {
    await trx.rollback();
    next(error);
  }
});

// ─── GET /transactions/:accountId/history ─────────────────────────────────

router.get('/:accountId/history', [
  param('accountId').isUUID(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('type').optional().isIn(['deposit', 'withdrawal', 'transfer_in', 'transfer_out', 'fee', 'interest']),
  query('startDate').optional().isISO8601(),
  query('endDate').optional().isISO8601(),
], async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { accountId } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = (page - 1) * limit;

    const account = await db(TABLES.ACCOUNTS).where({ id: accountId }).first();
    if (!account) {
      return res.status(404).json({ success: false, error: 'Account not found', code: 'ACCOUNT_NOT_FOUND' });
    }

    let qry = db(TABLES.TRANSACTIONS).where({ account_id: accountId });

    if (req.query.type) qry = qry.where({ type: req.query.type });
    if (req.query.startDate) qry = qry.where('created_at', '>=', req.query.startDate as string);
    if (req.query.endDate) qry = qry.where('created_at', '<=', req.query.endDate as string);

    const [{ count }] = await qry.clone().count('id as count');
    const transactions = await qry.orderBy('created_at', 'desc').limit(limit).offset(offset);

    res.setHeader('X-Total-Count', count);
    res.setHeader('X-Page', page);
    res.setHeader('X-Per-Page', limit);

    res.status(200).json({
      success: true,
      data: transactions.map((t: Record<string, unknown>) => ({
        id: t.id,
        referenceNumber: t.reference_number,
        type: t.type,
        status: t.status,
        amount: parseFloat(t.amount as string),
        balanceBefore: parseFloat(t.balance_before as string),
        balanceAfter: parseFloat(t.balance_after as string),
        currency: t.currency,
        description: t.description,
        channel: t.channel,
        completedAt: t.completed_at,
        createdAt: t.created_at,
      })),
      pagination: {
        page,
        limit,
        total: parseInt(count as string),
        totalPages: Math.ceil(parseInt(count as string) / limit),
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
