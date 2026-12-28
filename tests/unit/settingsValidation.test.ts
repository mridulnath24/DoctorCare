import { describe, expect, it } from 'vitest';
import {
  chamberProfileSchema,
  doctorProfileSchema,
  prescriptionPreferencesSchema,
} from '../../src/shared/validation/settings';

describe('settings validation schemas', () => {
  it('validates a complete doctor profile', () => {
    const res = doctorProfileSchema.safeParse({
      fullName: 'Dr. Test Physician',
      banglaName: 'ডাঃ টেস্ট চিকিৎসক',
      qualifications: 'MBBS, FCPS',
      specialty: 'Medicine',
      bmdcRegNo: 'A-12345',
      designation: 'Consultant',
      phone: '01700000000',
    });
    expect(res.success).toBe(true);
  });

  it('rejects oversized or non-image data URLs for doctor photo', () => {
    const res = doctorProfileSchema.safeParse({
      fullName: 'Dr. Test Physician',
      profilePhoto: 'data:text/html;base64,PHNjcmlwdD4=',
    });
    expect(res.success).toBe(false);
  });

  it('validates chamber profile and prescription preferences', () => {
    expect(
      chamberProfileSchema.safeParse({
        chamberName: 'Test Chamber',
        banglaChamberName: 'টেস্ট চেম্বার',
        phone: '01800000000',
        altPhone: '01900000000',
      }).success
    ).toBe(true);

    expect(
      prescriptionPreferencesSchema.safeParse({
        defaultLanguage: 'bn',
        paperSize: 'A4',
        showDoctorPhoto: true,
        showChamberLogo: true,
        showBmdcRegNo: true,
        footerText: 'Follow up with previous reports.',
        signatureAreaText: 'Doctor Signature',
      }).success
    ).toBe(true);
  });
});
