import { Booking } from '../models/Booking.js';
import * as bookingService from '../services/booking.service.js';
import { railkitService } from '../integrations/railkit/railkitClient.js';
import { getBookingProvider } from '../integrations/bookingProvider/providerFactory.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { parsePagination, buildPaginatedResponse } from '../utils/pagination.js';

export const createDraftBooking = asyncHandler(async (req, res) => {
  const idempotencyKey = req.headers['idempotency-key'] || req.headers['x-idempotency-key'] || '';
  const result = await bookingService.createDraftBooking({
    user: req.user,
    payload: req.body,
    idempotencyKey,
    correlationId: req.correlationId,
    req,
  });
  res.status(result.deduplicated ? 200 : 201).json({
    success: true,
    data: result,
  });
});

export const listBookings = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = { userId: req.user._id };

  if (req.query.status) {
    filter.status = req.query.status;
  } else if (req.query.view === 'upcoming') {
    filter.status = { $in: ['CONFIRMED', 'RAC', 'WAITLISTED', 'PARTIALLY_CONFIRMED', 'BOOKING_IN_PROGRESS'] };
  } else if (req.query.view === 'history') {
    filter.status = { $in: ['CONFIRMED', 'CANCELLED', 'FAILED', 'REFUNDED'] };
  }

  const [items, total] = await Promise.all([
    Booking.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Booking.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: buildPaginatedResponse(items, total, { page, limit }),
  });
});

export const getBookingDetails = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, userId: req.user._id });
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');

  let livePnr = null;
  if (booking.pnr && !booking.pnr.startsWith('000')) {
    try {
      const pnrRes = await railkitService.checkPnrStatus(booking.pnr, req.correlationId);
      livePnr = pnrRes.pnrStatus;
    } catch {
      // Non-fatal if live PNR lookup is temporarily unreachable
    }
  }

  res.status(200).json({
    success: true,
    data: {
      booking,
      livePnr,
      providerInfo: {
        mode: booking.providerMode,
        isSandbox: booking.providerMode === 'sandbox',
      },
    },
  });
});

export const syncBookingStatus = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, userId: req.user._id });
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');

  if (booking.pnr && !booking.pnr.startsWith('000')) {
    const pnrRes = await railkitService.checkPnrStatus(booking.pnr, req.correlationId);
    const pnrData = pnrRes.pnrStatus;
    if (pnrData?.chart?.status) {
      booking.chartStatus = pnrData.chart.status;
    }
    await booking.save();
    return res.status(200).json({ success: true, data: { booking, livePnr: pnrData } });
  }

  if (booking.providerReferenceId) {
    const providerStatus = await getBookingProvider().getBookingStatus(
      booking.providerReferenceId,
      booking.pnr
    );
    return res.status(200).json({ success: true, data: { booking, providerStatus } });
  }

  return res.status(200).json({ success: true, data: { booking } });
});

export const cancelBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.cancelUserBooking({
    bookingId: req.params.id,
    userId: req.user._id,
    reason: req.body?.reason || 'Cancelled by passenger',
    req,
  });
  res.status(200).json({ success: true, data: result });
});
