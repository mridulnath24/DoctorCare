import { z } from 'zod';

const pinSchema = z
  .string()
  .trim()
  .regex(/^\d{4,8}$/, 'PIN must be 4 to 8 digits');

export const setPinSchema = z.object({
  newPin: pinSchema,
  currentPin: z.string().trim().optional().nullable(),
});

export const verifyPinSchema = z.object({
  pin: pinSchema,
});

export const disablePinSchema = z.object({
  currentPin: pinSchema,
});

export const setAutoLockSchema = z.object({
  minutes: z.number().int().min(0).max(240),
});
