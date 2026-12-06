import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parseIntEnv = (val, fallback) => {
  const parsed = Number.parseInt(val, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const DEV_ACCESS_SECRET = 'dev_only_access_secret_change_in_production_32chars';
const DEV_REFRESH_SECRET = 'dev_only_refresh_secret_change_in_production_32chars';
const DEV_PII_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

const normalizeRedisUrl = (raw) => {
  const val = String(raw || '').trim();
  if (!val) return 'redis://localhost:6379';
  return val.replace(/^redis-cli\s+-u\s+/i, '').trim();
};

export const env = {
  port: parseIntEnv(process.env.PORT, 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  apiBaseUrl: process.env.API_BASE_URL || 'http://localhost:5000',

  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/railpulse_tatkal',
  redisUrl: normalizeRedisUrl(process.env.REDIS_URL),

  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || DEV_ACCESS_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || DEV_REFRESH_SECRET,
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'lax',
  piiEncryptionKey: process.env.PII_ENCRYPTION_KEY || DEV_PII_KEY,

  railkitBaseUrl: process.env.RAILKIT_BASE_URL || 'https://api.railkit.in',
  railkitApiKey: process.env.RAILKIT_API_KEY || '',
  railkitTimeoutMs: parseIntEnv(process.env.RAILKIT_TIMEOUT_MS, 10000),
  railkitMaxRetries: parseIntEnv(process.env.RAILKIT_MAX_RETRIES, 2),

  bookingProviderMode: process.env.BOOKING_PROVIDER_MODE || 'sandbox',
  bookingProviderBaseUrl: process.env.BOOKING_PROVIDER_BASE_URL || '',
  bookingProviderApiKey: process.env.BOOKING_PROVIDER_API_KEY || '',
  bookingProviderSecret: process.env.BOOKING_PROVIDER_SECRET || '',

  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',

  emailHost: process.env.EMAIL_HOST || '',
  emailPort: parseIntEnv(process.env.EMAIL_PORT, 587),
  emailSecure: process.env.EMAIL_SECURE === 'true',
  emailUser: process.env.EMAIL_USER || '',
  emailPassword: process.env.EMAIL_PASSWORD || '',
  emailFrom: process.env.EMAIL_FROM || 'RailPulse Tatkal <noreply@railpulse.local>',

  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',

  firebaseProjectId: process.env.FIREBASE_PROJECT_ID || '',
  firebaseClientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
  firebasePrivateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),

  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || '',
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || '',
  vapidSubject: process.env.VAPID_SUBJECT || 'mailto:support@railpulse.local',
};

/**
 * Ensures critical cryptographic secrets are overridden before booting in production.
 */
export const validateProductionEnv = () => {
  if (!env.isProd || env.isTest) return;

  const errors = [];
  if (!env.jwtAccessSecret || env.jwtAccessSecret === DEV_ACCESS_SECRET || env.jwtAccessSecret.length < 32) {
    errors.push('JWT_ACCESS_SECRET must be set to a strong 32+ character secret in production.');
  }
  if (!env.jwtRefreshSecret || env.jwtRefreshSecret === DEV_REFRESH_SECRET || env.jwtRefreshSecret.length < 32) {
    errors.push('JWT_REFRESH_SECRET must be set to a strong 32+ character secret in production.');
  }
  if (
    !env.piiEncryptionKey ||
    env.piiEncryptionKey === DEV_PII_KEY ||
    !/^[0-9a-fA-F]{64}$/.test(env.piiEncryptionKey)
  ) {
    errors.push('PII_ENCRYPTION_KEY must be a non-default 64-character hex string in production.');
  }

  if (errors.length) {
    throw new Error(`Invalid production security configuration:\n- ${errors.join('\n- ')}`);
  }
};
