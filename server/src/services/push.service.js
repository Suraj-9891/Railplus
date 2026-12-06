import * as webpush from 'web-push';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { PushSubscription } from '../models/PushSubscription.js';

let vapidConfigured = false;
let webPushOverride = null;

export const setWebPushOverride = (mockImpl) => {
  webPushOverride = mockImpl;
};

export const isVapidConfigured = () => {
  if (webPushOverride) return true;
  return Boolean(
    env.vapidPublicKey &&
      env.vapidPrivateKey &&
      !env.vapidPublicKey.includes('replace_with') &&
      !env.vapidPrivateKey.includes('replace_with')
  );
};

const ensureVapid = () => {
  if (webPushOverride) return true;
  if (!isVapidConfigured()) return false;
  if (!vapidConfigured) {
    webpush.setVapidDetails(env.vapidSubject, env.vapidPublicKey, env.vapidPrivateKey);
    vapidConfigured = true;
  }
  return true;
};

export const sendPushToUser = async (userId, { title, message, link = '/dashboard/notifications', tag = 'railpulse' }) => {
  if (env.isTest && !webPushOverride) return { sent: 0, skipped: true };
  if (!ensureVapid()) return { sent: 0, skipped: true };

  const subs = await PushSubscription.find({ userId, isActive: true });
  if (!subs.length) return { sent: 0 };

  const payload = JSON.stringify({
    title,
    body: message,
    url: link || '/dashboard/notifications',
    tag,
  });

  const sender = webPushOverride || webpush;
  let sent = 0;

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await sender.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys },
          payload
        );
        sent += 1;
      } catch (err) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await PushSubscription.findByIdAndUpdate(sub._id, { isActive: false }).catch(() => {});
        } else {
          logger.warn('Web push dispatch failed', { userId: String(userId), error: err.message });
        }
      }
    })
  );

  return { sent };
};
