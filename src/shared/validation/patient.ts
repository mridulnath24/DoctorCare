import { z } from 'zod';

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

export const bloodGroupEnum = z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);

export const patientGenderEnum = z.enum(['male', 'female', 'other']);

// Accepts Bangladesh mobile numbers (01XXXXXXXXX, +8801XXXXXXXXX) or reasonable general phone digits
const phoneSchema = z
  .string()
  .trim()
  .min(6, 'Phone number is too short')
  .max(20, 'Phone number is too long')
  .regex(/^[+0-9\-\s()]+$/, 'Phone number contains invalid characters');

export const createPatientSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    banglaName: optionalTrimmedString(120),
    dateOfBirth: optionalTrimmedString(20),
    ageYears: z
      .number()
      .int()
      .min(0, 'Age must be 0 or greater')
      .max(130, 'Age must be 130 or less')
      .optional()
      .nullable(),
    gender: patientGenderEnum,
    phone: phoneSchema,
    altPhone: z
      .string()
      .trim()
      .max(20)
      .regex(/^[+0-9\-\s()]*$/, 'Invalid alternative phone number')
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    address: optionalTrimmedString(300),
    bloodGroup: z
      .union([bloodGroupEnum, z.literal(''), z.null()])
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    emergencyContact: optionalTrimmedString(120),
    knownAllergies: optionalTrimmedString(500),
    chronicConditions: optionalTrimmedString(500),
    notes: optionalTrimmedString(1000),
  })
  .refine((data) => Boolean(data.dateOfBirth) || data.ageYears !== null && data.ageYears !== undefined, {
    message: 'Provide either age or date of birth',
    path: ['ageYears'],
  });

export const updatePatientSchema = z.object({
  id: z.number().int().positive(),
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  banglaName: optionalTrimmedString(120),
  dateOfBirth: optionalTrimmedString(20),
  ageYears: z
    .number()
    .int()
    .min(0)
    .max(130)
    .optional()
    .nullable(),
  gender: patientGenderEnum,
  phone: phoneSchema,
  altPhone: z
    .string()
    .trim()
    .max(20)
    .regex(/^[+0-9\-\s()]*$/, 'Invalid alternative phone number')
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  address: optionalTrimmedString(300),
  bloodGroup: z
    .union([bloodGroupEnum, z.literal(''), z.null()])
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  emergencyContact: optionalTrimmedString(120),
  knownAllergies: optionalTrimmedString(500),
  chronicConditions: optionalTrimmedString(500),
  notes: optionalTrimmedString(1000),
});

export const listPatientsSchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  gender: z.enum(['all', 'male', 'female', 'other']).optional().default('all'),
  includeArchived: z.boolean().optional().default(false),
  sortBy: z.enum(['recent', 'name', 'code']).optional().default('recent'),
  sortDir: z.enum(['asc', 'desc']).optional().default('desc'),
  limit: z.number().int().min(1).max(200).optional().default(100),
  offset: z.number().int().min(0).optional().default(0),
});

export const checkDuplicatesSchema = z.object({
  fullName: z.string().trim().max(120).optional().default(''),
  phone: z.string().trim().max(20).optional().default(''),
  excludeId: z.number().int().positive().optional(),
});

export const patientIdSchema = z.object({
  id: z.number().int().positive(),
});

export type CreatePatientInput = z.infer<typeof createPatientSchema>;
export type UpdatePatientInput = z.infer<typeof updatePatientSchema>;
export type ListPatientsInput = z.infer<typeof listPatientsSchema>;
export type CheckDuplicatesInput = z.infer<typeof checkDuplicatesSchema>;
