/**
 * Contract for Authorized Railway Booking Provider Adapters.
 *
 * RailKit (`api.railkit.in`) is strictly a read-only Indian Railways data SDK
 * and does not support IRCTC reservation/issuance, cancellation, or refunds.
 * Any transactional railway operation MUST go through an implementation of this
 * adapter interface backed by a licensed IRCTC B2B PSP (or gated sandbox for QA).
 */
export class BookingProviderInterface {
  /** @returns {string} */
  getMode() {
    throw new Error('Not implemented');
  }

  /**
   * Submit an authorized booking request after payment verification.
   * @param {Object} _payload
   * @returns {Promise<{
   *   providerReferenceId: string,
   *   pnr: string,
   *   status: 'CONFIRMED'|'RAC'|'WAITLISTED'|'PARTIALLY_CONFIRMED'|'BOOKING_IN_PROGRESS'|'FAILED',
   *   chartStatus: string,
   *   passengers: Array<Object>,
   *   failureReason?: string
   * }>}
   */
  async submitBooking(_payload) {
    throw new Error('Not implemented');
  }

  async getBookingStatus(_providerReferenceId, _pnr) {
    throw new Error('Not implemented');
  }

  async getTicketDetails(_providerReferenceId, _pnr) {
    throw new Error('Not implemented');
  }

  async cancelBooking(_payload) {
    throw new Error('Not implemented');
  }

  async getRefundStatus(_providerRefundRef) {
    throw new Error('Not implemented');
  }

  async healthCheck() {
    throw new Error('Not implemented');
  }
}
