import http from 'http';
import { env, validateProductionEnv } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { getRedis, initRedis } from './config/redis.js';
import { initFirebaseAdmin } from './config/firebase.js';
import { getIO, initSocketIO } from './sockets/socket.js';
import { startBackgroundJobs, stopBackgroundJobs } from './jobs/pnrSync.job.js';
import { createApp } from './app.js';

const startServer = async () => {
  validateProductionEnv();
  await connectDatabase();
  await initRedis();
  initFirebaseAdmin();

  const app = createApp();
  const server = http.createServer(app);
  initSocketIO(server);
  startBackgroundJobs();

  server.listen(env.port, () => {
    logger.info(`RailPulse API Server running on port ${env.port} (${env.nodeEnv})`);
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received, shutting down gracefully...`);
    stopBackgroundJobs();

    const forceTimer = setTimeout(() => {
      logger.error('Forced shutdown after grace period timeout');
      process.exit(1);
    }, 10000);
    forceTimer.unref();

    try {
      const io = getIO();
      if (io) {
        await new Promise((resolve) => io.close(resolve));
      }
    } catch {
      // Ignore socket close error on exit
    }

    server.close(async () => {
      try {
        const redis = getRedis();
        if (redis && typeof redis.quit === 'function') {
          await redis.quit().catch(() => {});
        }
        await disconnectDatabase();
      } finally {
        clearTimeout(forceTimer);
        process.exit(0);
      }
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection', {
    error: reason instanceof Error ? reason.message : String(reason),
    stack: reason instanceof Error ? reason.stack : undefined,
  });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception', { error: err.message, stack: err.stack });
  process.exit(1);
});

startServer().catch((err) => {
  logger.error('Failed to start server', { error: err.message, stack: err.stack });
  process.exit(1);
});
