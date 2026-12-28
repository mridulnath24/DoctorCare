import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, type DatabaseContext } from '../../src/main/db/client';
import { PatientRepository } from '../../src/main/db/repositories/patientRepository';
import { ConsultationRepository } from '../../src/main/db/repositories/consultationRepository';
import { DashboardRepository } from '../../src/main/db/repositories/dashboardRepository';
import { auditEvents, syncQueue } from '../../database/schema';

describe('PatientRepository & ConsultationRepository (SQLite integration)', () => {
  let ctx: DatabaseContext;
  let patientRepo: PatientRepository;
  let consultationRepo: ConsultationRepository;
  let dashboardRepo: DashboardRepository;

  beforeEach(() => {
    ctx = createDatabase(':memory:');
    patientRepo = new PatientRepository(ctx.db);
    consultationRepo = new ConsultationRepository(ctx.db);
    dashboardRepo = new DashboardRepository(ctx.db);
  });

  afterEach(() => {
    ctx.close();
  });

  it('creates patients with unique sequential DC-YYYY-NNNNN codes and logs audit/sync entries', () => {
    const p1 = patientRepo.create({
      fullName: 'Synthetic Patient One',
      banglaName: null,
      dateOfBirth: null,
      ageYears: 40,
      gender: 'male',
      phone: '01711000001',
      altPhone: null,
      address: 'Dhaka',
      bloodGroup: 'O+',
      emergencyContact: null,
      knownAllergies: 'Penicillin',
      chronicConditions: null,
      notes: null,
    });

    const p2 = patientRepo.create({
      fullName: 'Synthetic Patient Two',
      banglaName: 'দ্বিতীয় রোগী',
      dateOfBirth: null,
      ageYears: 29,
      gender: 'female',
      phone: '01711000002',
      altPhone: null,
      address: 'Sylhet',
      bloodGroup: 'A+',
      emergencyContact: null,
      knownAllergies: null,
      chronicConditions: null,
      notes: null,
    });

    expect(p1.patientCode).toMatch(/^DC-\d{4}-00001$/);
    expect(p2.patientCode).toMatch(/^DC-\d{4}-00002$/);

    const audits = ctx.db.select().from(auditEvents).all();
    expect(audits.length).toBe(2);
    expect(audits[0].metadataJson ?? '').not.toContain('Synthetic Patient One');

    const queued = ctx.db.select().from(syncQueue).all();
    expect(queued.length).toBe(2);
  });

  it('detects duplicate phone and name matches without auto-merging', () => {
    patientRepo.create({
      fullName: 'Rahim Uddin',
      banglaName: null,
      dateOfBirth: null,
      ageYears: 52,
      gender: 'male',
      phone: '01812-345678',
      altPhone: null,
      address: null,
      bloodGroup: null,
      emergencyContact: null,
      knownAllergies: null,
      chronicConditions: null,
      notes: null,
    });

    const matches = patientRepo.checkDuplicates({
      fullName: 'rahim uddin',
      phone: '+8801812345678'.replace('+88', ''),
    });
    expect(matches.length).toBe(1);
    expect(matches[0].reason).toBe('both');
  });

  it('archives and restores patients safely without deleting visit history', () => {
    const patient = patientRepo.create({
      fullName: 'Archive Test Patient',
      banglaName: null,
      dateOfBirth: null,
      ageYears: 31,
      gender: 'female',
      phone: '01911000009',
      altPhone: null,
      address: null,
      bloodGroup: null,
      emergencyContact: null,
      knownAllergies: null,
      chronicConditions: null,
      notes: null,
    });

    const visit = consultationRepo.create({
      patientId: patient.id,
      chiefComplaints: 'Fever for 2 days',
      weightKg: 60,
      heightCm: 160,
      diagnosis: 'Viral fever (test)',
    });

    expect(visit.bmi).toBe(23.4);

    patientRepo.setArchived(patient.id, true);
    expect(patientRepo.list({ search: '', gender: 'all', includeArchived: false, sortBy: 'recent', sortDir: 'desc', limit: 20, offset: 0 }).total).toBe(0);
    expect(patientRepo.list({ search: '', gender: 'all', includeArchived: true, sortBy: 'recent', sortDir: 'desc', limit: 20, offset: 0 }).total).toBe(1);

    // Visit history stays intact
    expect(consultationRepo.listByPatient(patient.id).length).toBe(1);

    patientRepo.setArchived(patient.id, false);
    const stats = dashboardRepo.getStats();
    expect(stats.totalPatients).toBe(1);
    expect(stats.todayConsultations).toBe(1);
  });
});
