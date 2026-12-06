import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const makeLimiter = ({ windowMs, max, message, skipInTest = true }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => skipInTest && env.isTest,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message,
        },
      });
    },
  });

export const globalLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: 400,
  message: 'Too many requests from this IP. Please slow down and try again shortly.',
});

export const authLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Too many authentication attempts. Please wait 15 minutes before retrying.',
});

export const railSearchLimiter = makeLimiter({
  windowMs: 60 * 1000,
  max: 45,
  message: 'Railway search rate limit reached. Please wait a moment before searching again.',
});

export const bookingLimiter = makeLimiter({
  windowMs: 60 * 1000,
  max: 15,
  message: 'Too many booking requests. Please wait a few seconds before retrying.',
});
