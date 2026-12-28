import { z } from 'zod';

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

const optionalPhone = z
  .string()
  .trim()
  .max(20, 'Phone number is too long')
  .regex(/^[+0-9\-\s()]*$/, 'Phone number contains invalid characters')
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null));

// Accepts validated small image data URLs (PNG/JPEG/WebP up to ~500 KB encoded) or empty/null
const optionalImageDataUrl = z
  .string()
  .trim()
  .max(700_000, 'Image is too large (please keep under 500 KB)')
  .refine(
    (v) =>
      v === '' ||
      /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(v),
    'Only PNG, JPEG, or WebP images are supported'
  )
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null));

export const doctorProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Doctor full name is required').max(120),
  banglaName: optionalTrimmed(120),
  qualifications: optionalTrimmed(250),
  specialty: optionalTrimmed(120),
  bmdcRegNo: optionalTrimmed(60),
  designation: optionalTrimmed(120),
  phone: optionalPhone,
  signatureLabel: optionalTrimmed(120),
  profilePhoto: optionalImageDataUrl,
  banglaQualifications: optionalTrimmed(300),
  banglaSpecialty: optionalTrimmed(150),
  banglaDesignation: optionalTrimmed(200),
});

export const chamberProfileSchema = z.object({
  chamberName: z.string().trim().min(2, 'Chamber name is required').max(150),
  banglaChamberName: optionalTrimmed(150),
  address: optionalTrimmed(300),
  banglaAddress: optionalTrimmed(300),
  phone: optionalPhone,
  altPhone: optionalPhone,
  visitingHours: optionalTrimmed(200),
  logoPath: optionalImageDataUrl,
  prescriptionFooter: optionalTrimmed(300),
});

export const prescriptionPreferencesSchema = z.object({
  defaultLanguage: z.enum(['en', 'bn']).default('en'),
  paperSize: z.enum(['A4']).default('A4'),
  showDoctorPhoto: z.boolean().default(false),
  showChamberLogo: z.boolean().default(true),
  showBmdcRegNo: z.boolean().default(true),
  footerText: z.string().trim().max(300).default(''),
  signatureAreaText: z.string().trim().max(120).default('Signature'),
  signatureImage: optionalImageDataUrl,
  showSignatureImage: z.boolean().default(true),
  warningSigns: z.string().trim().max(500).default(''),
});

export const applicationSettingsSchema = z.object({
  language: z.enum(['en', 'bn']).default('en'),
  theme: z.enum(['light', 'dark']).default('light'),
  appLockEnabled: z.boolean().default(false),
  appLockTimeoutMinutes: z.number().int().min(1).max(240).default(15),
  backupLocation: z.string().trim().max(300).default(''),
  banglaFont: z.enum(['noto-sans', 'hind-siliguri', 'kalpurush', 'noto-serif']).default('noto-sans'),
});

export const saveSettingsBundleSchema = z.object({
  doctorProfile: doctorProfileSchema,
  chamberProfile: chamberProfileSchema,
  prescriptionPreferences: prescriptionPreferencesSchema,
  appSettings: applicationSettingsSchema,
});

export type DoctorProfileInput = z.input<typeof doctorProfileSchema>;
export type ChamberProfileInput = z.input<typeof chamberProfileSchema>;
export type PrescriptionPreferencesInput = z.input<typeof prescriptionPreferencesSchema>;
export type ApplicationSettingsInput = z.input<typeof applicationSettingsSchema>;
export type SaveSettingsBundleInput = z.input<typeof saveSettingsBundleSchema>;
