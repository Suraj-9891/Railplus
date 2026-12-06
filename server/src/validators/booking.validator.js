import { z } from 'zod';

const passengerItemSchema = z.object({
  fullName: z.string().trim().min(2).max(60),
  age: z.coerce.number().int().min(1).max(125),
  gender: z.enum(['M', 'F', 'T']),
  berthPreference: z
    .enum(['NO_PREFERENCE', 'LB', 'MB', 'UB', 'SL', 'SU', 'WS', 'AS'])
    .default('NO_PREFERENCE'),
  foodPreference: z.enum(['NONE', 'VEG', 'NON_VEG', 'NO_FOOD']).default('NONE'),
  idType: z
    .enum(['NONE', 'AADHAAR_LAST4', 'PASSPORT', 'PAN', 'VOTER_ID', 'DRIVING_LICENSE'])
    .default('NONE'),
  idNumber: z.string().trim().max(32).optional().or(z.literal('')),
});

export const createDraftBookingSchema = z.object({
  trainNumber: z.string().trim().regex(/^\d{5}$/, 'Valid 5-digit train number required'),
  trainName: z.string().trim().min(2).max(120),
  fromStation: z.object({
    code: z.string().trim().min(1).max(5).toUpperCase(),
    name: z.string().trim().min(1).max(100),
  }),
  toStation: z.object({
    code: z.string().trim().min(1).max(5).toUpperCase(),
    name: z.string().trim().min(1).max(100),
  }),
  boardingStation: z
    .object({
      code: z.string().trim().min(1).max(5).toUpperCase(),
      name: z.string().trim().min(1).max(100),
    })
    .optional(),
  journeyDate: z.string().trim().min(8),
  departureTime: z.string().trim().optional().default(''),
  arrivalTime: z.string().trim().optional().default(''),
  travelDuration: z.string().trim().optional().default(''),
  travelClass: z.enum(['1A', '2A', '3A', '3E', 'CC', 'EC', 'SL', '2S']),
  quota: z.enum(['GN', 'TQ', 'LD', 'SS', 'PT']),
  passengers: z.array(passengerItemSchema).min(1).max(6),
  contactDetails: z.object({
    email: z.string().trim().email().toLowerCase(),
    phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Valid 10-digit Indian mobile number required'),
  }),
  availabilityText: z.string().trim().optional().default(''),
  allowPreDraft: z.boolean().optional().default(false),
  fallbackUnitFare: z.number().nonnegative().optional().default(0),
});

export const createPaymentOrderSchema = z.object({
  bookingId: z.string().trim().min(12),
});

export const verifyPaymentSchema = z.object({
  razorpayOrderId: z.string().trim().min(5),
  razorpayPaymentId: z.string().trim().min(5),
  razorpaySignature: z.string().trim().min(10),
});

export const markPaymentFailedSchema = z.object({
  razorpayOrderId: z.string().trim().min(5),
  code: z.string().trim().optional(),
  description: z.string().trim().optional(),
});
