import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createDatabase } from '../../src/main/db/client';
import { PatientRepository } from '../../src/main/db/repositories/patientRepository';
import { ConsultationRepository } from '../../src/main/db/repositories/consultationRepository';
import { DashboardRepository } from '../../src/main/db/repositories/dashboardRepository';
import { createConsultationSchema } from '../../src/shared/validation/consultation';
import { auditEvents, syncQueue } from '../../database/schema';

describe('ConsultationRepository (full Phase 3 SQLite integration)', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
    }
  });

  it('supports creation, unique Visit IDs, FK integrity, revisions, archiving, dashboard exclusion, Bangla text, and offline persistence', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doctorcare-consult-'));
    tempDirs.push(dir);
    const dbPath = path.join(dir, 'chamber.sqlite');

    let ctx = createDatabase(dbPath);
    let patientRepo = new PatientRepository(ctx.db);
    let consultRepo = new ConsultationRepository(ctx.db);
    let dashboardRepo = new DashboardRepository(ctx.db);

    const patient = patientRepo.create({
      fullName: 'Synthetic Phase 3 Patient',
      banglaName: 'পরীক্ষামূলক রোগী',
      dateOfBirth: null,
      ageYears: 45,
      gender: 'male',
      phone: '01755000001',
      altPhone: null,
      address: 'Dasher Bazar',
      bloodGroup: 'B+',
      emergencyContact: null,
      knownAllergies: 'Aspirin',
      chronicConditions: 'Hypertension',
      notes: null,
    });

    // Enforce FK integrity: invalid patientId must fail
    expect(() =>
      consultRepo.create(
        createConsultationSchema.parse({
          patientId: 9999,
          diagnosis: 'Should fail',
        })
      )
    ).toThrowError('PATIENT_NOT_FOUND');

    const v1 = consultRepo.create(
      createConsultationSchema.parse({
        patientId: patient.id,
        consultationType: 'new_visit',
        status: 'draft',
        chiefComplaintsItems: [
          { complaint: 'জ্বর ও কাশি', duration: '৪ দিন' },
          { complaint: 'Fatigue', duration: '2 days' },
        ],
        bpSystolic: 130,
        bpDiastolic: 85,
        pulse: 82,
        temperatureF: 100.4,
        oxygenSaturation: 98,
        weightKg: 70,
        heightCm: 170,
        diagnosis: 'Acute URTI (initial)',
      })
    );

    const v2 = consultRepo.create(
      createConsultationSchema.parse({
        patientId: patient.id,
        consultationType: 'follow_up',
        status: 'finalized',
        diagnosis: 'Improving',
      })
    );

    expect(v1.visitCode).toMatch(/^VST-\d{4}-00001$/);
    expect(v2.visitCode).toMatch(/^VST-\d{4}-00002$/);
    expect(v1.bmi).toBe(24.2);
    expect(v1.bloodPressure).toBe('130/85');
    expect(v1.knownAllergiesSnapshot).toBe('Aspirin');
    expect(v1.chiefComplaints).toContain('জ্বর ও কাশি (৪ দিন)');

    // Edit v1 and verify revision history snapshot preserves original diagnosis
    const edited = consultRepo.update({
      id: v1.id,
      editReason: 'Finalized after reviewing labs',
      status: 'finalized',
      diagnosis: 'Acute viral URTI (final)',
      weightKg: 69,
      heightCm: 170,
    });
    expect(edited?.revisionNumber).toBe(2);
    expect(edited?.bmi).toBe(23.9);

    const revisions = consultRepo.listRevisions(v1.id);
    expect(revisions.length).toBe(1);
    expect(revisions[0].revisionNumber).toBe(1);
    expect(JSON.parse(revisions[0].snapshotJson).diagnosis).toBe('Acute URTI (initial)');

    // Ensure v2 was never overwritten
    expect(consultRepo.getById(v2.id)?.diagnosis).toBe('Improving');

    // Archive v2 and confirm dashboard excludes it
    expect(dashboardRepo.getStats().todayConsultations).toBe(2);
    consultRepo.setArchived(v2.id, true);
    expect(dashboardRepo.getStats().todayConsultations).toBe(1);
    expect(consultRepo.list({ includeArchived: false }).total).toBe(1);
    expect(consultRepo.list({ includeArchived: true }).total).toBe(2);

    // Ensure audit events never contain clinical PHI text
    const audits = ctx.db.select().from(auditEvents).all();
    expect(JSON.stringify(audits)).not.toContain('Acute viral URTI');
    expect(JSON.stringify(audits)).not.toContain('জ্বর ও কাশি');

    // Ensure sync queue logged create/update/archive
    const queued = ctx.db.select().from(syncQueue).all();
    expect(queued.some((q) => q.entityType === 'consultation' && q.operation === 'update')).toBe(true);
    expect(queued.some((q) => q.entityType === 'consultation' && q.operation === 'archive')).toBe(true);

    // Close and reopen file to verify offline persistence
    ctx.close();
    ctx = createDatabase(dbPath);
    consultRepo = new ConsultationRepository(ctx.db);
    const reloaded = consultRepo.getById(v1.id);
    expect(reloaded?.diagnosis).toBe('Acute viral URTI (final)');
    expect(reloaded?.revisionNumber).toBe(2);
    expect(consultRepo.listRevisions(v1.id).length).toBe(1);
    ctx.close();
  });
});
