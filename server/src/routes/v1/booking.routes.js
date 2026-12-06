import { Router } from 'express';
import * as bookingController from '../../controllers/booking.controller.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { bookingLimiter } from '../../middleware/rateLimit.middleware.js';
import { createDraftBookingSchema } from '../../validators/booking.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', bookingController.listBookings);
router.post('/draft', bookingLimiter, validate(createDraftBookingSchema), bookingController.createDraftBooking);
router.get('/:id', bookingController.getBookingDetails);
router.post('/:id/sync', bookingController.syncBookingStatus);
router.post('/:id/cancel', bookingLimiter, bookingController.cancelBooking);

export default router;
