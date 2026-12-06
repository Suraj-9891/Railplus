import { SystemSetting } from '../models/SystemSetting.js';
import { getISTNow, parseCalendarDateUTC } from '../utils/dateHelpers.js';
import { AppError } from '../utils/AppError.js';

const AC_CLASSES = new Set(['1A', '2A', '3A', '3E', 'CC', 'EC', 'EA', 'FC', 'VC', 'VA']);
const NON_AC_CLASSES = new Set(['SL', '2S', 'VS', 'CH', 'HS']);

export const isAcClass = (travelClass) => AC_CLASSES.has(String(travelClass || '').toUpperCase());

export const evaluateTatkalWindow = async ({ journeyDate, travelClass, quota, now = new Date() }) => {
  const q = String(quota || 'GN').toUpperCase();
  const c = String(travelClass || '3A').toUpperCase();
  const settings = await SystemSetting.getGlobal();

  if (q !== 'TQ' && q !== 'PT') {
    return {
      isTatkal: false,
      eligible: true,
      windowStatus: 'OPEN_NON_TATKAL',
      maxPassengers: 6,
      ruleSummary: 'General / Special quota booking open per advance reservation period.',
    };
  }

  const journeyUTC = parseCalendarDateUTC(journeyDate);
  if (!journeyUTC) {
    throw new AppError('Invalid journey date format. Use DD-MM-YYYY or YYYY-MM-DD.', 400, 'INVALID_DATE');
  }

  const ist = getISTNow(now);
  const todayUTC = new Date(Date.UTC(ist.year, ist.month - 1, ist.day));
  const diffDays = Math.round((journeyUTC.getTime() - todayUTC.getTime()) / (24 * 60 * 60 * 1000));

  const acFlag = isAcClass(c);
  const openTimeStr = acFlag ? settings.tatkalAcOpenTimeIST : settings.tatkalNonAcOpenTimeIST;
  const [openHr, openMin] = openTimeStr.split(':').map(Number);

  // Tatkal opens 1 day prior to journey date at 10:00 IST (AC) / 11:00 IST (Non-AC)
  if (diffDays > 1) {
    return {
      isTatkal: true,
      eligible: false,
      windowStatus: 'NOT_OPEN_YET',
      opensAtIST: `${openTimeStr} IST on day prior to journey`,
      classCategory: acFlag ? 'AC' : NON_AC_CLASSES.has(c) ? 'NON_AC' : 'SPECIAL',
      maxPassengers: settings.maxTatkalPassengers,
      ruleSummary: `Tatkal for ${acFlag ? 'AC' : 'Non-AC'} classes opens 1 day before journey at ${openTimeStr} IST. Maximum ${settings.maxTatkalPassengers} passengers per PNR.`,
    };
  }

  if (diffDays < 0) {
    return {
      isTatkal: true,
      eligible: false,
      windowStatus: 'CLOSED_PAST_DATE',
      maxPassengers: settings.maxTatkalPassengers,
      ruleSummary: 'Journey date is in the past.',
    };
  }

  const currentMinutes = ist.hours * 60 + ist.minutes;
  const openMinutes = openHr * 60 + openMin;

  if (diffDays === 1 && currentMinutes < openMinutes) {
    const minutesRemaining = openMinutes - currentMinutes;
    return {
      isTatkal: true,
      eligible: false,
      windowStatus: 'COUNTDOWN_TODAY',
      opensAtIST: `${openTimeStr} IST`,
      minutesUntilOpen: minutesRemaining,
      classCategory: acFlag ? 'AC' : 'NON_AC',
      maxPassengers: settings.maxTatkalPassengers,
      ruleSummary: `Tatkal ${acFlag ? 'AC' : 'Non-AC'} window opens today at ${openTimeStr} IST (${minutesRemaining} min remaining).`,
    };
  }

  return {
    isTatkal: true,
    eligible: true,
    windowStatus: 'OPEN',
    opensAtIST: `${openTimeStr} IST`,
    classCategory: acFlag ? 'AC' : 'NON_AC',
    maxPassengers: settings.maxTatkalPassengers,
    ruleSummary: `Tatkal booking window is active. Confirmed Tatkal tickets are non-refundable on voluntary cancellation.`,
  };
};

export const calculateCancellationChargePaise = ({ booking }) => {
  const totalTicketPaise = Math.round((booking.fareBreakdown?.totalTicketFare || 0) * 100);
  const passengerCount = booking.passengers?.length || 1;
  const isConfirmedTatkal = booking.quota === 'TQ' && booking.status === 'CONFIRMED';

  // Official Indian Railways rule: Confirmed Tatkal tickets carry zero voluntary refund
  if (isConfirmedTatkal) {
    return {
      cancellationChargePaise: totalTicketPaise,
      refundablePaise: 0,
      policyNote: 'Per Indian Railways policy, no refund is granted on cancellation of confirmed Tatkal tickets.',
    };
  }

  // RAC / WL / Waitlisted Tatkal: standard clerkage ₹60 per passenger
  if (booking.status === 'WAITLISTED' || booking.status === 'RAC') {
    const clerkage = Math.min(totalTicketPaise, passengerCount * 60 * 100);
    return {
      cancellationChargePaise: clerkage,
      refundablePaise: Math.max(0, totalTicketPaise - clerkage),
      policyNote: 'Standard clerkage of ₹60 per passenger applied for RAC/Waitlisted cancellation.',
    };
  }

  // Confirmed General/Other ticket flat minimum per class
  const flatPerPaxMap = { '1A': 240, EC: 240, '2A': 200, '3A': 180, '3E': 180, CC: 180, SL: 120, '2S': 60 };
  const flatRupees = flatPerPaxMap[booking.travelClass] || 180;
  const chargePaise = Math.min(totalTicketPaise, passengerCount * flatRupees * 100);
  return {
    cancellationChargePaise: chargePaise,
    refundablePaise: Math.max(0, totalTicketPaise - chargePaise),
    policyNote: `Standard cancellation charge of ₹${flatRupees} per passenger applied (platform service fees are non-refundable).`,
  };
};
