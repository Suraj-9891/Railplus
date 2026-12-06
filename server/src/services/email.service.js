import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { escapeHtml } from '../utils/sanitize.js';

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;
  if (!env.emailHost || !env.emailUser || !env.emailPassword || env.emailUser === 'noreply@example.com') {
    return null;
  }
  transporter = nodemailer.createTransport({
    host: env.emailHost,
    port: env.emailPort,
    secure: env.emailSecure,
    auth: {
      user: env.emailUser,
      pass: env.emailPassword,
    },
  });
  return transporter;
};

export const sendEmail = async ({ to, subject, html, text }) => {
  const mailer = getTransporter();
  if (!mailer || env.isTest) {
    logger.info('Email dispatch (log fallback - SMTP not configured or test mode)', {
      to,
      subject,
    });
    return { delivered: false, mode: 'logged' };
  }

  try {
    const info = await mailer.sendMail({
      from: env.emailFrom,
      to,
      subject,
      text: text || subject,
      html,
    });
    return { delivered: true, messageId: info.messageId };
  } catch (err) {
    logger.error('Failed to send email', { to, subject, error: err.message });
    return { delivered: false, error: err.message };
  }
};

export const sendOtpEmail = async ({ to, name, otp, purpose = 'verification' }) => {
  const title = purpose === 'reset' ? 'Password Reset Code' : 'Email Verification Code';
  return sendEmail({
    to,
    subject: `${title} - RailPulse Tatkal`,
    text: `Hello ${name}, your RailPulse ${title} is ${otp}. Valid for 10 minutes.`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#0A1628;margin:0 0 12px;">RailPulse Tatkal</h2>
        <p style="color:#334155;">Hello ${escapeHtml(name)},</p>
        <p style="color:#334155;">Use the following one-time verification code to complete your ${escapeHtml(purpose)}:</p>
        <div style="background:#0A1628;color:#22D3EE;font-size:28px;font-weight:700;letter-spacing:6px;text-align:center;padding:16px;border-radius:8px;margin:20px 0;">
          ${escapeHtml(otp)}
        </div>
        <p style="color:#64748b;font-size:13px;">This code expires in 10 minutes. Never share it with anyone.</p>
      </div>
    `,
  });
};
