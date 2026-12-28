import { z } from 'zod';

export const backupIdSchema = z.object({
  id: z.number().int().positive(),
});

export const createBackupSchema = z.object({
  notes: z.string().trim().max(300).optional().nullable(),
  customFolder: z.string().trim().max(500).optional().nullable(),
});

export const restoreBackupSchema = z.object({
  id: z.number().int().positive(),
});

export type CreateBackupInput = z.input<typeof createBackupSchema>;
