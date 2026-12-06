import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import {
  correlationIdMiddleware,
  helmetMiddleware,
  sanitizeMiddleware,
  xssSanitizeMiddleware,
} from './middleware/security.middleware.js';
import { globalLimiter } from './middleware/rateLimit.middleware.js';
import { notFoundHandler, errorHandler } from './middleware/error.middleware.js';
import { swaggerSpec } from './docs/swagger.js';
import v1Routes from './routes/v1/index.js';

export const createApp = () => {
  const app = express();

  app.set('trust proxy', 1);
  app.use(correlationIdMiddleware);
  app.use(helmetMiddleware);
  app.use(
    cors({
      origin: (origin, callback) => {
        const allowed = env.clientUrl
          .split(',')
          .map((s) => s.trim().replace(/\/+$/, ''))
          .filter(Boolean);
        const normalizedOrigin = origin ? origin.replace(/\/+$/, '') : '';
        if (!origin || allowed.includes(normalizedOrigin)) return callback(null, true);
        return callback(new Error('CORS origin not allowed'));
      },
      credentials: true,
    })
  );
  app.use(compression());

  if (!env.isTest) {
    app.use(
      morgan('short', {
        stream: { write: (msg) => logger.info(msg.trim()) },
      })
    );
  }

  // Raw body preserved specifically for Razorpay webhook signature verification
  app.use((req, res, next) => {
    if (req.originalUrl === '/api/v1/payments/webhook') {
      return next();
    }
    return express.json({ limit: '1mb' })(req, res, next);
  });
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(sanitizeMiddleware);
  app.use(xssSanitizeMiddleware);
  app.use('/api', globalLimiter);

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.use('/api/v1', v1Routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
