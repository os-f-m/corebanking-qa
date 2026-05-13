import { Router, Response, NextFunction } from 'express';
import { param } from 'express-validator';
import { db, TABLES } from '../../database/connection';
import { authenticate, AuthRequest } from '../../middleware/authenticate';

const router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = (page - 1) * limit;

    const notifications = await db(TABLES.NOTIFICATIONS)
      .where({ user_id: req.user!.sub })
      .orderBy('created_at', 'desc')
      .limit(limit)
      .offset(offset);

    const [{ count }] = await db(TABLES.NOTIFICATIONS).where({ user_id: req.user!.sub }).count('id as count');
    const [{ count: unreadCount }] = await db(TABLES.NOTIFICATIONS)
      .where({ user_id: req.user!.sub, is_read: false })
      .count('id as count');

    res.status(200).json({
      success: true,
      data: notifications,
      unreadCount: parseInt(unreadCount as string),
      pagination: { page, limit, total: parseInt(count as string) },
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id/read', [param('id').isUUID()], async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    await db(TABLES.NOTIFICATIONS)
      .where({ id: req.params.id, user_id: req.user!.sub })
      .update({ is_read: true, read_at: new Date() });
    res.status(200).json({ success: true, message: 'Notification marked as read' });
  } catch (error) {
    next(error);
  }
});

router.patch('/read-all', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    await db(TABLES.NOTIFICATIONS)
      .where({ user_id: req.user!.sub, is_read: false })
      .update({ is_read: true, read_at: new Date() });
    res.status(200).json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    next(error);
  }
});

export default router;
