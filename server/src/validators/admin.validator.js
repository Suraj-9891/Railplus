import { z } from 'zod';

const time24hRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const updateUserAccessSchema = z
  .object({
    role: z.enum(['customer', 'support_agent', 'admin']).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => data.role !== undefined || data.isActive !== undefined, {
    message: 'At least one field (role or isActive) must be supplied',
  });

export const adminRefundSchema = z.object({
  amountPaise: z.coerce.number().int().positive('Refund amount must be positive').optional(),
  reason: z.string().trim().min(3).max(300).optional(),
});

export const updateTicketStatusSchema = z
  .object({
    status: z.enum(['OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'RESOLVED', 'CLOSED']).optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  })
  .refine((data) => data.status !== undefined || data.priority !== undefined, {
    message: 'Status or priority is required',
  });

export const broadcastSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(120),
  message: z.string().trim().min(3, 'Message is required').max(2000),
  targetUserId: z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid target user identifier')
    .optional(),
  sendEmailAlert: z.boolean().optional().default(false),
});

export const updateSettingsSchema = z.object({
  platformServiceFeeFlat: z.coerce.number().min(0).max(2000).optional(),
  platformServiceFeePercent: z.coerce.number().min(0).max(25).optional(),
  platformFeeGstPercent: z.coerce.number().min(0).max(28).optional(),
  tatkalAcOpenTimeIST: z.string().trim().regex(time24hRegex, 'Use HH:MM 24h IST format').optional(),
  tatkalNonAcOpenTimeIST: z.string().trim().regex(time24hRegex, 'Use HH:MM 24h IST format').optional(),
  maxTatkalPassengers: z.coerce.number().int().min(1).max(6).optional(),
  maintenanceMode: z.boolean().optional(),
  bannerAnnouncement: z.string().trim().max(300).optional(),
  allowNewRegistrations: z.boolean().optional(),
});
