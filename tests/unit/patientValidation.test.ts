import { describe, expect, it } from 'vitest';
import { createPatientSchema } from '../../src/shared/validation/patient';
import { computeBmi } from '../../src/shared/validation/consultation';

describe('createPatientSchema', () => {
  it('accepts a valid Bangladesh patient record with age', () => {
    const res = createPatientSchema.safeParse({
      fullName: 'Test Patient Alpha',
      banglaName: 'পরীক্ষা রোগী',
      ageYears: 34,
      gender: 'male',
      phone: '01700000001',
      bloodGroup: 'B+',
    });
    expect(res.success).toBe(true);
  });

  it('rejects when neither age nor date of birth is provided', () => {
    const res = createPatientSchema.safeParse({
      fullName: 'No Age Patient',
      gender: 'female',
      phone: '01700000002',
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues.some((i) => i.path.includes('ageYears'))).toBe(true);
    }
  });

  it('rejects invalid phone numbers', () => {
    const res = createPatientSchema.safeParse({
      fullName: 'Invalid Phone',
      ageYears: 25,
      gender: 'other',
      phone: 'abc-not-a-phone',
    });
    expect(res.success).toBe(false);
  });
});

describe('computeBmi', () => {
  it('calculates BMI only when both weight and height are valid', () => {
    expect(computeBmi(70, 175)).toBe(22.9);
    expect(computeBmi(null, 175)).toBeNull();
    expect(computeBmi(70, 0)).toBeNull();
  });
});
