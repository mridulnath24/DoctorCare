import { z } from 'zod';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

export const consultationTypeEnum = z.enum(['new_visit', 'follow_up', 'emergency', 'review']);
export const consultationStatusEnum = z.enum(['draft', 'finalized']);

export const chiefComplaintItemSchema = z.object({
  complaint: z.string().trim().min(1, 'Complaint is required').max(250),
  duration: z.string().trim().max(100).optional().default(''),
});

const consultationFields = {
  visitDate: z.string().trim().min(1).optional(),
  consultationType: consultationTypeEnum.optional().default('new_visit'),
  status: consultationStatusEnum.optional().default('finalized'),
  chiefComplaints: optionalText(1500),
  chiefComplaintsItems: z.array(chiefComplaintItemSchema).max(20).optional(),
  presentIllnessHistory: optionalText(3000),
  relevantMedicalHistory: optionalText(2000),
  previousDiseases: optionalText(1500),
  currentMedications: optionalText(1500),
  knownAllergiesSnapshot: optionalText(500),
  familyHistory: optionalText(1500),
  personalHistory: optionalText(1500),
  bloodPressure: optionalText(20),
  bpSystolic: z.number().int().min(40).max(300).optional().nullable(),
  bpDiastolic: z.number().int().min(20).max(200).optional().nullable(),
  pulse: z.number().int().min(20).max(300).optional().nullable(),
  temperatureF: z.number().min(85).max(115).optional().nullable(),
  respiratoryRate: z.number().int().min(5).max(80).optional().nullable(),
  oxygenSaturation: z.number().int().min(30).max(100).optional().nullable(),
  weightKg: z.number().min(0.5).max(350).optional().nullable(),
  heightCm: z.number().min(20).max(260).optional().nullable(),
  generalExamination: optionalText(2000),
  systemicExamination: optionalText(2000),
  clinicalExamination: optionalText(2000),
  diagnosis: optionalText(1000),
  additionalDiagnosis: optionalText(1500),
  investigationAdvice: optionalText(2000),
  doctorNotes: optionalText(3000),
  treatmentPlan: optionalText(2500),
  nonMedicationAdvice: optionalText(2000),
  followUpDate: optionalText(20),
  followUpInstructions: optionalText(1000),
};

export const createConsultationSchema = z.object({
  patientId: z.number().int().positive(),
  ...consultationFields,
});

export const updateConsultationSchema = z.object({
  id: z.number().int().positive(),
  editReason: optionalText(300),
  ...consultationFields,
});

export const listConsultationsSchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  patientId: z.number().int().positive().optional(),
  dateFrom: optionalText(20),
  dateTo: optionalText(20),
  status: z.enum(['all', 'draft', 'finalized']).optional().default('all'),
  includeArchived: z.boolean().optional().default(false),
  limit: z.number().int().min(1).max(200).optional().default(100),
  offset: z.number().int().min(0).optional().default(0),
});

export const consultationIdSchema = z.object({
  id: z.number().int().positive(),
});

export type ChiefComplaintItem = z.infer<typeof chiefComplaintItemSchema>;
export type ConsultationType = z.infer<typeof consultationTypeEnum>;
export type ConsultationStatus = z.infer<typeof consultationStatusEnum>;
export type CreateConsultationInput = z.input<typeof createConsultationSchema>;
export type ParsedConsultationInput = z.output<typeof createConsultationSchema>;
export type UpdateConsultationInput = z.input<typeof updateConsultationSchema>;
export type ListConsultationsInput = z.input<typeof listConsultationsSchema>;

export function computeBmi(weightKg?: number | null, heightCm?: number | null): number | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return null;
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  if (!Number.isFinite(bmi)) return null;
  return Math.round(bmi * 10) / 10;
}

export function formatBloodPressure(
  systolic?: number | null,
  diastolic?: number | null,
  fallback?: string | null
): string | null {
  if (systolic && diastolic) {
    return `${systolic}/${diastolic}`;
  }
  return fallback ?? null;
}

export function formatChiefComplaintsSummary(
  items?: ChiefComplaintItem[] | null,
  fallback?: string | null
): string | null {
  if (items && items.length > 0) {
    return items
      .map((item) => (item.duration ? `${item.complaint} (${item.duration})` : item.complaint))
      .join('; ');
  }
  return fallback ?? null;
}
