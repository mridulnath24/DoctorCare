import { z } from 'zod';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

export const FREQUENCY_TEMPLATES = [
  'Once daily',
  'Twice daily',
  'Three times daily',
  'Four times daily',
  'As needed',
] as const;

export const TIMING_TEMPLATES = [
  'Before food',
  'After food',
  'With food',
  'At bedtime',
] as const;

export const ROUTE_TEMPLATES = [
  'Oral',
  'Topical',
  'Intramuscular',
  'Intravenous',
  'Other',
] as const;

export const prescriptionItemSchema = z.object({
  medicineId: z.number().int().positive().optional().nullable(),
  sortOrder: z.number().int().min(0).default(0),
  medicineName: z.string().trim().min(1, 'Medicine name is required').max(200),
  banglaBrandName: optionalText(200),
  genericName: optionalText(200),
  strength: optionalText(100),
  dosageForm: optionalText(100),
  manufacturer: optionalText(150),
  dosage: optionalText(120),
  route: optionalText(80),
  frequency: optionalText(120),
  timing: optionalText(120),
  duration: optionalText(100),
  quantity: optionalText(80),
  instructions: optionalText(500),
  isCustomInstruction: z.boolean().default(false),
  isCustomMedicine: z.boolean().default(false),
});

export const createPrescriptionSchema = z.object({
  patientId: z.number().int().positive('A valid patient must be selected'),
  consultationId: z.number().int().positive().optional().nullable(),
  prescriptionDate: z.string().trim().min(4).max(40).optional(),
  language: z.enum(['en', 'bn']).default('en'),
  diagnosis: optionalText(2000),
  clinicalNotesSnapshot: optionalText(4000),
  showClinicalNotes: z.boolean().default(false),
  advice: optionalText(4000),
  investigations: optionalText(3000),
  followUpDate: optionalText(40),
  followUpInstructions: optionalText(1500),
  footerText: optionalText(1000),
  finalize: z.boolean().default(false),
  items: z.array(prescriptionItemSchema).default([]),
});

export const updatePrescriptionSchema = z.object({
  id: z.number().int().positive(),
  consultationId: z.number().int().positive().optional().nullable(),
  prescriptionDate: z.string().trim().min(4).max(40).optional(),
  language: z.enum(['en', 'bn']).optional(),
  diagnosis: optionalText(2000),
  clinicalNotesSnapshot: optionalText(4000),
  showClinicalNotes: z.boolean().optional(),
  advice: optionalText(4000),
  investigations: optionalText(3000),
  followUpDate: optionalText(40),
  followUpInstructions: optionalText(1500),
  footerText: optionalText(1000),
  finalize: z.boolean().default(false),
  editReason: optionalText(500),
  items: z.array(prescriptionItemSchema).optional(),
});

export const listPrescriptionsSchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  patientId: z.number().int().positive().optional(),
  consultationId: z.number().int().positive().optional(),
  status: z.enum(['all', 'draft', 'finalized', 'archived']).optional().default('all'),
  dateFrom: optionalText(40),
  dateTo: optionalText(40),
  includeArchived: z.boolean().optional().default(false),
  limit: z.number().int().min(1).max(200).optional().default(100),
  offset: z.number().int().min(0).optional().default(0),
});

export const prescriptionIdSchema = z.object({
  id: z.number().int().positive(),
});

export type PrescriptionItemInput = z.input<typeof prescriptionItemSchema>;
export type CreatePrescriptionInput = z.input<typeof createPrescriptionSchema>;
export type UpdatePrescriptionInput = z.input<typeof updatePrescriptionSchema>;
export type ListPrescriptionsInput = z.input<typeof listPrescriptionsSchema>;
