import crypto from 'crypto';
import { env } from '../config/env.js';

const ALGO = 'aes-256-gcm';

const getKeyBuffer = () => {
  const hex = env.piiEncryptionKey;
  if (/^[0-9a-fA-F]{64}$/.test(hex)) {
    return Buffer.from(hex, 'hex');
  }
  return crypto.createHash('sha256').update(String(hex)).digest();
};

/**
 * Encrypt sensitive PII (e.g. passenger government ID numbers) using AES-256-GCM.
 */
export const encryptPII = (plaintext) => {
  if (!plaintext) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, getKeyBuffer(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
};

/**
 * Decrypt AES-256-GCM encrypted PII string.
 */
export const decryptPII = (payload) => {
  if (!payload || !payload.includes(':')) return '';
  const [ivHex, tagHex, dataHex] = payload.split(':');
  const decipher = crypto.createDecipheriv(ALGO, getKeyBuffer(), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
};

/**
 * Mask sensitive ID strings leaving only the last 4 characters visible.
 */
export const maskIdNumber = (value) => {
  if (!value) return '';
  const clean = String(value).trim();
  if (clean.length <= 4) return '*'.repeat(clean.length);
  return `${'*'.repeat(clean.length - 4)}${clean.slice(-4)}`;
};

export const sha256 = (value) =>
  crypto.createHash('sha256').update(String(value)).digest('hex');

export const generateOtp = (digits = 6) => {
  const min = 10 ** (digits - 1);
  const max = 10 ** digits - 1;
  return String(crypto.randomInt(min, max + 1));
};

export const generateReference = (prefix = 'RP') => {
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  const ts = Date.now().toString(36).toUpperCase().slice(-5);
  return `${prefix}-${ts}-${rand}`;
};
