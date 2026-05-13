import { Router, Response, NextFunction } from 'express';
import { query, param } from 'express-validator';
import { db, TABLES } from '../../database/connection';
import { authenticate, authorize, AuthRequest } from '../../middleware/authenticate';

const router = Router();
router.use(authenticate);
router.use(authorize('admin', 'auditor'));

router.get('/logs', [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 200 }),
  query('userId').optional().isUUID(),
  query('action').optional().isString(),
  query('severity').optional().isIn(['low', 'medium', 'high', 'critical']),
  query('startDate').optional().isISO8601(),
  query('endDate').optional().isISO8601(),
], async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = (page - 1) * limit;

    let qry = db(TABLES.AUDIT_LOGS)
      .select(
        'audit_logs.*',
        db.raw("CONCAT(users.first_name, ' ', users.last_name) as user_name"),
        'users.email as user_email'
      )
      .leftJoin('users', 'audit_logs.user_id', 'users.id');

    if (req.query.userId) qry = qry.where('audit_logs.user_id', req.query.userId as string);
    if (req.query.action) qry = qry.where('audit_logs.action', 'ilike', `%${req.query.action}%`);
    if (req.query.severity) qry = qry.where('audit_logs.severity', req.query.severity as string);
    if (req.query.startDate) qry = qry.where('audit_logs.created_at', '>=', req.query.startDate as string);
    if (req.query.endDate) qry = qry.where('audit_logs.created_at', '<=', req.query.endDate as string);

    const [{ count }] = await qry.clone().count('audit_logs.id as count');
    const logs = await qry.orderBy('audit_logs.created_at', 'desc').limit(limit).offset(offset);

    res.setHeader('X-Total-Count', count);
    res.status(200).json({
      success: true,
      data: logs,
      pagination: { page, limit, total: parseInt(count as string), totalPages: Math.ceil(parseInt(count as string) / limit) },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/activity/:userId', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { userId } = req.params;
    const logs = await db(TABLES.AUDIT_LOGS)
      .where({ user_id: userId })
      .orderBy('created_at', 'desc')
      .limit(100);
    res.status(200).json({ success: true, data: logs });
  } catch (error) {
    next(error);
  }
});

export default router;
