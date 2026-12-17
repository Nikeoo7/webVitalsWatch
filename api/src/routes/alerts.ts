import { Router } from 'express';
import {
  getUnreadCount,
  listAlerts,
  markAllRead,
  markRead,
} from '../controllers/alertController';
import { requireAuth } from '../middleware/requireAuth';

const router = Router();

router.use(requireAuth);

router.get('/', listAlerts);
router.get('/unread-count', getUnreadCount);
router.post('/read-all', markAllRead);
router.patch('/:id/read', markRead);

export default router;
