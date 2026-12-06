import { Notification } from '../models/Notification.js';
import { PushSubscription } from '../models/PushSubscription.js';
import { env } from '../config/env.js';
import { isVapidConfigured } from '../services/push.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { parsePagination, buildPaginatedResponse } from '../utils/pagination.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = { userId: req.user._id };
  if (req.query.unreadOnly === 'true') filter.isRead = false;

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ userId: req.user._id, isRead: false }),
  ]);

  res.status(200).json({
    success: true,
    data: {
      ...buildPaginatedResponse(items, total, { page, limit }),
      unreadCount,
    },
  });
});

export const markAsRead = asyncHandler(async (req, res) => {
  await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { isRead: true }
  );
  res.status(200).json({ success: true });
});

export const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ userId: req.user._id, isRead: false }, { isRead: true });
  res.status(200).json({ success: true });
});

export const getVapidPublicKey = asyncHandler(async (_req, res) => {
  const enabled = isVapidConfigured();
  res.status(200).json({
    success: true,
    data: {
      enabled,
      publicKey: enabled ? env.vapidPublicKey : '',
    },
  });
});

export const subscribePush = asyncHandler(async (req, res) => {
  const { endpoint, keys } = req.body || {};
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    throw new AppError('Valid Web Push subscription endpoint and keys are required', 400, 'INVALID_PUSH_SUBSCRIPTION');
  }

  const sub = await PushSubscription.findOneAndUpdate(
    { endpoint },
    {
      userId: req.user._id,
      endpoint,
      keys: { p256dh: keys.p256dh, auth: keys.auth },
      userAgent: req.headers['user-agent'] || '',
      isActive: true,
    },
    { upsert: true, new: true }
  );

  res.status(201).json({
    success: true,
    data: { subscriptionId: sub._id, active: sub.isActive },
  });
});

export const unsubscribePush = asyncHandler(async (req, res) => {
  const { endpoint } = req.body || {};
  if (endpoint) {
    await PushSubscription.findOneAndUpdate(
      { endpoint, userId: req.user._id },
      { isActive: false }
    );
  } else {
    await PushSubscription.updateMany({ userId: req.user._id }, { isActive: false });
  }
  res.status(200).json({ success: true, message: 'Push notifications disabled' });
});
