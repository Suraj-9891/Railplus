import { Booking } from '../models/Booking.js';
import { Payment } from '../models/Payment.js';
import { SystemSetting } from '../models/SystemSetting.js';
import { railkitService } from '../integrations/railkit/railkitClient.js';
import { getBookingProvider } from '../integrations/bookingProvider/providerFactory.js';
import { evaluateTatkalWindow, calculateCancellationChargePaise } from './tatkalRules.service.js';
import * as paymentService from './payment.service.js';
import { notifyUser } from './notification.service.js';
import { recordAudit } from './audit.service.js';
import { emitToUser } from '../sockets/socket.js';
import { AppError } from '../utils/AppError.js';
import { encryptPII, maskIdNumber, generateReference } from '../utils/crypto.js';

export const computePlatformFees = (totalTicketFare, settings) => {
  const pct = (totalTicketFare * (settings.platformServiceFeePercent || 0)) / 100;
  const platformServiceFee = Math.round((settings.platformServiceFeeFlat + pct) * 100) / 100;
  const platformFeeGst =
    Math.round(((platformServiceFee * (settings.platformFeeGstPercent || 18)) / 100) * 100) / 100;
  const totalPayable = Math.round((totalTicketFare + platformServiceFee + platformFeeGst) * 100) / 100;
  return { platformServiceFee, platformFeeGst, totalPayable };
};

export const createDraftBooking = async ({ user, payload, idempotencyKey, correlationId, req }) => {
  if (idempotencyKey) {
    const existing = await Booking.findOne({ idempotencyKey, userId: user._id });
    if (existing) {
      return { booking: existing, deduplicated: true };
    }
  }

  const tatkalCheck = await evaluateTatkalWindow({
    journeyDate: payload.journeyDate,
    travelClass: payload.travelClass,
    quota: payload.quota,
  });

  if (tatkalCheck.isTatkal && payload.passengers.length > tatkalCheck.maxPassengers) {
    throw new AppError(
      `Tatkal quota allows a maximum of ${tatkalCheck.maxPassengers} passengers per booking.`,
      400,
      'TATKAL_PASSENGER_LIMIT'
    );
  }

  if (tatkalCheck.isTatkal && !tatkalCheck.eligible && !payload.allowPreDraft) {
    throw new AppError(tatkalCheck.ruleSummary, 400, `TATKAL_${tatkalCheck.windowStatus}`);
  }

  // Verify live fare from RailKit (or accept validated fare snapshot if fare lookup unavailable only in sandbox)
  let fareData;
  try {
    const res = await railkitService.getFareEnquiry(
      {
        trainNo: payload.trainNumber,
        fromCode: payload.fromStation.code,
        toCode: payload.toStation.code,
        date: payload.journeyDate,
        travelClass: payload.travelClass,
        quota: payload.quota,
      },
      correlationId
    );
    fareData = res.fare;
  } catch (err) {
    if (getBookingProvider().getMode() === 'sandbox' && payload.fallbackUnitFare > 0) {
      fareData = {
        baseFare: payload.fallbackUnitFare,
        reservation: 40,
        superfast: 45,
        catering: 0,
        dynamicFare: 0,
        tatkalFare: payload.quota === 'TQ' ? 300 : 0,
        gst: 0,
        totalFare: payload.fallbackUnitFare,
      };
    } else {
      throw err;
    }
  }

  const settings = await SystemSetting.getGlobal();
  const paxCount = payload.passengers.length;
  const perPaxFare = fareData.totalFare > 0 ? fareData.totalFare : payload.fallbackUnitFare || 0;
  if (perPaxFare <= 0) {
    throw new AppError('Unable to determine valid ticket fare from railway service', 400, 'INVALID_FARE');
  }

  const totalTicketFare = Math.round(perPaxFare * paxCount * 100) / 100;
  const fees = computePlatformFees(totalTicketFare, settings);

  const encryptedPassengers = payload.passengers.map((p) => ({
    fullName: p.fullName,
    age: p.age,
    gender: p.gender,
    berthPreference: p.berthPreference || 'NO_PREFERENCE',
    foodPreference: p.foodPreference || 'NONE',
    idType: p.idType || 'NONE',
    idNumberEncrypted: p.idNumber ? encryptPII(p.idNumber) : '',
    idNumberMasked: p.idNumber ? maskIdNumber(p.idNumber) : '',
    bookingStatus: 'PENDING',
    currentStatus: 'PENDING',
  }));

  const booking = await Booking.create({
    bookingReference: generateReference('RPT'),
    idempotencyKey: idempotencyKey || undefined,
    userId: user._id,
    trainNumber: payload.trainNumber,
    trainName: payload.trainName,
    fromStation: payload.fromStation,
    toStation: payload.toStation,
    boardingStation: payload.boardingStation || payload.fromStation,
    journeyDate: payload.journeyDate,
    departureTime: payload.departureTime || '',
    arrivalTime: payload.arrivalTime || '',
    travelDuration: payload.travelDuration || '',
    travelClass: payload.travelClass,
    quota: payload.quota,
    passengers: encryptedPassengers,
    contactDetails: payload.contactDetails,
    fareBreakdown: {
      perPassengerTicketFare: perPaxFare,
      baseFare: fareData.baseFare * paxCount,
      reservationCharge: fareData.reservation * paxCount,
      superfastCharge: fareData.superfast * paxCount,
      cateringCharge: fareData.catering * paxCount,
      dynamicFare: fareData.dynamicFare * paxCount,
      tatkalCharge: fareData.tatkalFare * paxCount,
      ticketGst: fareData.gst * paxCount,
      totalTicketFare,
      ...fees,
      currency: 'INR',
    },
    availabilitySnapshot: {
      statusText: payload.availabilityText || 'CHECKED',
      checkedAt: new Date(),
    },
    tatkalWindow: {
      isTatkal: tatkalCheck.isTatkal,
      windowStatus: tatkalCheck.windowStatus,
      checkedAt: new Date(),
    },
    providerMode: getBookingProvider().getMode(),
    status: 'AWAITING_PAYMENT',
    statusHistory: [
      { status: 'AWAITING_PAYMENT', note: 'Booking draft created and fare locked', source: 'system' },
    ],
  });

  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'BOOKING_DRAFT_CREATED',
    resourceType: 'Booking',
    resourceId: booking._id,
    req,
    details: { bookingReference: booking.bookingReference, quota: booking.quota },
  });

  return { booking, deduplicated: false };
};

export const verifyPaymentAndExecuteBooking = async ({
  userId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  req,
}) => {
  const payment = await Payment.findOne({ razorpayOrderId, userId });
  if (!payment) throw new AppError('Payment order not found', 404, 'PAYMENT_NOT_FOUND');

  const bookingCheck = await Booking.findOne({ _id: payment.bookingId, userId });
  if (!bookingCheck) throw new AppError('Associated booking not found', 404, 'BOOKING_NOT_FOUND');

  // Idempotency: if payment already captured & booking already dispatched, return current state
  if (payment.status === 'CAPTURED' && bookingCheck.status !== 'AWAITING_PAYMENT') {
    return { booking: bookingCheck, payment, alreadyProcessed: true };
  }

  const signatureValid = paymentService.verifyRazorpaySignature({
    orderId: razorpayOrderId,
    paymentId: razorpayPaymentId,
    signature: razorpaySignature,
  });

  if (!signatureValid) {
    throw new AppError(
      'Payment signature verification failed. Transaction rejected.',
      400,
      'INVALID_PAYMENT_SIGNATURE'
    );
  }

  // Atomic transition claim prevents concurrent verify calls from submitting duplicate bookings
  const booking = await Booking.findOneAndUpdate(
    {
      _id: payment.bookingId,
      userId,
      status: { $in: ['AWAITING_PAYMENT', 'DRAFT', 'PAYMENT_VERIFIED'] },
    },
    {
      $set: { status: 'BOOKING_IN_PROGRESS' },
      $push: {
        statusHistory: [
          {
            status: 'PAYMENT_VERIFIED',
            note: `Razorpay payment ${razorpayPaymentId} verified`,
            source: 'razorpay',
          },
          {
            status: 'BOOKING_IN_PROGRESS',
            note: `Dispatched to ${getBookingProvider().getMode()} booking adapter`,
            source: 'booking_provider',
          },
        ],
      },
    },
    { new: true }
  );

  if (!booking) {
    const latestBooking = await Booking.findOne({ _id: payment.bookingId, userId });
    return { booking: latestBooking, payment, alreadyProcessed: true };
  }

  payment.razorpayPaymentId = razorpayPaymentId;
  payment.signatureVerified = true;
  payment.status = 'CAPTURED';
  payment.paidAt = payment.paidAt || new Date();
  await payment.save();

  await notifyUser({
    userId,
    type: 'PAYMENT',
    title: 'Payment Verified',
    message: `Payment of ₹${booking.fareBreakdown.totalPayable} received for booking ${booking.bookingReference}. Submitting authorized reservation...`,
    link: `/dashboard/bookings/${booking._id}`,
    sendEmailAlert: true,
  });

  // Step 8 & 9: Submit Authorized Booking Request through IBookingProviderAdapter
  const provider = getBookingProvider();
  const sanitizedPassengers = booking.passengers.map((p) => ({
    fullName: p.fullName,
    age: p.age,
    gender: p.gender,
    berthPreference: p.berthPreference,
    foodPreference: p.foodPreference,
    idType: p.idType,
    idNumberMasked: p.idNumberMasked,
  }));

  let providerResult;
  try {
    providerResult = await provider.submitBooking({
      bookingReference: booking.bookingReference,
      idempotencyKey: booking.idempotencyKey || String(booking._id),
      trainNumber: booking.trainNumber,
      fromStation: booking.fromStation.code,
      toStation: booking.toStation.code,
      journeyDate: booking.journeyDate,
      travelClass: booking.travelClass,
      quota: booking.quota,
      passengers: sanitizedPassengers,
      contactDetails: booking.contactDetails,
    });
  } catch (err) {
    providerResult = {
      providerReferenceId: '',
      pnr: '',
      status: 'FAILED',
      failureReason: err.message,
      passengers: booking.passengers,
    };
  }

  booking.providerReferenceId = providerResult.providerReferenceId || '';
  booking.pnr = providerResult.pnr || '';
  booking.chartStatus = providerResult.chartStatus || booking.chartStatus;
  if (Array.isArray(providerResult.passengers) && providerResult.passengers.length) {
    providerResult.passengers.forEach((rp, idx) => {
      if (booking.passengers[idx]) {
        booking.passengers[idx].bookingStatus = rp.bookingStatus || booking.passengers[idx].bookingStatus;
        booking.passengers[idx].currentStatus = rp.currentStatus || booking.passengers[idx].currentStatus;
        booking.passengers[idx].coach = rp.coach ?? booking.passengers[idx].coach;
        booking.passengers[idx].berthNo = rp.berthNo ?? booking.passengers[idx].berthNo;
        booking.passengers[idx].berthCode = rp.berthCode ?? booking.passengers[idx].berthCode;
      }
    });
  }

  if (providerResult.status === 'FAILED') {
    booking.status = 'FAILED';
    booking.failureReason = providerResult.failureReason || 'Reservation could not be completed';
    booking.statusHistory.push({
      status: 'FAILED',
      note: booking.failureReason,
      source: 'booking_provider',
    });
    await booking.save();

    // Automatic full refund on post-payment booking failure
    const refund = await paymentService.initiateRefund({
      payment,
      booking,
      amountPaise: payment.amountPaise,
      cancellationChargePaise: 0,
      reason: `Automatic refund: booking failed (${booking.failureReason})`,
      initiatedBy: 'SYSTEM_AUTO',
    });
    booking.status = 'REFUNDED';
    booking.statusHistory.push({
      status: 'REFUNDED',
      note: `Full automatic refund ${refund.refundReference} processed`,
      source: 'system',
    });
    await booking.save();

    emitToUser(userId, 'booking:status_updated', { bookingId: booking._id, status: booking.status });
    await notifyUser({
      userId,
      type: 'BOOKING',
      title: 'Booking Failed — Full Refund Processed',
      message: `Booking ${booking.bookingReference} failed (${booking.failureReason}). A full refund has been initiated.`,
      link: `/dashboard/bookings/${booking._id}`,
      sendEmailAlert: true,
    });

    return { booking, payment, refund };
  }

  booking.status = providerResult.status;
  booking.statusHistory.push({
    status: providerResult.status,
    note: providerResult.pnr ? `PNR ${providerResult.pnr} issued (${providerResult.status})` : 'Awaiting final provider response',
    source: 'booking_provider',
  });
  await booking.save();

  emitToUser(userId, 'booking:status_updated', {
    bookingId: booking._id,
    status: booking.status,
    pnr: booking.pnr,
  });

  await notifyUser({
    userId,
    type: 'BOOKING',
    title:
      booking.status === 'CONFIRMED'
        ? 'Ticket Confirmed!'
        : `Booking Status: ${booking.status}`,
    message: booking.pnr
      ? `Booking ${booking.bookingReference} (${booking.trainNumber}) status: ${booking.status}. PNR: ${booking.pnr}.`
      : `Booking ${booking.bookingReference} is ${booking.status}. We will alert you on update.`,
    link: `/dashboard/bookings/${booking._id}`,
    sendEmailAlert: true,
  });

  await recordAudit({
    actorId: userId,
    action: 'BOOKING_EXECUTED',
    resourceType: 'Booking',
    resourceId: booking._id,
    req,
    details: { status: booking.status, pnr: booking.pnr, mode: booking.providerMode },
  });

  return { booking, payment };
};

export const cancelUserBooking = async ({ bookingId, userId, reason = 'Cancelled by user', req }) => {
  const existing = await Booking.findOne({ _id: bookingId, userId });
  if (!existing) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');

  if (['CANCELLED', 'REFUNDED', 'FAILED'].includes(existing.status)) {
    throw new AppError(`Booking is already ${existing.status}`, 400, 'BOOKING_ALREADY_CLOSED');
  }

  if (existing.status === 'AWAITING_PAYMENT' || existing.status === 'DRAFT') {
    const unpaidCancelled = await Booking.findOneAndUpdate(
      { _id: bookingId, userId, status: { $in: ['AWAITING_PAYMENT', 'DRAFT'] } },
      {
        $set: { status: 'CANCELLED', cancelledAt: new Date() },
        $push: { statusHistory: { status: 'CANCELLED', note: reason, source: 'user' } },
      },
      { new: true }
    );
    if (!unpaidCancelled) {
      throw new AppError('Booking state changed during cancellation. Please refresh.', 409, 'BOOKING_STATE_CONFLICT');
    }
    return { booking: unpaidCancelled, refund: null, policyNote: 'Unpaid draft booking cancelled.' };
  }

  const { cancellationChargePaise, refundablePaise, policyNote } = calculateCancellationChargePaise({
    booking: existing,
  });

  // Atomically transition to CANCELLED so concurrent cancel requests cannot issue duplicate refunds
  const booking = await Booking.findOneAndUpdate(
    {
      _id: bookingId,
      userId,
      status: { $nin: ['CANCELLED', 'REFUNDED', 'FAILED', 'REFUND_INITIATED'] },
    },
    {
      $set: { status: 'CANCELLED', cancelledAt: new Date() },
      $push: {
        statusHistory: {
          status: 'CANCELLED',
          note: `${reason} — ${policyNote}`,
          source: 'user',
        },
      },
    },
    { new: true }
  );

  if (!booking) {
    throw new AppError('Booking has already been cancelled or closed', 409, 'BOOKING_ALREADY_CLOSED');
  }

  const provider = getBookingProvider();
  const cancelRes = await provider.cancelBooking({
    providerReferenceId: booking.providerReferenceId,
    pnr: booking.pnr,
    reason,
  });

  const payment = await Payment.findOne({ bookingId: booking._id, status: 'CAPTURED' });
  let refund = null;
  if (payment) {
    refund = await paymentService.initiateRefund({
      payment,
      booking,
      amountPaise: refundablePaise,
      cancellationChargePaise,
      reason: `${reason} (${policyNote})`,
      initiatedBy: 'USER',
      providerRefundRef: cancelRes.providerRefundRef || '',
    });
  }

  emitToUser(userId, 'booking:status_updated', { bookingId: booking._id, status: 'CANCELLED' });
  await recordAudit({
    actorId: userId,
    action: 'BOOKING_CANCELLED',
    resourceType: 'Booking',
    resourceId: booking._id,
    req,
    details: { refundablePaise, cancellationChargePaise },
  });

  return { booking, refund, policyNote };
};
