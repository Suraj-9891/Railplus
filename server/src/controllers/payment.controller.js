import { Payment } from '../models/Payment.js';
import { Refund } from '../models/Refund.js';
import * as paymentService from '../services/payment.service.js';
import * as bookingService from '../services/booking.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { parsePagination, buildPaginatedResponse } from '../utils/pagination.js';

export const createOrder = asyncHandler(async (req, res) => {
  const idempotencyKey = req.headers['idempotency-key'] || '';
  const data = await paymentService.createPaymentOrder({
    bookingId: req.body.bookingId,
    userId: req.user._id,
    idempotencyKey,
  });
  res.status(201).json({ success: true, data });
});

export const verifyAndBook = asyncHandler(async (req, res) => {
  const result = await bookingService.verifyPaymentAndExecuteBooking({
    userId: req.user._id,
    razorpayOrderId: req.body.razorpayOrderId,
    razorpayPaymentId: req.body.razorpayPaymentId,
    razorpaySignature: req.body.razorpaySignature,
    req,
  });
  res.status(200).json({ success: true, data: result });
});

export const markFailed = asyncHandler(async (req, res) => {
  const payment = await paymentService.markPaymentFailed({
    orderId: req.body.razorpayOrderId,
    userId: req.user._id,
    code: req.body.code,
    description: req.body.description,
  });
  res.status(200).json({ success: true, data: { payment } });
});

export const razorpayWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body));
  const result = await paymentService.handleRazorpayWebhook(rawBody, signature);
  res.status(200).json({ success: true, data: result });
});

export const listPayments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const [items, total] = await Promise.all([
    Payment.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('bookingId', 'bookingReference trainNumber trainName journeyDate status pnr'),
    Payment.countDocuments({ userId: req.user._id }),
  ]);
  res.status(200).json({
    success: true,
    data: buildPaginatedResponse(items, total, { page, limit }),
  });
});

export const listRefunds = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const [items, total] = await Promise.all([
    Refund.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('bookingId', 'bookingReference trainNumber trainName journeyDate'),
    Refund.countDocuments({ userId: req.user._id }),
  ]);
  res.status(200).json({
    success: true,
    data: buildPaginatedResponse(items, total, { page, limit }),
  });
});
