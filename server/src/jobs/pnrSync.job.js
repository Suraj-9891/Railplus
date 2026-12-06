import cron from 'node-cron';
import { Booking } from '../models/Booking.js';
import { env } from '../config/env.js';
import { railkitService, isRailKitConfigured } from '../integrations/railkit/railkitClient.js';
import { notifyUser } from '../services/notification.service.js';
import { logger } from '../config/logger.js';

let syncTask = null;
let isSweepRunning = false;

export const runPnrSyncSweep = async () => {
  if (!isRailKitConfigured() || isSweepRunning) return;
  isSweepRunning = true;

  try {
    const activeBookings = await Booking.find({
      status: { $in: ['RAC', 'WAITLISTED', 'PARTIALLY_CONFIRMED'] },
      pnr: { $regex: /^[1-9]\d{9}$/ },
    }).limit(25);

    for (const booking of activeBookings) {
      try {
        const { pnrStatus } = await railkitService.checkPnrStatus(booking.pnr, 'cron-pnr-sync');
        if (!pnrStatus) continue;

        if (pnrStatus.chart?.status && pnrStatus.chart.status !== booking.chartStatus) {
          booking.chartStatus = pnrStatus.chart.status;
        }

        if (Array.isArray(pnrStatus.passengers) && pnrStatus.passengers.length > 0) {
          pnrStatus.passengers.forEach((rp, idx) => {
            if (booking.passengers[idx]) {
              booking.passengers[idx].currentStatus =
                rp.current?.details || rp.current?.status || booking.passengers[idx].currentStatus;
              if (rp.current?.coach) booking.passengers[idx].coach = rp.current.coach;
              if (rp.current?.berthNo) booking.passengers[idx].berthNo = String(rp.current.berthNo);
            }
          });
        }

        const allConfirmed =
          Array.isArray(pnrStatus.passengers) &&
          pnrStatus.passengers.length > 0 &&
          pnrStatus.passengers.every((p) => p.current?.status === 'CNF');

        if (allConfirmed && booking.status !== 'CONFIRMED') {
          booking.status = 'CONFIRMED';
          booking.statusHistory.push({
            status: 'CONFIRMED',
            note: `PNR ${booking.pnr} upgraded to Confirmed`,
            source: 'railkit_pnr_sync',
          });
          await booking.save();

          await notifyUser({
            userId: booking.userId,
            type: 'PNR_UPDATE',
            title: 'PNR Status Upgraded to Confirmed!',
            message: `Great news! Your PNR ${booking.pnr} for train ${booking.trainNumber} is now CONFIRMED.`,
            link: `/dashboard/bookings/${booking._id}`,
            sendEmailAlert: true,
          });
        } else {
          await booking.save();
        }
      } catch (err) {
        logger.warn('PNR sync error', { pnr: booking.pnr, error: err.message });
      }
    }
  } finally {
    isSweepRunning = false;
  }
};

export const startBackgroundJobs = () => {
  if (syncTask || env.isTest) return;
  // Every 15 minutes
  syncTask = cron.schedule('*/15 * * * *', () => {
    runPnrSyncSweep().catch((err) => logger.error('PNR sync sweep failed', { error: err.message }));
  });
};

export const stopBackgroundJobs = () => {
  if (syncTask) {
    syncTask.stop();
    syncTask = null;
  }
};
