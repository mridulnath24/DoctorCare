import { describe, expect, it } from 'vitest';
import {
  createPrescriptionSchema,
  FREQUENCY_TEMPLATES,
  ROUTE_TEMPLATES,
  TIMING_TEMPLATES,
} from '../../src/shared/validation/prescription';
import { renderPrescriptionHtml } from '../../src/main/pdf/prescriptionPdf';
import type { PrescriptionRecord } from '../../src/shared/types';

function makeMockRx(overrides: Partial<PrescriptionRecord> = {}): PrescriptionRecord {
  return {
    id: 1,
    prescriptionCode: 'RX-2026-00001',
    patientId: 10,
    consultationId: 20,
    prescriptionDate: '2026-12-27T10:00:00.000Z',
    version: 1,
    parentPrescriptionId: null,
    language: 'en',
    status: 'finalized',
    patientSnapshotJson: '{}',
    doctorSnapshotJson: '{}',
    chamberSnapshotJson: '{}',
    patientSnapshot: {
      id: 10,
      patientCode: 'DC-2026-00010',
      fullName: 'Rahim Uddin',
      banglaName: 'রহিম উদ্দিন',
      ageYears: 42,
      gender: 'male',
      phone: '01711000000',
      bloodGroup: 'B+',
      knownAllergies: 'Penicillin',
      visitCode: 'VST-2026-00001',
      weightKg: 70,
      bloodPressure: '120/80',
    },
    doctorSnapshot: {
      fullName: 'Dr. Mahmudul Hasan',
      banglaName: 'ডাঃ মাহমুদুল হাসান',
      qualifications: 'MBBS, FCPS (Medicine)',
      specialty: 'Internal Medicine',
      designation: 'Consultant',
      bmdcRegNo: 'A-12345',
      phone: '01712000000',
      signatureLabel: 'Doctor Signature',
      profilePhoto: null,
      showDoctorPhoto: true,
      showBmdcRegNo: true,
    },
    chamberSnapshot: {
      chamberName: 'City Health Chamber',
      banglaChamberName: 'সিটি হেলথ চেম্বার',
      address: 'Dhaka, Bangladesh',
      banglaAddress: 'ঢাকা, বাংলাদেশ',
      phone: '01811000000',
      altPhone: null,
      visitingHours: '5 PM - 9 PM',
      logoPath: null,
      prescriptionFooter: 'Please bring this prescription on next visit.',
      showChamberLogo: true,
    },
    diagnosis: 'Acute viral fever',
    clinicalNotesSnapshot: 'Internal follow-up note',
    showClinicalNotes: false,
    advice: 'Take adequate rest and fluids.',
    investigations: 'CBC with ESR',
    followUpDate: '2027-01-03',
    followUpInstructions: 'Review after 7 days',
    footerText: 'Emergency: Call chamber reception',
    revisionNumber: 1,
    isArchived: false,
    archivedAt: null,
    usageRecordedAt: '2026-12-27T10:00:00.000Z',
    finalizedAt: '2026-12-27T10:00:00.000Z',
    createdAt: '2026-12-27T10:00:00.000Z',
    updatedAt: '2026-12-27T10:00:00.000Z',
    items: [
      {
        id: 1,
        prescriptionId: 1,
        medicineId: 5,
        sortOrder: 0,
        medicineName: 'Napa Extra',
        banglaBrandName: 'নাপা এক্সট্রা',
        genericName: 'Paracetamol + Caffeine',
        strength: '500mg+65mg',
        dosageForm: 'Tablet',
        manufacturer: 'Beximco',
        dosage: '1 tablet',
        route: 'Oral',
        frequency: 'Three times daily',
        timing: 'After food',
        duration: '5 days',
        quantity: '15',
        instructions: 'খাবারের পর খাবেন',
        isCustomInstruction: true,
        isCustomMedicine: false,
      },
      {
        id: 2,
        prescriptionId: 1,
        medicineId: null,
        sortOrder: 1,
        medicineName: 'Custom ORS Pack',
        banglaBrandName: null,
        genericName: null,
        strength: null,
        dosageForm: 'Sachet',
        manufacturer: null,
        dosage: '1 sachet',
        route: 'Oral',
        frequency: 'As needed',
        timing: 'Other',
        duration: '3 days',
        quantity: '6',
        instructions: 'Mix in 500ml clean water',
        isCustomInstruction: true,
        isCustomMedicine: true,
      },
    ],
    ...overrides,
  };
}

describe('Prescription validation & templates', () => {
  it('requires a valid patientId and accepts optional consultationId', () => {
    const missingPatient = createPrescriptionSchema.safeParse({
      items: [],
    });
    expect(missingPatient.success).toBe(false);

    const standalone = createPrescriptionSchema.safeParse({
      patientId: 1,
      consultationId: null,
      language: 'bn',
      items: [
        {
          medicineName: 'Test Med',
          dosage: '1 tab',
          isCustomMedicine: true,
        },
      ],
    });
    expect(standalone.success).toBe(true);
  });

  it('rejects prescription items without a medicine name', () => {
    const result = createPrescriptionSchema.safeParse({
      patientId: 1,
      items: [{ medicineName: '   ' }],
    });
    expect(result.success).toBe(false);
  });

  it('provides editable frequency, timing, and route template options', () => {
    expect(FREQUENCY_TEMPLATES).toContain('Once daily');
    expect(TIMING_TEMPLATES).toContain('After food');
    expect(ROUTE_TEMPLATES).toContain('Oral');
  });
});

describe('Prescription HTML/PDF rendering', () => {
  it('renders English prescription with doctor/chamber headers, allergy alert, custom badge, and respects showClinicalNotes', () => {
    const html = renderPrescriptionHtml(makeMockRx({ showClinicalNotes: false }), {
      embedFonts: false,
    });
    expect(html).toContain('Dr. Mahmudul Hasan');
    expect(html).toContain('A-12345');
    expect(html).toContain('City Health Chamber');
    expect(html).toContain('Penicillin');
    expect(html).toContain('Napa Extra');
    expect(html).toContain('Custom ORS Pack');
    expect(html).toContain('Custom');
    expect(html).not.toContain('Internal follow-up note');
  });

  it('renders Bangla Unicode prescription with embedded Noto Sans Bengali font declaration', () => {
    const html = renderPrescriptionHtml(
      makeMockRx({ language: 'bn', showClinicalNotes: true }),
      { embedFonts: true }
    );
    expect(html).toContain("font-family: 'Noto Sans Bengali'");
    expect(html).toContain('ডাঃ মাহমুদুল হাসান');
    expect(html).toContain('সিটি হেলথ চেম্বার');
    expect(html).toContain('রহিম উদ্দিন');
    expect(html).toContain('নাপা এক্সট্রা');
    expect(html).toContain('খাবারের পর খাবেন');
    expect(html).toContain('প্রেসক্রিপশন নং');
    expect(html).toContain('Internal follow-up note');
  });

  it('renders long multi-page prescriptions cleanly with break-inside avoid rules', () => {
    const longItems = Array.from({ length: 24 }, (_, idx) => ({
      id: idx + 1,
      prescriptionId: 1,
      medicineId: idx + 1,
      sortOrder: idx,
      medicineName: `Medicine Item ${idx + 1}`,
      banglaBrandName: `ওষুধ ${idx + 1}`,
      genericName: `Generic ${idx + 1}`,
      strength: '500mg',
      dosageForm: 'Tablet',
      manufacturer: 'Lab Co',
      dosage: '1 tablet',
      route: 'Oral',
      frequency: 'Twice daily',
      timing: 'After food',
      duration: '7 days',
      quantity: '14',
      instructions: 'খাবারের পর',
      isCustomInstruction: false,
      isCustomMedicine: false,
    }));
    const html = renderPrescriptionHtml(makeMockRx({ items: longItems }), {
      embedFonts: false,
    });
    expect(html).toContain('Medicine Item 24');
    expect(html).toContain('break-inside: avoid');
    expect(html).toContain('size: A4');
  });
});
