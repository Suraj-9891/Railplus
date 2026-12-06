import { Router } from 'express';
import mongoose from 'mongoose';
import { getRedis } from '../../config/redis.js';
import { isRailKitConfigured } from '../../integrations/railkit/railkitClient.js';
import { getBookingProvider } from '../../integrations/bookingProvider/providerFactory.js';
import { isRazorpayConfigured } from '../../services/payment.service.js';
import { SystemSetting } from '../../models/SystemSetting.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import railRoutes from './rail.routes.js';
import bookingRoutes from './booking.routes.js';
import paymentRoutes from './payment.routes.js';
import supportRoutes from './support.routes.js';
import notificationRoutes from './notification.routes.js';
import adminRoutes from './admin.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    service: 'railpulse-api',
    timestamp: new Date().toISOString(),
  });
});

router.get(
  '/health/deep',
  asyncHandler(async (_req, res) => {
    const mongoReady = mongoose.connection.readyState === 1;
    let redisStatus = 'unknown';
    try {
      const redis = getRedis();
      await redis.ping();
      redisStatus = redis.isFallback ? 'memory-fallback' : 'connected';
    } catch {
      redisStatus = 'disconnected';
    }

    const providerHealth = await getBookingProvider().healthCheck();

    res.status(mongoReady ? 200 : 503).json({
      success: mongoReady,
      dependencies: {
        mongodb: mongoReady ? 'connected' : 'disconnected',
        redis: redisStatus,
        railkit: { configured: isRailKitConfigured() },
        razorpay: { configured: isRazorpayConfigured() },
        bookingProvider: providerHealth,
      },
      timestamp: new Date().toISOString(),
    });
  })
);

router.get(
  '/settings/public',
  asyncHandler(async (_req, res) => {
    const s = await SystemSetting.getGlobal();
    res.status(200).json({
      success: true,
      data: {
        platformServiceFeeFlat: s.platformServiceFeeFlat,
        platformServiceFeePercent: s.platformServiceFeePercent,
        platformFeeGstPercent: s.platformFeeGstPercent,
        tatkalAcOpenTimeIST: s.tatkalAcOpenTimeIST,
        tatkalNonAcOpenTimeIST: s.tatkalNonAcOpenTimeIST,
        maxTatkalPassengers: s.maxTatkalPassengers,
        maintenanceMode: s.maintenanceMode,
        bannerAnnouncement: s.bannerAnnouncement,
        bookingProviderMode: getBookingProvider().getMode(),
        railkitConfigured: isRailKitConfigured(),
      },
    });
  })
);

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/rail', railRoutes);
router.use('/bookings', bookingRoutes);
router.use('/payments', paymentRoutes);
router.use('/support', supportRoutes);
router.use('/notifications', notificationRoutes);
router.use('/admin', adminRoutes);

export default router;
