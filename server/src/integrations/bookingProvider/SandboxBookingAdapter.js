import crypto from 'crypto';
import { BookingProviderInterface } from './BookingProviderInterface.js';
import { generateReference } from '../../utils/crypto.js';

/**
 * Gated QA/Local Development Sandbox Adapter.
 * Strictly active ONLY when BOOKING_PROVIDER_MODE=sandbox.
 * Issues clearly marked sandbox references (never masquerading as real IRCTC PNRs).
 */
export class SandboxBookingAdapter extends BookingProviderInterface {
  getMode() {
    return 'sandbox';
  }

  async submitBooking(payload) {
    const names = (payload.passengers || []).map((p) => String(p.fullName || '').toUpperCase());
    const joined = names.join(' ');

    if (joined.includes('SIM_FAIL')) {
      return {
        providerReferenceId: generateReference('SBX'),
        pnr: '',
        status: 'FAILED',
        chartStatus: 'Not Applicable',
        passengers: payload.passengers,
        failureReason: 'Sandbox simulation: Quota seats exhausted during partner dispatch.',
      };
    }

    if (joined.includes('SIM_PENDING')) {
      return {
        providerReferenceId: generateReference('SBX'),
        pnr: '',
        status: 'BOOKING_IN_PROGRESS',
        chartStatus: 'Chart Not Prepared',
        passengers: payload.passengers.map((p) => ({
          ...p,
          bookingStatus: 'PENDING',
          currentStatus: 'PENDING',
        })),
      };
    }

    // Generate deterministic 10-digit sandbox PNR starting with 000 so it is unmistakably sandbox
    const pnrSuffix = String(crypto.randomInt(1000000, 9999999));
    const sandboxPnr = `000${pnrSuffix}`;
    const isWL = joined.includes('SIM_WL');
    const isRAC = joined.includes('SIM_RAC');

    const coachMap = { '1A': 'H1', '2A': 'A1', '3A': 'B2', '3E': 'M1', SL: 'S4', CC: 'C1', '2S': 'D2' };
    const coach = coachMap[payload.travelClass] || 'B1';
    const berthPool = ['LB', 'MB', 'UB', 'SL', 'SU'];

    const passengers = (payload.passengers || []).map((p, idx) => {
      if (isWL) {
        const wlTag = payload.quota === 'TQ' ? `TQWL/${idx + 4}` : `WL/${idx + 8}`;
        return {
          ...p,
          bookingStatus: wlTag,
          currentStatus: wlTag,
          coach: '',
          berthNo: '',
          berthCode: '',
        };
      }
      if (isRAC) {
        const racTag = `RAC/${idx + 2}`;
        return {
          ...p,
          bookingStatus: racTag,
          currentStatus: racTag,
          coach: '',
          berthNo: '',
          berthCode: 'SL',
        };
      }
      const berthNo = String(15 + idx * 3);
      const berthCode =
        p.berthPreference && p.berthPreference !== 'NO_PREFERENCE'
          ? p.berthPreference
          : berthPool[idx % berthPool.length];
      return {
        ...p,
        bookingStatus: `CNF/${coach}/${berthNo}/${berthCode}`,
        currentStatus: `CNF/${coach}/${berthNo}/${berthCode}`,
        coach,
        berthNo,
        berthCode,
      };
    });

    return {
      providerReferenceId: generateReference('SBX'),
      pnr: sandboxPnr,
      status: isWL ? 'WAITLISTED' : isRAC ? 'RAC' : 'CONFIRMED',
      chartStatus: 'Chart Not Prepared (Sandbox)',
      passengers,
    };
  }

  async getBookingStatus(providerReferenceId, pnr) {
    return {
      providerReferenceId,
      pnr,
      status: 'CONFIRMED',
      chartStatus: 'Chart Not Prepared (Sandbox)',
    };
  }

  async getTicketDetails(providerReferenceId, pnr) {
    return {
      providerReferenceId,
      pnr,
      isSandbox: true,
      disclaimer: 'SANDBOX TEST TICKET - NOT VALID FOR RAIL TRAVEL',
    };
  }

  async cancelBooking({ providerReferenceId }) {
    return {
      providerReferenceId,
      cancelled: true,
      providerRefundRef: generateReference('SBXREF'),
      status: 'CANCELLED',
    };
  }

  async getRefundStatus(providerRefundRef) {
    return {
      providerRefundRef,
      status: 'PROCESSED',
    };
  }

  async healthCheck() {
    return {
      mode: this.getMode(),
      configured: true,
      healthy: true,
      note: 'Sandbox adapter active (QA/dev testing only - clearly badged in UI)',
    };
  }
}
