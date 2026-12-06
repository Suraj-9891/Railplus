import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { emitToUser } from '../sockets/socket.js';
import { escapeHtml } from '../utils/sanitize.js';
import { sendEmail } from './email.service.js';
import { sendPushToUser } from './push.service.js';

export const notifyUser = async ({
  userId,
  type = 'SYSTEM',
  title,
  message,
  link = '',
  metadata = {},
  sendEmailAlert = false,
}) => {
  let emailDelivered = false;
  if (sendEmailAlert) {
    const user = await User.findById(userId).select('email name preferences');
    if (user?.email && user.preferences?.emailAlerts !== false) {
      const res = await sendEmail({
        to: user.email,
        subject: `${title} - RailPulse Tatkal`,
        text: message,
        html: `
          <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
            <h2 style="color:#0A1628;margin-top:0;">${escapeHtml(title)}</h2>
            <p style="color:#334155;line-height:1.6;">${escapeHtml(message)}</p>
            <p style="color:#64748b;font-size:12px;margin-top:24px;">RailPulse Tatkal Assistance Platform</p>
          </div>
        `,
      });
      emailDelivered = Boolean(res.delivered);
    }
  }

  const notification = await Notification.create({
    userId,
    type,
    title,
    message,
    link,
    metadata,
    channelsSent: { inApp: true, email: emailDelivered },
  });

  emitToUser(userId, 'notification:new', notification);
  await sendPushToUser(userId, { title, message, link, tag: type }).catch(() => {});
  return notification;
};
