import { z } from 'zod';

export const passengerSchema = z.object({
  fullName: z.string().trim().min(2, 'Passenger name must be at least 2 characters').max(60),
  age: z.coerce.number().int().min(1, 'Age must be at least 1').max(125),
  gender: z.enum(['M', 'F', 'T']),
  berthPreference: z
    .enum(['NO_PREFERENCE', 'LB', 'MB', 'UB', 'SL', 'SU', 'WS', 'AS'])
    .default('NO_PREFERENCE'),
  foodPreference: z.enum(['NONE', 'VEG', 'NON_VEG', 'NO_FOOD']).default('NONE'),
  nationality: z.string().trim().length(2).toUpperCase().default('IN'),
  idType: z
    .enum(['NONE', 'AADHAAR_LAST4', 'PASSPORT', 'PAN', 'VOTER_ID', 'DRIVING_LICENSE'])
    .default('NONE'),
  idNumber: z.string().trim().max(32).optional().or(z.literal('')),
});

export const savedRouteSchema = z.object({
  label: z.string().trim().max(60).optional().default(''),
  fromStation: z.object({
    code: z.string().trim().min(1).max(6).toUpperCase(),
    name: z.string().trim().min(1).max(100),
  }),
  toStation: z.object({
    code: z.string().trim().min(1).max(6).toUpperCase(),
    name: z.string().trim().min(1).max(100),
  }),
  preferredClass: z.string().trim().max(5).toUpperCase().default('3A'),
  preferredQuota: z.string().trim().max(5).toUpperCase().default('TQ'),
});
