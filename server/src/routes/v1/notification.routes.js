import { Router } from 'express';
import * as notificationController from '../../controllers/notification.controller.js';
import { requireAuth } from '../../middleware/auth.middleware.js';

const router = Router();

router.get('/push/vapid-key', notificationController.getVapidPublicKey);

router.use(requireAuth);

router.get('/', notificationController.listNotifications);
router.patch('/read-all', notificationController.markAllRead);
router.patch('/:id/read', notificationController.markAsRead);
router.post('/push/subscribe', notificationController.subscribePush);
router.delete('/push/unsubscribe', notificationController.unsubscribePush);

export default router;
