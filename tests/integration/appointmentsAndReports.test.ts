import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createDatabase, type DatabaseContext } from '../../src/main/db/client';
import { PatientRepository } from '../../src/main/db/repositories/patientRepository';
import { AppointmentRepository } from '../../src/main/db/repositories/appointmentRepository';
import { ReportRepository } from '../../src/main/db/repositories/reportRepository';
import { PrescriptionRepository } from '../../src/main/db/repositories/prescriptionRepository';

describe('Appointments & Reports (Phase 7)', () => {
  let ctx: DatabaseContext;
  let patientRepo: PatientRepository;
  let appointmentRepo: AppointmentRepository;
  let reportRepo: ReportRepository;
  let rxRepo: PrescriptionRepository;

  beforeEach(() => {
    ctx = createDatabase(':memory:');
    patientRepo = new PatientRepository(ctx.db);
    appointmentRepo = new AppointmentRepository(ctx.db);
    reportRepo = new ReportRepository(ctx.db);
    rxRepo = new PrescriptionRepository(ctx.db);
  });

  afterEach(() => {
    ctx.close();
  });

  it('creates, updates, filters, and deletes appointments and computes report summaries', () => {
    const p1 = patientRepo.create({
      fullName: 'Appointment Patient',
      ageYears: 32,
      gender: 'female',
      phone: '01722000001',
    });

    const todayStr = new Date().toISOString().slice(0, 10);
    const appt = appointmentRepo.create({
      patientId: p1.id,
      scheduledAt: `${todayStr}T17:30`,
      notes: 'CBC follow-up',
    });

    expect(appt.status).toBe('scheduled');
    expect(appt.patientName).toBe('Appointment Patient');

    const stats1 = appointmentRepo.getStats();
    expect(stats1.today).toBe(1);
    expect(stats1.scheduled).toBe(1);

    const updated = appointmentRepo.update({ id: appt.id, status: 'completed' });
    expect(updated.status).toBe('completed');
    expect(appointmentRepo.getStats().completed).toBe(1);

    const rx = rxRepo.create({
      patientId: p1.id,
      language: 'en',
      finalize: true,
      prescriptionDate: todayStr,
      diagnosis: 'Viral fever',
      items: [
        {
          medicineName: 'Napa 500 mg',
          genericName: 'Paracetamol',
          frequency: '1+1+1',
          duration: '3 days',
        },
      ],
    });

    rxRepo.update({ id: rx.id, patientId: p1.id, language: 'en', finalize: true, prescriptionDate: todayStr, diagnosis: 'Viral fever', items: [{ medicineName: 'Napa 500 mg', genericName: 'Paracetamol', frequency: '1+1+1', duration: '3 days' }] });
    const summary = reportRepo.getSummary(30);
    expect(summary.totalPatients).toBe(1);
    expect(summary.genderBreakdown.female).toBe(1);
    expect(summary.totalPrescriptions).toBe(1);
    expect(summary.finalizedPrescriptions).toBe(1);
    expect(summary.totalAppointments).toBe(1);
    expect(summary.topMedicines[0]?.medicineName).toBe('Napa 500 mg');
    expect(summary.topMedicines[0]?.count).toBe(1);

    const del = appointmentRepo.delete(appt.id);
    expect(del.deleted).toBe(true);
    expect(appointmentRepo.list({ status: 'all', scope: 'all' }).total).toBe(0);
  });
});
