import crypto from 'crypto';
import { BookingProviderInterface } from './BookingProviderInterface.js';
import { env } from '../../config/env.js';
import { APILog } from '../../models/APILog.js';
import { AppError } from '../../utils/AppError.js';

/**
 * Production REST Adapter for an Authorized IRCTC B2B PSP / Railway Partner API.
 * Never fabricates confirmations; requires valid partner URL & credentials.
 */
export class AuthorizedPartnerAdapter extends BookingProviderInterface {
  getMode() {
    return 'authorized_partner';
  }

  ensureConfigured() {
    if (
      !env.bookingProviderBaseUrl ||
      !env.bookingProviderApiKey ||
      env.bookingProviderApiKey.includes('your_authorized_partner')
    ) {
      throw new AppError(
        'Authorized railway booking partner credentials are not configured. Configure BOOKING_PROVIDER_BASE_URL and BOOKING_PROVIDER_API_KEY, or switch BOOKING_PROVIDER_MODE=sandbox for local QA.',
        503,
        'PROVIDER_NOT_CONFIGURED'
      );
    }
  }

  async request(path, method = 'POST', body = null, idempotencyKey = '') {
    this.ensureConfigured();
    const start = Date.now();
    const payloadStr = body ? JSON.stringify(body) : '';
    const signature = env.bookingProviderSecret
      ? crypto.createHmac('sha256', env.bookingProviderSecret).update(payloadStr).digest('hex')
      : '';

    try {
      const response = await fetch(`${env.bookingProviderBaseUrl}${path}`, {
        method,
        signal: AbortSignal.timeout(15000),
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': env.bookingProviderApiKey,
          ...(signature ? { 'x-partner-signature': signature } : {}),
          ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        },
        body: body ? payloadStr : undefined,
      });

      const data = await response.json().catch(() => ({}));
      await APILog.create({
        provider: 'booking_provider',
        endpoint: path,
        method,
        statusCode: response.status,
        latencyMs: Date.now() - start,
        success: response.ok,
        errorMessage: response.ok ? '' : data?.message || 'Partner request failed',
      }).catch(() => {});

      if (!response.ok) {
        throw new AppError(
          data?.message || 'Authorized booking partner rejected request',
          response.status,
          data?.code || 'PARTNER_BOOKING_ERROR'
        );
      }
      return data;
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        `Authorized booking partner unreachable: ${err.message}`,
        502,
        'PARTNER_UNREACHABLE'
      );
    }
  }

  async submitBooking(payload) {
    return this.request('/bookings', 'POST', payload, payload.idempotencyKey);
  }

  async getBookingStatus(providerReferenceId) {
    return this.request(`/bookings/${providerReferenceId}/status`, 'GET');
  }

  async getTicketDetails(providerReferenceId) {
    return this.request(`/bookings/${providerReferenceId}/ticket`, 'GET');
  }

  async cancelBooking(payload) {
    return this.request(`/bookings/${payload.providerReferenceId}/cancel`, 'POST', payload);
  }

  async getRefundStatus(providerRefundRef) {
    return this.request(`/refunds/${providerRefundRef}`, 'GET');
  }

  async healthCheck() {
    const configured = Boolean(
      env.bookingProviderBaseUrl &&
        env.bookingProviderApiKey &&
        !env.bookingProviderApiKey.includes('your_authorized_partner')
    );
    return {
      mode: this.getMode(),
      configured,
      healthy: configured,
      note: configured
        ? 'Authorized B2B partner endpoint configured'
        : 'Awaiting authorized IRCTC B2B partner credentials',
    };
  }
}
