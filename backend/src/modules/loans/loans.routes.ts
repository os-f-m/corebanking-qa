import { Router, Response, NextFunction } from 'express';
import { body, param, validationResult } from 'express-validator';
import { v4 as uuidv4 } from 'uuid';
import { db, TABLES } from '../../database/connection';
import { authenticate, authorize, AuthRequest } from '../../middleware/authenticate';
import { createAuditLog } from '../audit/audit.service';

const router = Router();
router.use(authenticate);

// ─── EMI Calculator ───────────────────────────────────────────────────────
function calculateEMI(principal: number, annualRate: number, tenureMonths: number): number {
  if (annualRate === 0) return principal / tenureMonths;
  const monthlyRate = annualRate / 12;
  const emi = (principal * monthlyRate * Math.pow(1 + monthlyRate, tenureMonths)) /
               (Math.pow(1 + monthlyRate, tenureMonths) - 1);
  return parseFloat(emi.toFixed(2));
}

function generateLoanNumber(): string {
  const year = new Date().getFullYear();
  const seq = Math.floor(Math.random() * 999999).toString().padStart(6, '0');
  return `LOAN-${year}-${seq}`;
}

function generateRepaymentSchedule(
  loanId: string,
  principal: number,
  annualRate: number,
  tenureMonths: number,
  firstEmiDate: Date
): Record<string, unknown>[] {
  const { v4: uuid } = { v4: uuidv4 };
  const monthlyRate = annualRate / 12;
  const emi = calculateEMI(principal, annualRate, tenureMonths);
  let balance = principal;
  const schedule = [];

  for (let i = 1; i <= tenureMonths; i++) {
    const interest = parseFloat((balance * monthlyRate).toFixed(4));
    const principalComp = parseFloat((emi - interest).toFixed(4));
    balance = parseFloat((balance - principalComp).toFixed(4));
    if (i === tenureMonths) balance = 0; // Correct rounding

    const dueDate = new Date(firstEmiDate);
    dueDate.setMonth(dueDate.getMonth() + (i - 1));

    schedule.push({
      id: uuidv4(),
      loan_id: loanId,
      installment_number: i,
      emi_amount: emi,
      principal_component: principalComp,
      interest_component: interest,
      status: 'pending',
      due_date: dueDate.toISOString().slice(0, 10),
    });
  }
  return schedule;
}

// ─── GET /loans/calculate-emi ─────────────────────────────────────────────
router.get('/calculate-emi', async (req: AuthRequest, res: Response) => {
  const { principal, annualRate, tenureMonths } = req.query;
  const p = parseFloat(principal as string);
  const r = parseFloat(annualRate as string);
  const t = parseInt(tenureMonths as string);

  if (!p || !r || !t || p <= 0 || r <= 0 || t <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid parameters', code: 'INVALID_PARAMS' });
  }

  const emi = calculateEMI(p, r / 100, t);
  const totalPayable = emi * t;

  res.status(200).json({
    success: true,
    data: {
      principal: p,
      annualRate: r,
      tenureMonths: t,
      monthlyEMI: emi,
      totalPayable: parseFloat(totalPayable.toFixed(2)),
      totalInterest: parseFloat((totalPayable - p).toFixed(2)),
    },
  });
});

// ─── POST /loans/apply ────────────────────────────────────────────────────
router.post('/apply', [
  body('customerId').isUUID(),
  body('loanType').isIn(['personal', 'home', 'auto', 'business', 'education']),
  body('requestedAmount').isFloat({ min: 1000, max: 5_000_000 }),
  body('tenureMonths').isInt({ min: 3, max: 360 }),
  body('purpose').optional().isLength({ max: 500 }),
], async (req: AuthRequest, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: 'Validation failed', details: errors.array() });
  }

  try {
    const { customerId, loanType, requestedAmount, tenureMonths, purpose } = req.body;

    const customer = await db(TABLES.CUSTOMERS).where({ id: customerId }).first();
    if (!customer) return res.status(404).json({ success: false, error: 'Customer not found', code: 'CUSTOMER_NOT_FOUND' });

    if (customer.kyc_status !== 'approved') {
      return res.status(400).json({ success: false, error: 'KYC approval required', code: 'KYC_NOT_APPROVED' });
    }

    // Default interest rates by loan type
    const interestRates: Record<string, number> = {
      personal: 0.085, home: 0.065, auto: 0.075, business: 0.090, education: 0.060,
    };

    const loanId = uuidv4();
    const [loan] = await db(TABLES.LOANS).insert({
      id: loanId,
      loan_number: generateLoanNumber(),
      customer_id: customerId,
      loan_type: loanType,
      status: 'submitted',
      requested_amount: parseFloat(requestedAmount).toFixed(4),
      interest_rate: interestRates[loanType],
      tenure_months: tenureMonths,
      emi_amount: calculateEMI(parseFloat(requestedAmount), interestRates[loanType], tenureMonths),
      purpose: purpose || null,
    }).returning('*');

    await createAuditLog({
      userId: req.user!.sub,
      action: 'LOAN_APPLIED',
      resourceType: 'loan',
      resourceId: loanId,
      newValues: { loanType, requestedAmount, tenureMonths },
      severity: 'medium',
    });

    res.status(201).json({ success: true, data: formatLoan(loan) });
  } catch (error) {
    next(error);
  }
});

// ─── GET /loans ───────────────────────────────────────────────────────────
router.get('/', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    let qry = db(TABLES.LOANS)
      .select('loans.*',
        db.raw("CONCAT(users.first_name, ' ', users.last_name) as customer_name"),
        'customers.customer_number'
      )
      .join('customers', 'loans.customer_id', 'customers.id')
      .join('users', 'customers.user_id', 'users.id');

    if (req.user!.role === 'customer') {
      qry = qry.where('customers.user_id', req.user!.sub);
    }

    const loans = await qry.orderBy('loans.created_at', 'desc');
    res.status(200).json({ success: true, data: loans.map(formatLoan) });
  } catch (error) {
    next(error);
  }
});

// ─── GET /loans/:id ───────────────────────────────────────────────────────
router.get('/:id', [param('id').isUUID()], async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const loan = await db(TABLES.LOANS).where({ id: req.params.id }).first();
    if (!loan) return res.status(404).json({ success: false, error: 'Loan not found', code: 'LOAN_NOT_FOUND' });

    const repayments = await db(TABLES.LOAN_REPAYMENTS)
      .where({ loan_id: req.params.id })
      .orderBy('installment_number');

    res.status(200).json({ success: true, data: { ...formatLoan(loan), repaymentSchedule: repayments } });
  } catch (error) {
    next(error);
  }
});

// ─── PATCH /loans/:id/approve ─────────────────────────────────────────────
router.patch('/:id/approve', authorize('admin'), [
  param('id').isUUID(),
  body('approvedAmount').isFloat({ min: 1000 }),
  body('accountId').isUUID(),
  body('notes').optional().isString(),
], async (req: AuthRequest, res: Response, next: NextFunction) => {
  const trx = await db.transaction();
  try {
    const loan = await trx(TABLES.LOANS).where({ id: req.params.id, status: 'submitted' }).forUpdate().first();
    if (!loan) {
      await trx.rollback();
      return res.status(404).json({ success: false, error: 'Loan not found or not in submitted status', code: 'LOAN_NOT_FOUND' });
    }

    const { approvedAmount, accountId, notes } = req.body;
    const interestRate = parseFloat(loan.interest_rate);
    const tenureMonths = loan.tenure_months;
    const emi = calculateEMI(parseFloat(approvedAmount), interestRate, tenureMonths);

    const firstEmiDate = new Date();
    firstEmiDate.setMonth(firstEmiDate.getMonth() + 1);

    const maturityDate = new Date(firstEmiDate);
    maturityDate.setMonth(maturityDate.getMonth() + tenureMonths - 1);

    await trx(TABLES.LOANS).where({ id: req.params.id }).update({
      status: 'approved',
      approved_amount: parseFloat(approvedAmount).toFixed(4),
      disbursed_amount: parseFloat(approvedAmount).toFixed(4),
      outstanding_balance: parseFloat(approvedAmount).toFixed(4),
      emi_amount: emi,
      account_id: accountId,
      reviewed_by: req.user!.sub,
      reviewed_at: new Date(),
      review_notes: notes || null,
      disbursed_at: new Date(),
      first_emi_date: firstEmiDate.toISOString().slice(0, 10),
      maturity_date: maturityDate.toISOString().slice(0, 10),
      updated_at: new Date(),
    });

    // Credit the loan amount to the account
    const account = await trx(TABLES.ACCOUNTS).where({ id: accountId }).forUpdate().first();
    if (account) {
      const newBalance = parseFloat(account.balance) + parseFloat(approvedAmount);
      await trx(TABLES.ACCOUNTS).where({ id: accountId }).update({
        balance: newBalance.toFixed(4),
        available_balance: (parseFloat(account.available_balance) + parseFloat(approvedAmount)).toFixed(4),
      });

      await trx(TABLES.TRANSACTIONS).insert({
        id: uuidv4(),
        reference_number: `LOAN-DISB-${Date.now()}`,
        account_id: accountId,
        type: 'deposit',
        status: 'completed',
        amount: parseFloat(approvedAmount).toFixed(4),
        balance_before: parseFloat(account.balance).toFixed(4),
        balance_after: newBalance.toFixed(4),
        currency: account.currency,
        description: `Loan disbursement: ${loan.loan_number}`,
        channel: 'system',
        initiated_by: req.user!.sub,
        completed_at: new Date(),
      });
    }

    // Generate repayment schedule
    const schedule = generateRepaymentSchedule(req.params.id, parseFloat(approvedAmount), interestRate, tenureMonths, firstEmiDate);
    await trx(TABLES.LOAN_REPAYMENTS).insert(schedule);

    await trx(TABLES.LOANS).where({ id: req.params.id }).update({ status: 'active' });

    await trx.commit();

    res.status(200).json({ success: true, message: 'Loan approved and disbursed', emi, firstEmiDate });
  } catch (error) {
    await trx.rollback();
    next(error);
  }
});

function formatLoan(l: Record<string, unknown>) {
  return {
    id: l.id,
    loanNumber: l.loan_number,
    customerId: l.customer_id,
    customerName: l.customer_name,
    loanType: l.loan_type,
    status: l.status,
    requestedAmount: parseFloat(l.requested_amount as string),
    approvedAmount: l.approved_amount ? parseFloat(l.approved_amount as string) : null,
    outstandingBalance: l.outstanding_balance ? parseFloat(l.outstanding_balance as string) : null,
    interestRate: parseFloat(l.interest_rate as string),
    tenureMonths: l.tenure_months,
    emiAmount: l.emi_amount ? parseFloat(l.emi_amount as string) : null,
    purpose: l.purpose,
    reviewNotes: l.review_notes,
    disbursedAt: l.disbursed_at,
    firstEmiDate: l.first_emi_date,
    maturityDate: l.maturity_date,
    createdAt: l.created_at,
  };
}

export default router;
