import { User } from '../models/User.js';
import { Booking } from '../models/Booking.js';
import { Payment } from '../models/Payment.js';
import { Refund } from '../models/Refund.js';
import { SupportTicket } from '../models/SupportTicket.js';
import { APILog } from '../models/APILog.js';
import { AuditLog } from '../models/AuditLog.js';
import { SystemSetting } from '../models/SystemSetting.js';
import * as paymentService from '../services/payment.service.js';
import { notifyUser } from '../services/notification.service.js';
import { recordAudit } from '../services/audit.service.js';
import { railkitService } from '../integrations/railkit/railkitClient.js';
import { getBookingProvider } from '../integrations/bookingProvider/providerFactory.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { parsePagination, buildPaginatedResponse } from '../utils/pagination.js';
import { escapeRegex } from '../utils/sanitize.js';

export const getAnalyticsOverview = asyncHandler(async (_req, res) => {
  const [
    totalUsers,
    totalBookings,
    successfulBookings,
    failedBookings,
    revenueAgg,
    statusBreakdown,
    dailySeries,
  ] = await Promise.all([
    User.countDocuments(),
    Booking.countDocuments(),
    Booking.countDocuments({ status: { $in: ['CONFIRMED', 'RAC', 'WAITLISTED', 'PARTIALLY_CONFIRMED'] } }),
    Booking.countDocuments({ status: { $in: ['FAILED', 'REFUNDED'] } }),
    Booking.aggregate([
      {
        $match: {
          status: { $in: ['CONFIRMED', 'RAC', 'WAITLISTED', 'PARTIALLY_CONFIRMED', 'CANCELLED'] },
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$fareBreakdown.totalPayable' },
          totalServiceFees: { $sum: '$fareBreakdown.platformServiceFee' },
        },
      },
    ]),
    Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Booking.aggregate([
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          bookings: { $sum: 1 },
          revenue: { $sum: '$fareBreakdown.totalPayable' },
          serviceFees: { $sum: '$fareBreakdown.platformServiceFee' },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 30 },
    ]),
  ]);

  res.status(200).json({
    success: true,
    data: {
      kpis: {
        totalUsers,
        totalBookings,
        successfulBookings,
        failedBookings,
        totalRevenue: Math.round((revenueAgg[0]?.totalRevenue || 0) * 100) / 100,
        platformServiceFees: Math.round((revenueAgg[0]?.totalServiceFees || 0) * 100) / 100,
      },
      statusBreakdown: statusBreakdown.map((s) => ({ status: s._id, count: s.count })),
      dailySeries: dailySeries.map((d) => ({
        date: d._id,
        bookings: d.bookings,
        revenue: Math.round(d.revenue * 100) / 100,
        serviceFees: Math.round(d.serviceFees * 100) / 100,
      })),
    },
  });
});

export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.q) {
    const safeQ = escapeRegex(String(req.query.q).trim().slice(0, 80));
    filter.$or = [
      { name: { $regex: safeQ, $options: 'i' } },
      { email: { $regex: safeQ, $options: 'i' } },
    ];
  }
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  res.status(200).json({ success: true, data: buildPaginatedResponse(items, total, { page, limit }) });
});

export const updateUserAccess = asyncHandler(async (req, res) => {
  const { role, isActive } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  if (String(user._id) === String(req.user._id) && isActive === false) {
    throw new AppError('Admins cannot deactivate their own account', 400, 'SELF_DEACTIVATION');
  }
  if (role && ['customer', 'support_agent', 'admin'].includes(role)) {
    user.role = role;
  }
  if (typeof isActive === 'boolean') {
    user.isActive = isActive;
  }
  await user.save();

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'ADMIN_USER_UPDATED',
    resourceType: 'User',
    resourceId: user._id,
    req,
    details: { role: user.role, isActive: user.isActive },
  });

  res.status(200).json({ success: true, data: { user } });
});

export const listBookings = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.failedOnly === 'true') {
    filter.status = { $in: ['FAILED', 'REFUNDED', 'BOOKING_IN_PROGRESS'] };
  }
  if (req.query.q) {
    const safeQ = escapeRegex(String(req.query.q).trim().slice(0, 80));
    filter.$or = [
      { bookingReference: { $regex: safeQ, $options: 'i' } },
      { pnr: { $regex: safeQ, $options: 'i' } },
      { trainNumber: { $regex: safeQ, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    Booking.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'name email phone'),
    Booking.countDocuments(filter),
  ]);

  res.status(200).json({ success: true, data: buildPaginatedResponse(items, total, { page, limit }) });
});

// Strict safeguard: admins cannot fabricate or manually confirm official railway tickets
export const rejectBookingConfirmationForge = asyncHandler(async (_req, _res) => {
  throw new AppError(
    'Admins are prohibited from modifying or fabricating official railway booking confirmations. Confirmations must come solely from the authorized railway provider.',
    403,
    'CONFIRMATION_FORGE_PROHIBITED'
  );
});

export const listPayments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    Payment.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'name email')
      .populate('bookingId', 'bookingReference trainNumber status pnr'),
    Payment.countDocuments(filter),
  ]);
  res.status(200).json({ success: true, data: buildPaginatedResponse(items, total, { page, limit }) });
});

export const listRefunds = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    Refund.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'name email')
      .populate('bookingId', 'bookingReference trainNumber pnr'),
    Refund.countDocuments(filter),
  ]);
  res.status(200).json({ success: true, data: buildPaginatedResponse(items, total, { page, limit }) });
});

export const triggerAdminRefund = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.bookingId);
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');

  const payment = await Payment.findOne({ bookingId: booking._id, status: 'CAPTURED' });
  if (!payment) throw new AppError('No captured payment found for refund', 400, 'NO_CAPTURED_PAYMENT');

  const existingRefunds = await Refund.find({
    paymentId: payment._id,
    status: { $in: ['INITIATED', 'PROCESSING', 'PROCESSED'] },
  }).select('amountPaise');
  const alreadyRefunded = existingRefunds.reduce((sum, r) => sum + (r.amountPaise || 0), 0);
  const remainingPaise = Math.max(0, payment.amountPaise - alreadyRefunded);
  if (remainingPaise <= 0) {
    throw new AppError('Payment has already been fully refunded', 409, 'ALREADY_REFUNDED');
  }

  const amountPaise = req.body.amountPaise
    ? Math.min(remainingPaise, Number(req.body.amountPaise))
    : remainingPaise;

  const refund = await paymentService.initiateRefund({
    payment,
    booking,
    amountPaise,
    cancellationChargePaise: remainingPaise - amountPaise,
    reason: req.body.reason || 'Admin initiated refund',
    initiatedBy: 'ADMIN',
  });

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'ADMIN_REFUND_INITIATED',
    resourceType: 'Refund',
    resourceId: refund._id,
    req,
    details: { bookingReference: booking.bookingReference, amountPaise },
  });

  res.status(201).json({ success: true, data: { refund } });
});

export const getApiHealthStats = asyncHandler(async (_req, res) => {
  const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [endpointStats, recentErrors, providerHealth] = await Promise.all([
    APILog.aggregate([
      { $match: { createdAt: { $gte: last24h } } },
      {
        $group: {
          _id: { provider: '$provider', endpoint: '$endpoint' },
          totalCalls: { $sum: 1 },
          successCalls: { $sum: { $cond: ['$success', 1, 0] } },
          cacheHits: { $sum: { $cond: ['$cacheHit', 1, 0] } },
          avgLatencyMs: { $avg: '$latencyMs' },
        },
      },
      { $sort: { totalCalls: -1 } },
    ]),
    APILog.find({ success: false }).sort({ createdAt: -1 }).limit(20),
    getBookingProvider().healthCheck(),
  ]);

  res.status(200).json({
    success: true,
    data: {
      railkitCapabilities: railkitService.getCapabilities(),
      bookingProvider: providerHealth,
      endpointStats: endpointStats.map((s) => ({
        provider: s._id.provider,
        endpoint: s._id.endpoint,
        totalCalls: s.totalCalls,
        successRate: s.totalCalls ? Math.round((s.successCalls / s.totalCalls) * 1000) / 10 : 100,
        cacheHits: s.cacheHits,
        avgLatencyMs: Math.round(s.avgLatencyMs || 0),
      })),
      recentErrors,
    },
  });
});

export const listSupportTickets = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.priority) filter.priority = req.query.priority;

  const [items, total] = await Promise.all([
    SupportTicket.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'name email')
      .populate('bookingId', 'bookingReference trainNumber pnr'),
    SupportTicket.countDocuments(filter),
  ]);

  res.status(200).json({ success: true, data: buildPaginatedResponse(items, total, { page, limit }) });
});

export const updateSupportTicketStatus = asyncHandler(async (req, res) => {
  const { status, priority } = req.body;
  const ticket = await SupportTicket.findById(req.params.id);
  if (!ticket) throw new AppError('Ticket not found', 404, 'TICKET_NOT_FOUND');
  if (status) ticket.status = status;
  if (priority) ticket.priority = priority;
  ticket.assignedTo = req.user._id;
  await ticket.save();

  res.status(200).json({ success: true, data: { ticket } });
});

export const broadcastNotification = asyncHandler(async (req, res) => {
  const { title, message, targetUserId, sendEmailAlert } = req.body;
  if (targetUserId) {
    const targetUser = await User.findById(targetUserId).select('_id');
    if (!targetUser) throw new AppError('Target user not found', 404, 'USER_NOT_FOUND');
    const notif = await notifyUser({
      userId: targetUserId,
      type: 'SYSTEM',
      title,
      message,
      sendEmailAlert: Boolean(sendEmailAlert),
    });
    return res.status(201).json({ success: true, data: { count: 1, notification: notif } });
  }

  const users = await User.find({ isActive: true }).select('_id');
  const BATCH_SIZE = 25;
  for (let i = 0; i < users.length; i += BATCH_SIZE) {
    const batch = users.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map((u) =>
        notifyUser({
          userId: u._id,
          type: 'SYSTEM',
          title,
          message,
          sendEmailAlert: Boolean(sendEmailAlert),
        })
      )
    );
  }
  return res.status(201).json({ success: true, data: { count: users.length } });
});

export const getSettings = asyncHandler(async (_req, res) => {
  const settings = await SystemSetting.getGlobal();
  res.status(200).json({ success: true, data: { settings } });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const settings = await SystemSetting.getGlobal();
  const allowedFields = [
    'platformServiceFeeFlat',
    'platformServiceFeePercent',
    'platformFeeGstPercent',
    'tatkalAcOpenTimeIST',
    'tatkalNonAcOpenTimeIST',
    'maxTatkalPassengers',
    'maintenanceMode',
    'bannerAnnouncement',
    'allowNewRegistrations',
  ];
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      settings[field] = req.body[field];
    }
  }
  settings.updatedBy = req.user._id;
  await settings.save();

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'SETTINGS_UPDATED',
    resourceType: 'SystemSetting',
    resourceId: settings._id,
    req,
    details: req.body,
  });

  res.status(200).json({ success: true, data: { settings } });
});

export const listAuditLogs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const [items, total] = await Promise.all([
    AuditLog.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('actorId', 'name email role'),
    AuditLog.countDocuments(),
  ]);
  res.status(200).json({ success: true, data: buildPaginatedResponse(items, total, { page, limit }) });
});
