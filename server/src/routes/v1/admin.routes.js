import { Router } from 'express';
import * as adminController from '../../controllers/admin.controller.js';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  updateUserAccessSchema,
  adminRefundSchema,
  updateTicketStatusSchema,
  broadcastSchema,
  updateSettingsSchema,
} from '../../validators/admin.validator.js';

const router = Router();

router.use(requireAuth);

// Support tickets accessible to both support_agent and admin
router.get('/support/tickets', requireRole('admin', 'support_agent'), adminController.listSupportTickets);
router.patch(
  '/support/tickets/:id',
  requireRole('admin', 'support_agent'),
  validate(updateTicketStatusSchema),
  adminController.updateSupportTicketStatus
);

// Strict Admin-only routes
router.use(requireRole('admin'));

router.get('/analytics', adminController.getAnalyticsOverview);
router.get('/users', adminController.listUsers);
router.patch('/users/:id', validate(updateUserAccessSchema), adminController.updateUserAccess);

router.get('/bookings', adminController.listBookings);
router.patch('/bookings/:id/confirm', adminController.rejectBookingConfirmationForge);
router.post('/bookings/:bookingId/refund', validate(adminRefundSchema), adminController.triggerAdminRefund);

router.get('/payments', adminController.listPayments);
router.get('/refunds', adminController.listRefunds);

router.get('/api-health', adminController.getApiHealthStats);
router.post('/notifications/broadcast', validate(broadcastSchema), adminController.broadcastNotification);

router.get('/settings', adminController.getSettings);
router.put('/settings', validate(updateSettingsSchema), adminController.updateSettings);
router.get('/audit-logs', adminController.listAuditLogs);

export default router;
