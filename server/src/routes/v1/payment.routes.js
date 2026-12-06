import express, { Router } from 'express';
import * as paymentController from '../../controllers/payment.controller.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  createPaymentOrderSchema,
  verifyPaymentSchema,
  markPaymentFailedSchema,
} from '../../validators/booking.validator.js';

const router = Router();

// Webhook uses raw body for exact HMAC signature verification
router.post('/webhook', express.raw({ type: 'application/json' }), paymentController.razorpayWebhook);

router.use(requireAuth);
router.post('/order', validate(createPaymentOrderSchema), paymentController.createOrder);
router.post('/verify', validate(verifyPaymentSchema), paymentController.verifyAndBook);
router.post('/fail', validate(markPaymentFailedSchema), paymentController.markFailed);
router.get('/history', paymentController.listPayments);
router.get('/refunds', paymentController.listRefunds);

export default router;
