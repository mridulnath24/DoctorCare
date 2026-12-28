import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createDatabase } from '../../src/main/db/client';
import { SettingsRepository } from '../../src/main/db/repositories/settingsRepository';
import { auditEvents, chamberProfile, doctorProfile } from '../../database/schema';

describe('SettingsRepository (SQLite persistence & singleton guarantee)', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop()!;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('persists profiles and settings across close/reopen without creating duplicate rows', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doctorcare-settings-'));
    tempDirs.push(dir);
    const dbPath = path.join(dir, 'test.sqlite');

    // First session: save and update twice
    let ctx = createDatabase(dbPath);
    let repo = new SettingsRepository(ctx.db);

    repo.saveDoctorProfile({
      fullName: 'Dr. Initial Name',
      qualifications: 'MBBS',
    });
    repo.saveDoctorProfile({
      fullName: 'Dr. Final Name',
      banglaName: 'ডাঃ চূড়ান্ত নাম',
      qualifications: 'MBBS, FCPS',
      specialty: 'Medicine',
      bmdcRegNo: 'A-99999',
      designation: 'Senior Consultant',
    });

    repo.saveChamberProfile({
      chamberName: 'First Chamber',
      phone: '01711111111',
    });
    repo.saveChamberProfile({
      chamberName: 'Updated Chamber',
      banglaChamberName: 'হালনাগাদ চেম্বার',
      address: 'Dasher Bazar, Moulvibazar',
      phone: '01711111111',
      altPhone: '01822222222',
      visitingHours: '5 PM - 9 PM',
    });

    repo.savePrescriptionPreferences({
      defaultLanguage: 'bn',
      paperSize: 'A4',
      showDoctorPhoto: true,
      showChamberLogo: false,
      showBmdcRegNo: true,
      footerText: 'Please bring this prescription on next visit.',
      signatureAreaText: 'চিকিৎসকের স্বাক্ষর',
    });

    repo.saveAppSettings({
      language: 'bn',
      theme: 'dark',
      appLockEnabled: true,
      appLockTimeoutMinutes: 10,
      backupLocation: 'D:\\Backups',
    });

    ctx.close();

    // Second session: reopen DB file and verify persistence & zero duplicates
    ctx = createDatabase(dbPath);
    repo = new SettingsRepository(ctx.db);

    const bundle = repo.getAll();
    expect(bundle.doctorProfile.fullName).toBe('Dr. Final Name');
    expect(bundle.doctorProfile.designation).toBe('Senior Consultant');
    expect(bundle.chamberProfile.chamberName).toBe('Updated Chamber');
    expect(bundle.chamberProfile.altPhone).toBe('01822222222');
    expect(bundle.prescriptionPreferences.defaultLanguage).toBe('bn');
    expect(bundle.prescriptionPreferences.showDoctorPhoto).toBe(true);
    expect(bundle.prescriptionPreferences.showChamberLogo).toBe(false);
    expect(bundle.appSettings.theme).toBe('dark');
    expect(bundle.appSettings.appLockTimeoutMinutes).toBe(10);
    expect(bundle.databaseStatus.migrationCount).toBeGreaterThanOrEqual(2);

    expect(ctx.db.select().from(doctorProfile).all().length).toBe(1);
    expect(ctx.db.select().from(chamberProfile).all().length).toBe(1);

    // Ensure audit events do not log profile text
    const audits = ctx.db.select().from(auditEvents).all();
    expect(audits.length).toBeGreaterThanOrEqual(4);
    expect(JSON.stringify(audits)).not.toContain('Dr. Final Name');

    ctx.close();
  });
});
