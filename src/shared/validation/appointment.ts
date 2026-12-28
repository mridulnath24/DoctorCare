import { z } from 'zod';

export const appointmentStatusEnum = z.enum(['scheduled', 'completed', 'cancelled']);

export const createAppointmentSchema = z.object({
  patientId: z.number().int().positive('Patient is required'),
  scheduledAt: z.string().trim().min(1, 'Date and time is required'),
  status: appointmentStatusEnum.optional().default('scheduled'),
  notes: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const updateAppointmentSchema = z.object({
  id: z.number().int().positive(),
  patientId: z.number().int().positive().optional(),
  scheduledAt: z.string().trim().min(1).optional(),
  status: appointmentStatusEnum.optional(),
  notes: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const listAppointmentsSchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  status: z.enum(['all', 'scheduled', 'completed', 'cancelled']).optional().default('all'),
  scope: z.enum(['today', 'upcoming', 'all']).optional().default('all'),
  limit: z.number().int().min(1).max(500).optional().default(200),
  offset: z.number().int().min(0).optional().default(0),
});

export const appointmentIdSchema = z.object({
  id: z.number().int().positive(),
});

export type CreateAppointmentInput = z.input<typeof createAppointmentSchema>;
export type UpdateAppointmentInput = z.input<typeof updateAppointmentSchema>;
export type ListAppointmentsInput = z.input<typeof listAppointmentsSchema>;
