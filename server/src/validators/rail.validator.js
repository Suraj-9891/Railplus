import { z } from 'zod';

export const stationQuerySchema = z.object({
  q: z.string().trim().min(2, 'Type at least 2 characters to search stations'),
});

export const trainSearchSchema = z.object({
  from: z.string().trim().min(1).max(5).toUpperCase(),
  to: z.string().trim().min(1).max(5).toUpperCase(),
  date: z.string().trim().optional(),
  travelClass: z.string().trim().max(5).toUpperCase().optional(),
  quota: z.string().trim().max(5).toUpperCase().optional(),
});

export const availabilityQuerySchema = z.object({
  trainNo: z.string().trim().regex(/^\d{5}$/, '5-digit train number required'),
  from: z.string().trim().min(1).max(5).toUpperCase(),
  to: z.string().trim().min(1).max(5).toUpperCase(),
  date: z.string().trim().min(8),
  coach: z.enum(['2S', 'SL', '3A', '3E', '2A', '1A', 'CC', 'EC']).default('3A'),
  quota: z.enum(['GN', 'LD', 'SS', 'TQ', 'PT']).default('TQ'),
});

export const stationParamSchema = z.object({
  code: z.string().trim().min(1).max(6).toUpperCase(),
});

export const trainNumberParamSchema = z.object({
  trainNumber: z.string().trim().regex(/^\d{5}$/, '5-digit train number required'),
});

export const pnrParamSchema = z.object({
  pnr: z.string().trim().regex(/^\d{10}$/, 'PNR number must be exactly 10 digits'),
});

export const fareQuerySchema = z.object({
  trainNo: z.string().trim().regex(/^\d{5}$/, '5-digit train number required'),
  from: z.string().trim().min(1).max(5).toUpperCase(),
  to: z.string().trim().min(1).max(5).toUpperCase(),
  date: z.string().trim().min(8),
  travelClass: z.string().trim().min(2).max(4).toUpperCase(),
  quota: z.string().trim().min(2).max(4).toUpperCase(),
});

export const tatkalWindowQuerySchema = z.object({
  journeyDate: z.string().trim().min(8),
  travelClass: z.string().trim().min(2).max(4).toUpperCase().default('3A'),
  quota: z.string().trim().min(2).max(4).toUpperCase().default('TQ'),
});
