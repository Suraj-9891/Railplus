import crypto from 'crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env.js';
import { Payment } from '../models/Payment.js';
import { Refund } from '../models/Refund.js';
import { Booking } from '../models/Booking.js';
import { APILog } from '../models/APILog.js';
import { AppError } from '../utils/AppError.js';
import { generateReference } from '../utils/crypto.js';
import { notifyUser } from './notification.service.js';
import { emitToUser } from '../sockets/socket.js';

let razorpayClient = null;
let razorpayOverride = null;

export const setRazorpayOverride = (mockInstance) => {
  razorpayOverride = mockInstance;
};

export const isRazorpayConfigured = () => {
  if (razorpayOverride) return true;
  return Boolean(
    env.razorpayKeyId &&
      env.razorpayKeySecret &&
      !env.razorpayKeyId.includes('replace_me') &&
      !env.razorpayKeySecret.includes('replace_with')
  );
};

const getRazorpayClient = () => {
  if (razorpayOverride) return razorpayOverride;
  if (!isRazorpayConfigured()) {
    if (env.bookingProviderMode === 'sandbox') {
      // In gated sandbox mode without Razorpay keys, create deterministic sandbox test orders
      return null;
    }
    throw new AppError(
      'Razorpay credentials are not configured in environment variables.',
      503,
      'RAZORPAY_NOT_CONFIGURED'
    );
  }
  if (!razorpayClient) {
    razorpayClient = new Razorpay({
      key_id: env.razorpayKeyId,
      key_secret: env.razorpayKeySecret,
    });
  }
  return razorpayClient;
};

const getPublicRazorpayKey = () =>
  isRazorpayConfigured() ? env.razorpayKeyId : 'rzp_test_sandbox';

const normalizeRazorpayError = (err, fallbackMsg, code = 'RAZORPAY_ERROR') => {
  if (err instanceof AppError) return err;
  const msg = err?.error?.description || err?.message || fallbackMsg;
  const status = err?.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 502;
  return new AppError(msg, status, code);
};

export const verifyRazorpaySignature = ({ orderId, paymentId, signature, secret = env.razorpayKeySecret }) => {
  if (!orderId || !paymentId || !signature) return false;
  if (!secret || secret.includes('replace_with')) {
    if (env.bookingProviderMode !== 'sandbox') return false;
  }
  const effectiveSecret = secret && !secret.includes('replace_with') ? secret : 'sandbox_razorpay_secret';
  const expected = crypto
    .createHmac('sha256', effectiveSecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const bufExpected = Buffer.from(expected, 'utf8');
  const bufActual = Buffer.from(String(signature), 'utf8');
  if (bufExpected.length !== bufActual.length) return false;
  return crypto.timingSafeEqual(bufExpected, bufActual);
};

export const verifyWebhookSignature = (rawBody, signatureHeader) => {
  const secret = env.razorpayWebhookSecret;
  if (!secret || secret.includes('replace_with')) {
    if (env.bookingProviderMode !== 'sandbox') return false;
  }
  const effectiveSecret = secret && !secret.includes('replace_with') ? secret : 'sandbox_webhook_secret';
  const expected = crypto.createHmac('sha256', effectiveSecret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(signatureHeader || ''), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

export const createPaymentOrder = async ({ bookingId, userId, idempotencyKey }) => {
  const booking = await Booking.findOne({ _id: bookingId, userId });
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');

  if (booking.status !== 'AWAITING_PAYMENT' && booking.status !== 'DRAFT') {
    throw new AppError(
      `Payment cannot be initiated for booking in status ${booking.status}`,
      400,
      'INVALID_BOOKING_STATE'
    );
  }

  if (idempotencyKey) {
    const existing = await Payment.findOne({ idempotencyKey, userId });
    if (existing) {
      return {
        payment: existing,
        razorpayKeyId: getPublicRazorpayKey(),
        isSandboxOrder: existing.razorpayOrderId.startsWith('order_sbx_'),
      };
    }
  }

  // Reuse active CREATED payment for this booking to avoid duplicate orders
  const activeOrder = await Payment.findOne({ bookingId: booking._id, status: 'CREATED' });
  if (activeOrder) {
    return {
      payment: activeOrder,
      razorpayKeyId: getPublicRazorpayKey(),
      isSandboxOrder: activeOrder.razorpayOrderId.startsWith('order_sbx_'),
    };
  }

  const amountPaise = Math.round(booking.fareBreakdown.totalPayable * 100);
  const receiptNumber = generateReference('RCPT');
  const client = getRazorpayClient();
  const start = Date.now();

  let orderData;
  let isSandboxOrder = false;

  if (client) {
    try {
      orderData = await client.orders.create({
        amount: amountPaise,
        currency: 'INR',
        receipt: receiptNumber,
        notes: {
          bookingReference: booking.bookingReference,
          userId: String(userId),
          trainNumber: booking.trainNumber,
        },
      });
      await APILog.create({
        provider: 'razorpay',
        endpoint: 'orders.create',
        method: 'POST',
        statusCode: 200,
        latencyMs: Date.now() - start,
        success: true,
      }).catch(() => {});
    } catch (err) {
      const normalized = normalizeRazorpayError(err, 'Failed to create Razorpay order', 'RAZORPAY_ORDER_ERROR');
      await APILog.create({
        provider: 'razorpay',
        endpoint: 'orders.create',
        method: 'POST',
        statusCode: normalized.statusCode,
        latencyMs: Date.now() - start,
        success: false,
        errorMessage: normalized.message,
      }).catch(() => {});
      throw normalized;
    }
  } else {
    isSandboxOrder = true;
    orderData = {
      id: `order_sbx_${crypto.randomBytes(6).toString('hex')}`,
      amount: amountPaise,
      currency: 'INR',
      receipt: receiptNumber,
      status: 'created',
    };
  }

  const payment = await Payment.create({
    bookingId: booking._id,
    userId,
    idempotencyKey: idempotencyKey || undefined,
    receiptNumber,
    razorpayOrderId: orderData.id,
    amountPaise,
    currency: 'INR',
    status: 'CREATED',
    rawOrderMetadata: orderData,
  });

  return {
    payment,
    razorpayKeyId: getPublicRazorpayKey(),
    isSandboxOrder,
  };
};

export const markPaymentFailed = async ({ orderId, userId, code = 'PAYMENT_FAILED', description = '' }) => {
  const payment = await Payment.findOne({ razorpayOrderId: orderId, userId });
  if (!payment) throw new AppError('Payment order not found', 404, 'PAYMENT_NOT_FOUND');

  if (payment.status === 'CAPTURED') {
    throw new AppError('Cannot mark a captured payment as failed', 409, 'PAYMENT_ALREADY_CAPTURED');
  }

  payment.status = 'FAILED';
  payment.failureCode = code;
  payment.failureDescription = description || 'Payment was declined or cancelled by user';
  await payment.save();

  await notifyUser({
    userId,
    type: 'PAYMENT',
    title: 'Payment Failed',
    message: `Payment for order ${orderId} failed (${payment.failureDescription}). No amount was charged.`,
    link: `/dashboard/bookings/${payment.bookingId}`,
  });

  return payment;
};

export const initiateRefund = async ({
  payment,
  booking,
  amountPaise,
  cancellationChargePaise = 0,
  reason,
  initiatedBy = 'SYSTEM_AUTO',
  providerRefundRef = '',
}) => {
  const existingRefunds = await Refund.find({
    paymentId: payment._id,
    status: { $in: ['INITIATED', 'PROCESSING', 'PROCESSED'] },
  }).select('amountPaise');
  const alreadyRefunded = existingRefunds.reduce((sum, r) => sum + (r.amountPaise || 0), 0);
  const remainingRefundable = Math.max(0, payment.amountPaise - alreadyRefunded);

  if (amountPaise > 0 && remainingRefundable <= 0) {
    throw new AppError('Payment has already been fully refunded', 409, 'ALREADY_REFUNDED');
  }
  const safeAmountPaise = Math.min(amountPaise, remainingRefundable);

  const refundReference = generateReference('RFD');
  let razorpayRefundId = '';
  let status = 'INITIATED';

  if (safeAmountPaise === 0) {
    status = 'PROCESSED';
  } else {
    const client = getRazorpayClient();
    if (client && payment.razorpayPaymentId && !payment.razorpayOrderId.startsWith('order_sbx_')) {
      const start = Date.now();
      try {
        const rpRefund = await client.payments.refund(payment.razorpayPaymentId, {
          amount: safeAmountPaise,
          notes: { bookingReference: booking.bookingReference, reason },
        });
        razorpayRefundId = rpRefund.id;
        status = rpRefund.status === 'processed' ? 'PROCESSED' : 'PROCESSING';
        await APILog.create({
          provider: 'razorpay',
          endpoint: 'payments.refund',
          method: 'POST',
          statusCode: 200,
          latencyMs: Date.now() - start,
          success: true,
        }).catch(() => {});
      } catch (err) {
        const normalized = normalizeRazorpayError(err, 'Razorpay refund request failed', 'RAZORPAY_REFUND_ERROR');
        await APILog.create({
          provider: 'razorpay',
          endpoint: 'payments.refund',
          method: 'POST',
          statusCode: normalized.statusCode,
          latencyMs: Date.now() - start,
          success: false,
          errorMessage: normalized.message,
        }).catch(() => {});
        throw normalized;
      }
    } else {
      razorpayRefundId = `rfnd_sbx_${crypto.randomBytes(6).toString('hex')}`;
      status = 'PROCESSED';
    }
  }

  const refund = await Refund.create({
    refundReference,
    paymentId: payment._id,
    bookingId: booking._id,
    userId: booking.userId,
    razorpayRefundId,
    providerRefundRef,
    amountPaise: safeAmountPaise,
    cancellationChargePaise,
    reason,
    status,
    initiatedBy,
    processedAt: status === 'PROCESSED' ? new Date() : null,
  });

  if (safeAmountPaise > 0) {
    payment.status = alreadyRefunded + safeAmountPaise >= payment.amountPaise ? 'REFUNDED' : 'PARTIAL_REFUND';
    await payment.save();
  }

  emitToUser(booking.userId, 'payment:updated', { bookingId: booking._id, status: payment.status });
  await notifyUser({
    userId: booking.userId,
    type: 'REFUND',
    title: safeAmountPaise > 0 ? 'Refund Initiated' : 'Cancellation Processed (No Refund Eligible)',
    message:
      safeAmountPaise > 0
        ? `Refund of ₹${(safeAmountPaise / 100).toFixed(2)} (${refundReference}) for booking ${booking.bookingReference} is ${status}.`
        : `Booking ${booking.bookingReference} cancelled. Per Indian Railways rules, ₹0 is refundable.`,
    link: `/dashboard/refunds`,
    sendEmailAlert: true,
  });

  return refund;
};

export const handleRazorpayWebhook = async (rawBody, signatureHeader) => {
  if (!verifyWebhookSignature(rawBody, signatureHeader)) {
    throw new AppError('Invalid Razorpay webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
  }
  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw new AppError('Malformed Razorpay webhook JSON payload', 400, 'INVALID_WEBHOOK_PAYLOAD');
  }
  const eventId = event.event + ':' + (event.payload?.payment?.entity?.id || event.payload?.refund?.entity?.id || event.created_at);

  if (event.event === 'payment.captured') {
    const entity = event.payload.payment.entity;
    const payment = await Payment.findOne({ razorpayOrderId: entity.order_id });
    if (payment && !payment.webhookEventIds.includes(eventId)) {
      payment.webhookEventIds.push(eventId);
      payment.razorpayPaymentId = entity.id;
      payment.status = 'CAPTURED';
      payment.method = entity.method || payment.method;
      payment.paidAt = new Date();
      payment.signatureVerified = true;
      await payment.save();
    }
  } else if (event.event === 'payment.failed') {
    const entity = event.payload.payment.entity;
    const payment = await Payment.findOne({ razorpayOrderId: entity.order_id });
    if (payment && payment.status !== 'CAPTURED' && !payment.webhookEventIds.includes(eventId)) {
      payment.webhookEventIds.push(eventId);
      payment.status = 'FAILED';
      payment.failureCode = entity.error_code || 'WEBHOOK_PAYMENT_FAILED';
      payment.failureDescription = entity.error_description || 'Payment failed';
      await payment.save();
    }
  } else if (event.event === 'refund.processed') {
    const entity = event.payload.refund.entity;
    await Refund.findOneAndUpdate(
      { razorpayRefundId: entity.id },
      { status: 'PROCESSED', processedAt: new Date() }
    );
  }

  return { received: true, event: event.event };
};
