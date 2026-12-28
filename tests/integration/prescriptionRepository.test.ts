import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, type DatabaseContext } from '../../src/main/db/client';
import { PatientRepository } from '../../src/main/db/repositories/patientRepository';
import { ConsultationRepository } from '../../src/main/db/repositories/consultationRepository';
import { MedicineRepository } from '../../src/main/db/repositories/medicineRepository';
import { SettingsRepository } from '../../src/main/db/repositories/settingsRepository';
import { PrescriptionRepository } from '../../src/main/db/repositories/prescriptionRepository';
import { DashboardRepository } from '../../src/main/db/repositories/dashboardRepository';

describe('PrescriptionRepository (Phase 5 SQLite integration)', () => {
  let tmpDir: string;
  let dbPath: string;
  let ctx: DatabaseContext;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'doctorcare-rx-test-'));
    dbPath = path.join(tmpDir, 'test.sqlite');
    ctx = createDatabase(dbPath);
  });

  afterEach(() => {
    try {
      ctx.close();
    } catch {
      // already closed in persistence check
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('supports snapshots, ordering, custom entries, revisions, duplicate-as-draft, idempotent usage tracking, archive/restore, Bangla, and offline persistence', () => {
    const patientRepo = new PatientRepository(ctx.db);
    const consultRepo = new ConsultationRepository(ctx.db);
    const medRepo = new MedicineRepository(ctx.db);
    const settingsRepo = new SettingsRepository(ctx.db);
    const rxRepo = new PrescriptionRepository(ctx.db);
    const dashRepo = new DashboardRepository(ctx.db);

    // Seed settings
    settingsRepo.saveDoctorProfile({
      fullName: 'Dr. Original Name',
      banglaName: 'ডাঃ মূল নাম',
      qualifications: 'MBBS',
      bmdcRegNo: 'A-99999',
      specialty: 'Medicine',
      designation: 'Consultant',
      phone: '01700000001',
      signatureLabel: 'Signature',
      profilePhoto: null,
    });
    settingsRepo.saveChamberProfile({
      chamberName: 'Original Chamber',
      banglaChamberName: 'মূল চেম্বার',
      address: 'Sylhet',
      banglaAddress: 'সিলেট',
      phone: '01800000001',
      altPhone: null,
      visitingHours: '5-9 PM',
      logoPath: null,
      prescriptionFooter: 'Original Footer',
    });

    // Seed patient, consultation, and medicine
    const patient = patientRepo.create({
      fullName: 'Karim Mia',
      banglaName: 'করিম মিয়া',
      ageYears: 38,
      gender: 'male',
      phone: '01711223344',
      knownAllergies: 'Sulfa drugs',
    });
    const consult = consultRepo.create({
      patientId: patient.id,
      consultationType: 'new_visit',
      status: 'finalized',
      diagnosis: 'URI',
      weightKg: 68,
      bloodPressure: '120/80',
    });
    const med = medRepo.create({
      brandName: 'OriginalBrand',
      banglaBrandName: 'মূল ব্র্যান্ড',
      genericName: 'Paracetamol',
      strength: '500mg',
      dosageForm: 'Tablet',
      manufacturer: 'PharmaCo',
      route: 'Oral',
      source: 'custom',
      verificationStatus: 'doctor_verified',
    });

    // 1. Create Draft Rx linked to patient & consultation with catalog + custom items
    const draft = rxRepo.create({
      patientId: patient.id,
      consultationId: consult.id,
      language: 'bn',
      diagnosis: 'URI',
      advice: 'পর্যাপ্ত বিশ্রাম নিন',
      finalize: false,
      items: [
        {
          medicineId: med.id,
          medicineName: med.brandName,
          dosage: '1 tablet',
          frequency: 'Three times daily',
          timing: 'After food',
          duration: '5 days',
          quantity: '15',
          instructions: 'খাবারের পর',
          isCustomMedicine: false,
        },
        {
          medicineId: null,
          medicineName: 'Custom Saline',
          dosage: '1 pack',
          frequency: 'As needed',
          isCustomMedicine: true,
        },
      ],
    });

    expect(draft.prescriptionCode).toMatch(/^RX-\d{4}-\d{5}$/);
    expect(draft.status).toBe('draft');
    expect(draft.items).toHaveLength(2);
    expect(draft.items[0].sortOrder).toBe(0);
    expect(draft.items[0].isCustomMedicine).toBe(false);
    expect(draft.items[1].sortOrder).toBe(1);
    expect(draft.items[1].isCustomMedicine).toBe(true);
    // Draft must NOT record medicine usage yet
    expect(medRepo.getById(med.id)?.usageCount).toBe(0);

    // 2. Finalize draft & reorder items
    const finalized = rxRepo.update({
      id: draft.id,
      finalize: true,
      items: [
        {
          medicineId: null,
          medicineName: 'Custom Saline',
          dosage: '1 pack',
          frequency: 'As needed',
          isCustomMedicine: true,
        },
        {
          medicineId: med.id,
          medicineName: med.brandName,
          dosage: '1 tablet',
          frequency: 'Three times daily',
          timing: 'After food',
          duration: '5 days',
          quantity: '15',
          instructions: 'খাবারের পর',
          isCustomMedicine: false,
        },
      ],
    });

    expect(finalized.status).toBe('finalized');
    expect(finalized.finalizedAt).toBeTruthy();
    expect(finalized.items[0].medicineName).toBe('Custom Saline');
    expect(finalized.items[1].medicineName).toBe('OriginalBrand');
    // Finalization records usage exactly once
    expect(medRepo.getById(med.id)?.usageCount).toBe(1);
    expect(medRepo.listRecentlyUsed(5).map((m) => m.id)).toContain(med.id);

    // 3. Mutate Medicine Library and Doctor/Chamber Profile LATER
    medRepo.update({
      id: med.id,
      brandName: 'RenamedBrand',
      genericName: 'DifferentGeneric',
      strength: '1000mg',
    });
    settingsRepo.saveDoctorProfile({
      fullName: 'Dr. Changed Name',
      banglaName: 'ডাঃ পরিবর্তিত নাম',
      qualifications: 'MBBS, MD',
      bmdcRegNo: 'A-11111',
      specialty: 'Cardiology',
      designation: 'Professor',
      phone: '01700000099',
      signatureLabel: 'New Sig',
      profilePhoto: null,
    });
    settingsRepo.saveChamberProfile({
      chamberName: 'New Chamber',
      banglaChamberName: 'নতুন চেম্বার',
      address: 'Dhaka',
      banglaAddress: 'ঢাকা',
      phone: '01800000099',
      altPhone: null,
      visitingHours: '6-10 PM',
      logoPath: null,
      prescriptionFooter: 'New Footer',
    });

    // Historical finalized Rx snapshots MUST remain unchanged
    const reloaded = rxRepo.getById(finalized.id)!;
    expect(reloaded.doctorSnapshot?.fullName).toBe('Dr. Original Name');
    expect(reloaded.chamberSnapshot?.chamberName).toBe('Original Chamber');
    expect(reloaded.items[1].medicineName).toBe('OriginalBrand');
    expect(reloaded.items[1].genericName).toBe('Paracetamol');
    expect(reloaded.items[1].strength).toBe('500mg');

    // 4. Editing a finalized Rx creates immutable revision & does NOT double-count medicine usage
    const revised = rxRepo.update({
      id: finalized.id,
      finalize: true,
      editReason: 'Updated advice',
      advice: 'পর্যাপ্ত বিশ্রাম ও পানি পান করুন',
    });
    expect(revised.revisionNumber).toBe(2);
    expect(revised.doctorSnapshot?.fullName).toBe('Dr. Original Name');
    expect(rxRepo.listRevisions(finalized.id)).toHaveLength(1);
    expect(rxRepo.listRevisions(finalized.id)[0].editReason).toBe('Updated advice');
    expect(medRepo.getById(med.id)?.usageCount).toBe(1);

    // 5. Duplicate as draft (copies items, does NOT auto-finalize)
    const duplicated = rxRepo.duplicateAsDraft(finalized.id);
    expect(duplicated.status).toBe('draft');
    expect(duplicated.parentPrescriptionId).toBe(finalized.id);
    expect(duplicated.consultationId).toBeNull();
    expect(duplicated.items).toHaveLength(2);
    expect(duplicated.finalizedAt).toBeNull();

    // 6. Archive & restore (dashboard count excludes archived)
    expect(dashRepo.getStats().totalPrescriptions).toBe(2);
    rxRepo.archive(duplicated.id);
    expect(dashRepo.getStats().totalPrescriptions).toBe(1);
    expect(rxRepo.list({ status: 'archived' }).total).toBe(1);
    const restored = rxRepo.restore(duplicated.id);
    expect(restored.isArchived).toBe(false);
    expect(restored.status).toBe('draft');
    expect(dashRepo.getStats().totalPrescriptions).toBe(2);

    // 7. Standalone consultation-less Rx works when patientId is valid
    const standalone = rxRepo.create({
      patientId: patient.id,
      consultationId: null,
      language: 'en',
      items: [{ medicineName: 'Vitamin C', isCustomMedicine: true }],
    });
    expect(standalone.consultationId).toBeNull();

    // 8. Offline persistence across close & reopen
    ctx.close();
    ctx = createDatabase(dbPath);
    const rxRepo2 = new PrescriptionRepository(ctx.db);
    const persisted = rxRepo2.getById(finalized.id)!;
    expect(persisted.advice).toBe('পর্যাপ্ত বিশ্রাম ও পানি পান করুন');
    expect(persisted.patientSnapshot?.knownAllergies).toBe('Sulfa drugs');
    expect(rxRepo2.listRevisions(finalized.id)).toHaveLength(1);

    // 9. Permanent delete rejects active Rx, deletes archived Rx + children
    expect(() => rxRepo2.deletePermanent(standalone.id)).toThrow(
      'ONLY_ARCHIVED_PRESCRIPTIONS_CAN_BE_DELETED'
    );
    rxRepo2.archive(standalone.id);
    const delResult = rxRepo2.deletePermanent(standalone.id);
    expect(delResult.deleted).toBe(true);
    expect(rxRepo2.getById(standalone.id)).toBeNull();
  });
});
