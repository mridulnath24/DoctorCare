import { describe, expect, it } from 'vitest';
import {
  computeBmi,
  createConsultationSchema,
  formatBloodPressure,
  formatChiefComplaintsSummary,
} from '../../src/shared/validation/consultation';

describe('consultation validation and helpers', () => {
  it('accepts optional clinical fields cleanly', () => {
    const res = createConsultationSchema.safeParse({
      patientId: 1,
      consultationType: 'new_visit',
      status: 'draft',
    });
    expect(res.success).toBe(true);
  });

  it('rejects out-of-range vitals', () => {
    const res = createConsultationSchema.safeParse({
      patientId: 1,
      oxygenSaturation: 150,
    });
    expect(res.success).toBe(false);
  });

  it('calculates BMI only when both height and weight are valid', () => {
    expect(computeBmi(72, 180)).toBe(22.2);
    expect(computeBmi(72, null)).toBeNull();
    expect(computeBmi(null, 180)).toBeNull();
  });

  it('formats blood pressure and chief complaints', () => {
    expect(formatBloodPressure(120, 80)).toBe('120/80');
    expect(formatBloodPressure(null, 80, '118/78')).toBe('118/78');
    expect(
      formatChiefComplaintsSummary([
        { complaint: 'জ্বর', duration: '৩ দিন' },
        { complaint: 'Headache', duration: '' },
      ])
    ).toBe('জ্বর (৩ দিন); Headache');
  });
});
