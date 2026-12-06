import { describe, it, expect, afterEach } from 'vitest';
import request from 'supertest';
import { app, createVerifiedAgent } from './helpers.js';
import { Booking } from '../src/models/Booking.js';
import { Payment } from '../src/models/Payment.js';
import { Refund } from '../src/models/Refund.js';
import { Session } from '../src/models/Session.js';
import { setRailkitSdkOverride } from '../src/integrations/railkit/railkitClient.js';

describe('Security, Validation & Concurrency Regression Suite', () => {
  afterEach(() => {
    setRailkitSdkOverride(null);
  });

  it('rejects requests immediately when an active session is revoked in DB', async () => {
    const { agent, user } = await createVerifiedAgent({ email: 'revoked-token@example.com' });

    const beforeRes = await agent.get('/api/v1/auth/me');
    expect(beforeRes.status).toBe(200);

    await Session.updateMany({ userId: user._id }, { isRevoked: true });

    const afterRes = await agent.get('/api/v1/auth/me');
    expect(afterRes.status).toBe(401);
    expect(afterRes.body.error.code).toBe('SESSION_REVOKED');
  });

  it('blocks ReDoS regex metacharacters and validates admin settings mutations', async () => {
    const { agent: adminAgent } = await createVerifiedAgent({
      email: 'sec-admin@example.com',
      role: 'admin',
    });

    const regexSearchRes = await adminAgent.get('/api/v1/admin/users?q=.*[(invalid');
    expect(regexSearchRes.status).toBe(200);

    const invalidTimeRes = await adminAgent.put('/api/v1/admin/settings').send({
      tatkalAcOpenTimeIST: 'invalid-time',
    });
    expect(invalidTimeRes.status).toBe(400);
    expect(invalidTimeRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('validates PNR and trainNumber route params strictly', async () => {
    const badPnr = await request(app).get('/api/v1/rail/pnr/abc');
    expect(badPnr.status).toBe(400);
    expect(badPnr.body.error.code).toBe('VALIDATION_ERROR');

    const badTrain = await request(app).get('/api/v1/rail/trains/12A/info');
    expect(badTrain.status).toBe(400);
    expect(badTrain.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('prevents attaching another user bookingId to a support ticket', async () => {
    const { user: owner } = await createVerifiedAgent({ email: 'owner-book@example.com' });
    const { agent: attackerAgent } = await createVerifiedAgent({ email: 'attacker@example.com' });

    const foreignBooking = await Booking.create({
      bookingReference: 'RPT-FOREIGN-001',
      userId: owner._id,
      trainNumber: '12951',
      trainName: 'Rajdhani Express',
      fromStation: { code: 'NDLS', name: 'New Delhi' },
      toStation: { code: 'BCT', name: 'Mumbai Central' },
      journeyDate: '2026-12-10',
      travelClass: '3A',
      quota: 'GN',
      passengers: [{ fullName: 'Owner Pax', age: 30, gender: 'M' }],
      contactDetails: { email: 'owner-book@example.com', phone: '9876543210' },
      fareBreakdown: {
        perPassengerTicketFare: 1500,
        totalTicketFare: 1500,
        platformServiceFee: 40,
        platformFeeGst: 7.2,
        totalPayable: 1547.2,
      },
      providerMode: 'sandbox',
      status: 'CONFIRMED',
      pnr: '0009998887',
    });

    const res = await attackerAgent.post('/api/v1/support/tickets').send({
      subject: 'Attempting cross-user link',
      category: 'BOOKING',
      priority: 'MEDIUM',
      bookingId: String(foreignBooking._id),
      message: 'Trying to access foreign PNR via ticket.',
    });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_BOOKING_REF');
  });

  it('prevents duplicate cancellation/refund race on parallel cancel requests', async () => {
    const { agent, user } = await createVerifiedAgent({ email: 'race-cancel@example.com' });
    const booking = await Booking.create({
      bookingReference: 'RPT-RACE-001',
      userId: user._id,
      trainNumber: '12951',
      trainName: 'Rajdhani Express',
      fromStation: { code: 'NDLS', name: 'New Delhi' },
      toStation: { code: 'BCT', name: 'Mumbai Central' },
      journeyDate: '2026-12-10',
      travelClass: '3A',
      quota: 'GN',
      passengers: [{ fullName: 'Race Pax', age: 32, gender: 'M' }],
      contactDetails: { email: 'race-cancel@example.com', phone: '9876543210' },
      fareBreakdown: {
        perPassengerTicketFare: 1800,
        totalTicketFare: 1800,
        platformServiceFee: 40,
        platformFeeGst: 7.2,
        totalPayable: 1847.2,
      },
      providerMode: 'sandbox',
      providerReferenceId: 'SBX-RACE-001',
      status: 'CONFIRMED',
      pnr: '0001234567',
    });

    await Payment.create({
      bookingId: booking._id,
      userId: user._id,
      receiptNumber: 'RCPT-RACE-001',
      razorpayOrderId: 'order_sbx_race001',
      razorpayPaymentId: 'pay_sbx_race001',
      amountPaise: 184720,
      status: 'CAPTURED',
      signatureVerified: true,
    });

    const [r1, r2] = await Promise.all([
      agent.post(`/api/v1/bookings/${booking._id}/cancel`).send({ reason: 'First cancel' }),
      agent.post(`/api/v1/bookings/${booking._id}/cancel`).send({ reason: 'Duplicate cancel' }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses[0]).toBe(200);
    expect([400, 409]).toContain(statuses[1]);
    expect(await Refund.countDocuments({ bookingId: booking._id })).toBe(1);
  });
});
