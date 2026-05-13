import { Router, Response, NextFunction } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import { db, TABLES } from '../../database/connection';
import { authenticate, authorize, AuthRequest } from '../../middleware/authenticate';
import { createAuditLog } from '../audit/audit.service';
import { config } from '../../config';

const router = Router();
router.use(authenticate);

// Generate customer number
function generateCustomerNumber(): string {
  const seq = Math.floor(Math.random() * 999999).toString().padStart(6, '0');
  return `CUST-${seq}`;
}

// ─── GET /customers ──────────────────────────────────────────────────────
router.get('/', authorize('admin', 'teller', 'auditor'), [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('search').optional().isString(),
  query('kycStatus').optional().isIn(['pending', 'in_review', 'approved', 'rejected']),
], async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = (page - 1) * limit;

    let qry = db(TABLES.CUSTOMERS)
      .select(
        'customers.*',
        'users.email', 'users.first_name', 'users.last_name',
        'users.phone', 'users.status as user_status'
      )
      .join('users', 'customers.user_id', 'users.id');

    if (req.query.search) {
      const s = `%${req.query.search}%`;
      qry = qry.where((b) =>
        b.where('users.first_name', 'ilike', s)
          .orWhere('users.last_name', 'ilike', s)
          .orWhere('users.email', 'ilike', s)
          .orWhere('customers.customer_number', 'ilike', s)
      );
    }
    if (req.query.kycStatus) qry = qry.where('customers.kyc_status', req.query.kycStatus as string);

    const [{ count }] = await qry.clone().count('customers.id as count');
    const customers = await qry.orderBy('customers.created_at', 'desc').limit(limit).offset(offset);

    res.setHeader('X-Total-Count', count);
    res.status(200).json({
      success: true,
      data: customers.map(formatCustomer),
      pagination: { page, limit, total: parseInt(count as string), totalPages: Math.ceil(parseInt(count as string) / limit) },
    });
  } catch (error) {
    next(error);
  }
});

// ─── GET /customers/:id ───────────────────────────────────────────────────
router.get('/:id', [param('id').isUUID()], async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const customer = await db(TABLES.CUSTOMERS)
      .select('customers.*', 'users.email', 'users.first_name', 'users.last_name', 'users.phone', 'users.status as user_status')
      .join('users', 'customers.user_id', 'users.id')
      .where('customers.id', req.params.id)
      .first();

    if (!customer) {
      return res.status(404).json({ success: false, error: 'Customer not found', code: 'CUSTOMER_NOT_FOUND' });
    }

    // Customers can only view their own profile
    if (req.user!.role === 'customer') {
      const isOwner = customer.user_id === req.user!.sub;
      if (!isOwner) return res.status(403).json({ success: false, error: 'Forbidden', code: 'FORBIDDEN' });
    }

    const accounts = await db(TABLES.ACCOUNTS)
      .where({ customer_id: customer.id })
      .select('id', 'account_number', 'account_type', 'status', 'balance', 'currency');

    res.status(200).json({
      success: true,
      data: { ...formatCustomer(customer), accounts },
    });
  } catch (error) {
    next(error);
  }
});

// ─── POST /customers ──────────────────────────────────────────────────────
router.post('/', authorize('admin', 'teller'), [
  body('email').isEmail().normalizeEmail(),
  body('firstName').isLength({ min: 2, max: 100 }),
  body('lastName').isLength({ min: 2, max: 100 }),
  body('phone').optional().isMobilePhone('any'),
  body('dateOfBirth').optional().isISO8601(),
  body('nationalId').optional().isString(),
  body('addressLine1').optional().isLength({ max: 255 }),
  body('city').optional().isLength({ max: 100 }),
  body('state').optional().isLength({ max: 100 }),
  body('postalCode').optional().isLength({ max: 20 }),
  body('country').optional().isLength({ min: 2, max: 3 }),
], async (req: AuthRequest, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: 'Validation failed', details: errors.array() });
  }

  const trx = await db.transaction();
  try {
    const { email, firstName, lastName, phone, dateOfBirth, nationalId, addressLine1, city, state, postalCode, country } = req.body;

    // Check email uniqueness
    const existing = await trx(TABLES.USERS).where({ email }).first();
    if (existing) {
      await trx.rollback();
      return res.status(409).json({ success: false, error: 'Email already registered', code: 'DUPLICATE_EMAIL' });
    }

    const tempPassword = `Temp@${Math.random().toString(36).slice(-8)}`;
    const passwordHash = await bcrypt.hash(tempPassword, config.security.bcryptRounds);
    const userId = uuidv4();
    const customerId = uuidv4();

    await trx(TABLES.USERS).insert({
      id: userId,
      email,
      password_hash: passwordHash,
      first_name: firstName,
      last_name: lastName,
      phone: phone || null,
      role: 'customer',
      status: 'active',
    });

    await trx(TABLES.CUSTOMERS).insert({
      id: customerId,
      user_id: userId,
      customer_number: generateCustomerNumber(),
      date_of_birth: dateOfBirth || null,
      national_id: nationalId || null,
      address_line1: addressLine1 || null,
      city: city || null,
      state: state || null,
      postal_code: postalCode || null,
      country: country || 'US',
      kyc_status: 'pending',
    });

    await trx.commit();

    await createAuditLog({
      userId: req.user!.sub,
      action: 'CUSTOMER_CREATED',
      resourceType: 'customer',
      resourceId: customerId,
      newValues: { email, firstName, lastName },
      severity: 'medium',
      description: `New customer created: ${firstName} ${lastName}`,
    });

    const customer = await db(TABLES.CUSTOMERS)
      .select('customers.*', 'users.email', 'users.first_name', 'users.last_name', 'users.phone', 'users.status as user_status')
      .join('users', 'customers.user_id', 'users.id')
      .where('customers.id', customerId)
      .first();

    res.status(201).json({
      success: true,
      data: {
        ...formatCustomer(customer),
        _temporaryPassword: config.testing.enableTestEndpoints ? tempPassword : undefined,
      },
    });
  } catch (error) {
    await trx.rollback();
    next(error);
  }
});

// ─── PUT /customers/:id ───────────────────────────────────────────────────
router.put('/:id', [
  param('id').isUUID(),
  body('firstName').optional().isLength({ min: 2, max: 100 }),
  body('lastName').optional().isLength({ min: 2, max: 100 }),
  body('phone').optional().isMobilePhone('any'),
  body('addressLine1').optional().isLength({ max: 255 }),
  body('city').optional().isLength({ max: 100 }),
  body('postalCode').optional().isLength({ max: 20 }),
], async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const customer = await db(TABLES.CUSTOMERS).where({ id: req.params.id }).first();
    if (!customer) return res.status(404).json({ success: false, error: 'Customer not found', code: 'CUSTOMER_NOT_FOUND' });

    if (req.user!.role === 'customer' && customer.user_id !== req.user!.sub) {
      return res.status(403).json({ success: false, error: 'Forbidden', code: 'FORBIDDEN' });
    }

    const { firstName, lastName, phone, addressLine1, city, state, postalCode } = req.body;
    const userUpdates: Record<string, unknown> = {};
    const customerUpdates: Record<string, unknown> = {};

    if (firstName) userUpdates.first_name = firstName;
    if (lastName) userUpdates.last_name = lastName;
    if (phone) userUpdates.phone = phone;
    if (addressLine1) customerUpdates.address_line1 = addressLine1;
    if (city) customerUpdates.city = city;
    if (state) customerUpdates.state = state;
    if (postalCode) customerUpdates.postal_code = postalCode;

    if (Object.keys(userUpdates).length > 0) {
      await db(TABLES.USERS).where({ id: customer.user_id }).update({ ...userUpdates, updated_at: new Date() });
    }
    if (Object.keys(customerUpdates).length > 0) {
      await db(TABLES.CUSTOMERS).where({ id: req.params.id }).update({ ...customerUpdates, updated_at: new Date() });
    }

    await createAuditLog({
      userId: req.user!.sub,
      action: 'CUSTOMER_UPDATED',
      resourceType: 'customer',
      resourceId: req.params.id,
      newValues: req.body,
      severity: 'low',
    });

    res.status(200).json({ success: true, message: 'Customer updated successfully' });
  } catch (error) {
    next(error);
  }
});

// ─── PATCH /customers/:id/kyc ─────────────────────────────────────────────
router.patch('/:id/kyc', authorize('admin', 'teller'), [
  param('id').isUUID(),
  body('kycStatus').isIn(['pending', 'in_review', 'approved', 'rejected']),
  body('notes').optional().isString(),
], async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const customer = await db(TABLES.CUSTOMERS).where({ id: req.params.id }).first();
    if (!customer) return res.status(404).json({ success: false, error: 'Customer not found', code: 'CUSTOMER_NOT_FOUND' });

    const { kycStatus, notes } = req.body;
    const updates: Record<string, unknown> = {
      kyc_status: kycStatus,
      kyc_notes: notes,
      updated_at: new Date(),
    };

    if (kycStatus === 'approved') {
      updates.kyc_approved_at = new Date();
      updates.kyc_approved_by = req.user!.sub;
    }

    await db(TABLES.CUSTOMERS).where({ id: req.params.id }).update(updates);

    await createAuditLog({
      userId: req.user!.sub,
      action: 'KYC_STATUS_UPDATED',
      resourceType: 'customer',
      resourceId: req.params.id,
      oldValues: { kycStatus: customer.kyc_status },
      newValues: { kycStatus, notes },
      severity: 'high',
      description: `KYC status changed to ${kycStatus}`,
    });

    res.status(200).json({ success: true, message: `KYC status updated to ${kycStatus}` });
  } catch (error) {
    next(error);
  }
});

function formatCustomer(c: Record<string, unknown>) {
  return {
    id: c.id,
    userId: c.user_id,
    customerNumber: c.customer_number,
    email: c.email,
    firstName: c.first_name,
    lastName: c.last_name,
    fullName: `${c.first_name} ${c.last_name}`,
    phone: c.phone,
    dateOfBirth: c.date_of_birth,
    nationalId: c.national_id,
    address: {
      line1: c.address_line1,
      line2: c.address_line2,
      city: c.city,
      state: c.state,
      postalCode: c.postal_code,
      country: c.country,
    },
    kycStatus: c.kyc_status,
    kycApprovedAt: c.kyc_approved_at,
    userStatus: c.user_status,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
  };
}

export default router;
