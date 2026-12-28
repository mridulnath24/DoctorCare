import { z } from 'zod';

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

export const medicineSourceEnum = z.enum(['custom', 'imported', 'starter']);
export const medicineVerificationEnum = z.enum([
  'unverified',
  'doctor_verified',
  'imported_unverified',
]);

export const createMedicineSchema = z.object({
  brandName: z.string().trim().min(1, 'Brand name is required').max(150),
  banglaBrandName: optionalTrimmed(150),
  genericName: optionalTrimmed(200),
  strength: optionalTrimmed(80),
  dosageForm: optionalTrimmed(80),
  manufacturer: optionalTrimmed(150),
  category: optionalTrimmed(120),
  route: optionalTrimmed(80),
  packSize: optionalTrimmed(80),
  defaultInstructions: optionalTrimmed(500),
  source: medicineSourceEnum.optional().default('custom'),
  sourceName: optionalTrimmed(150),
  verificationStatus: medicineVerificationEnum.optional().default('unverified'),
  isFavorite: z.boolean().optional().default(false),
});

export const updateMedicineSchema = z.object({
  id: z.number().int().positive(),
  brandName: z.string().trim().min(1, 'Brand name is required').max(150),
  banglaBrandName: optionalTrimmed(150),
  genericName: optionalTrimmed(200),
  strength: optionalTrimmed(80),
  dosageForm: optionalTrimmed(80),
  manufacturer: optionalTrimmed(150),
  category: optionalTrimmed(120),
  route: optionalTrimmed(80),
  packSize: optionalTrimmed(80),
  defaultInstructions: optionalTrimmed(500),
  source: medicineSourceEnum.optional(),
  sourceName: optionalTrimmed(150),
  verificationStatus: medicineVerificationEnum.optional(),
  isFavorite: z.boolean().optional(),
});

export const listMedicinesSchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  dosageForm: z.string().trim().max(80).optional().default('all'),
  manufacturer: z.string().trim().max(150).optional().default('all'),
  category: z.string().trim().max(120).optional().default('all'),
  source: z.enum(['all', 'custom', 'imported', 'starter']).optional().default('all'),
  favoritesOnly: z.boolean().optional().default(false),
  includeArchived: z.boolean().optional().default(false),
  sortBy: z.enum(['name', 'recent_used', 'favorite', 'updated']).optional().default('name'),
  limit: z.number().int().min(1).max(500).optional().default(200),
  offset: z.number().int().min(0).optional().default(0),
});

export const checkMedicineDuplicatesSchema = z.object({
  brandName: z.string().trim().max(150),
  genericName: z.string().trim().max(200).optional().nullable(),
  strength: z.string().trim().max(80).optional().nullable(),
  dosageForm: z.string().trim().max(80).optional().nullable(),
  excludeId: z.number().int().positive().optional(),
});

export const medicineIdSchema = z.object({
  id: z.number().int().positive(),
});

export const toggleFavoriteSchema = z.object({
  id: z.number().int().positive(),
  isFavorite: z.boolean(),
});

export const csvImportSchema = z.object({
  csvText: z.string().min(1, 'CSV content is empty').max(5_000_000, 'CSV file is too large'),
  sourceName: z.string().trim().min(1, 'Source name is required').max(150),
  skipDuplicates: z.boolean().optional().default(true),
  updateDuplicates: z.boolean().optional().default(false),
});

export type CreateMedicineInput = z.input<typeof createMedicineSchema>;
export type UpdateMedicineInput = z.input<typeof updateMedicineSchema>;
export type ListMedicinesInput = z.input<typeof listMedicinesSchema>;
export type CheckMedicineDuplicatesInput = z.input<typeof checkMedicineDuplicatesSchema>;
export type CsvImportInput = z.input<typeof csvImportSchema>;
