import { Router } from 'express';
import * as supportController from '../../controllers/support.controller.js';
import { optionalAuth, requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';

const router = Router();

router.post(
  '/tickets',
  optionalAuth,
  validate(supportController.createTicketSchema),
  supportController.createTicket
);

router.use(requireAuth);
router.get('/tickets', supportController.listMyTickets);
router.get('/tickets/:id', supportController.getTicket);
router.post(
  '/tickets/:id/reply',
  validate(supportController.replyTicketSchema),
  supportController.replyToTicket
);

export default router;
