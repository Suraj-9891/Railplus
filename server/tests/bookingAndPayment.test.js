import crypto from 'crypto';
import { describe, it, expect, afterEach, vi } from 'vitest';
import request from 'supertest';
import { app, createVerifiedAgent } from './helpers.js';
import { setRailkitSdkOverride } from '../src/integrations/railkit/railkitClient.js';
import { evaluateTatkalWindow } from '../src/services/tatkalRules.service.js';
import { Booking } from '../src/models/Booking.js';
import { Refund } from '../src/models/Refund.js';

const signSandboxPayment = (orderId, paymentId) =>
  crypto
    .createHmac('sha256', 'sandbox_razorpay_secret')
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

describe('Tatkal Rules, Booking Workflow, Razorpay Verification & Edge Cases', () => {
  afterEach(() => {
    setRailkitSdkOverride(null);
  });

  it('enforces official Tatkal 10:00 AM AC and 11:00 AM Non-AC IST windows', async () => {
    // 09:30 AM IST on 2026-12-05 (04:00 UTC) for journey 2026-12-06
    const morningBeforeOpen = new Date('2026-12-05T04:00:00Z');
    const acEarly = await evaluateTatkalWindow({
      journeyDate: '2026-12-06',
      travelClass: '3A',
      quota: 'TQ',
      now: morningBeforeOpen,
    });
    expect(acEarly.eligible).toBe(false);
    expect(acEarly.windowStatus).toBe('COUNTDOWN_TODAY');

    // 10:15 AM IST (04:45 UTC): AC open, Non-AC still closed
    const afterAcOpen = new Date('2026-12-05T04:45:00Z');
    const acOpen = await evaluateTatkalWindow({
      journeyDate: '2026-12-06',
      travelClass: '3A',
      quota: 'TQ',
      now: afterAcOpen,
    });
    expect(acOpen.eligible).toBe(true);

    const nonAcClosed = await evaluateTatkalWindow({
      journeyDate: '2026-12-06',
      travelClass: 'SL',
      quota: 'TQ',
      now: afterAcOpen,
    });
    expect(nonAcClosed.eligible).toBe(false);
  });

  it('executes end-to-end idempotent booking, encrypts PII, verifies Razorpay signature, and handles duplicate verify', async () => {
    const { agent } = await createVerifiedAgent({ email: 'booker@example.com' });

    setRailkitSdkOverride({
      configure: vi.fn(),
      fareLookup: vi.fn().mockResolvedValue({
        success: true,
        data: { baseFare: 1500, reservation: 40, superfast: 45, tatkalFare: 400, totalFare: 2000 },
      }),
    });

    const payload = {
      trainNumber: '12951',
      trainName: 'MUMBAI RAJDHANI',
      fromStation: { code: 'NDLS', name: 'NEW DELHI' },
      toStation: { code: 'BCT', name: 'MUMBAI CENTRAL' },
      journeyDate: '2026-12-06',
      travelClass: '3A',
      quota: 'TQ',
      allowPreDraft: true,
      passengers: [
        {
          fullName: 'Rohan Verma',
          age: 29,
          gender: 'M',
          berthPreference: 'LB',
          idType: 'PAN',
          idNumber: 'ABCDE1234F',
        },
      ],
      contactDetails: { email: 'booker@example.com', phone: '9876543210' },
    };

    // Idempotent draft creation
    const draft1 = await agent
      .post('/api/v1/bookings/draft')
      .set('Idempotency-Key', 'idem-draft-1')
      .send(payload);
    expect(draft1.status).toBe(201);
    expect(draft1.body.data.booking.passengers[0].idNumberMasked).toBe('******234F');
    expect(draft1.body.data.booking.passengers[0].idNumberEncrypted).toBeUndefined();

    const draft2 = await agent
      .post('/api/v1/bookings/draft')
      .set('Idempotency-Key', 'idem-draft-1')
      .send(payload);
    expect(draft2.status).toBe(200);
    expect(draft2.body.data.deduplicated).toBe(true);

    const bookingId = draft1.body.data.booking._id;

    // Create Razorpay order
    const orderRes = await agent.post('/api/v1/payments/order').send({ bookingId });
    expect(orderRes.status).toBe(201);
    const orderId = orderRes.body.data.payment.razorpayOrderId;

    // Tampered signature must be rejected
    const badVerify = await agent.post('/api/v1/payments/verify').send({
      razorpayOrderId: orderId,
      razorpayPaymentId: 'pay_test_1',
      razorpaySignature: 'tampered_signature_hex',
    });
    expect(badVerify.status).toBe(400);

    // Valid signature executes sandbox booking
    const sig = signSandboxPayment(orderId, 'pay_test_1');
    const goodVerify = await agent.post('/api/v1/payments/verify').send({
      razorpayOrderId: orderId,
      razorpayPaymentId: 'pay_test_1',
      razorpaySignature: sig,
    });
    expect(goodVerify.status).toBe(200);
    expect(goodVerify.body.data.booking.status).toBe('CONFIRMED');
    expect(goodVerify.body.data.booking.pnr).toMatch(/^000\d{7}$/);

    // Duplicate verification returns idempotent success
    const dupVerify = await agent.post('/api/v1/payments/verify').send({
      razorpayOrderId: orderId,
      razorpayPaymentId: 'pay_test_1',
      razorpaySignature: sig,
    });
    expect(dupVerify.status).toBe(200);
    expect(dupVerify.body.data.alreadyProcessed).toBe(true);
  });

  it('automatically refunds full payment when authorized booking fails post-payment', async () => {
    const { agent } = await createVerifiedAgent({ email: 'failflow@example.com' });

    const draftRes = await agent.post('/api/v1/bookings/draft').send({
      trainNumber: '12951',
      trainName: 'MUMBAI RAJDHANI',
      fromStation: { code: 'NDLS', name: 'NEW DELHI' },
      toStation: { code: 'BCT', name: 'MUMBAI CENTRAL' },
      journeyDate: '2026-12-06',
      travelClass: '3A',
      quota: 'TQ',
      allowPreDraft: true,
      fallbackUnitFare: 1800,
      passengers: [{ fullName: 'SIM_FAIL Passenger', age: 32, gender: 'F' }],
      contactDetails: { email: 'failflow@example.com', phone: '9876543210' },
    });
    expect(draftRes.status).toBe(201);

    const orderRes = await agent
      .post('/api/v1/payments/order')
      .send({ bookingId: draftRes.body.data.booking._id });
    const orderId = orderRes.body.data.payment.razorpayOrderId;
    const sig = signSandboxPayment(orderId, 'pay_fail_case');

    const verifyRes = await agent.post('/api/v1/payments/verify').send({
      razorpayOrderId: orderId,
      razorpayPaymentId: 'pay_fail_case',
      razorpaySignature: sig,
    });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.booking.status).toBe('REFUNDED');
    expect(verifyRes.body.data.refund.status).toBe('PROCESSED');

    const refunds = await Refund.find({ bookingId: draftRes.body.data.booking._id });
    expect(refunds.length).toBe(1);
  });

  it('rejects more than 4 passengers in Tatkal quota and rejects admin booking forgery', async () => {
    const { agent: cust } = await createVerifiedAgent({ email: 'paxlimit@example.com' });
    const fivePax = Array.from({ length: 5 }, (_, i) => ({
      fullName: `Passenger ${i + 1}`,
      age: 25,
      gender: 'M',
    }));

    const res = await cust.post('/api/v1/bookings/draft').send({
      trainNumber: '12951',
      trainName: 'MUMBAI RAJDHANI',
      fromStation: { code: 'NDLS', name: 'NEW DELHI' },
      toStation: { code: 'BCT', name: 'MUMBAI CENTRAL' },
      journeyDate: '2026-12-06',
      travelClass: '3A',
      quota: 'TQ',
      allowPreDraft: true,
      fallbackUnitFare: 1500,
      passengers: fivePax,
      contactDetails: { email: 'paxlimit@example.com', phone: '9876543210' },
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('TATKAL_PASSENGER_LIMIT');

    const { agent: admin } = await createVerifiedAgent({
      email: 'adminforge@example.com',
      role: 'admin',
    });
    const fakeId = new Booking()._id;
    const forgeRes = await admin.patch(`/api/v1/admin/bookings/${fakeId}/confirm`).send({});
    expect(forgeRes.status).toBe(403);
    expect(forgeRes.body.error.code).toBe('CONFIRMATION_FORGE_PROHIBITED');
  });

  it('verifies Razorpay webhook HMAC signatures', async () => {
    const payload = JSON.stringify({
      event: 'payment.captured',
      created_at: 1700000000,
      payload: { payment: { entity: { id: 'pay_wh_1', order_id: 'order_missing', method: 'upi' } } },
    });

    const badWh = await request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'bad_sig')
      .send(payload);
    expect(badWh.status).toBe(400);

    const goodSig = crypto
      .createHmac('sha256', 'sandbox_webhook_secret')
      .update(payload)
      .digest('hex');

    const goodWh = await request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', goodSig)
      .send(payload);
    expect(goodWh.status).toBe(200);
    expect(goodWh.body.data.received).toBe(true);
  });
});
