import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import { createDatabase } from '../../src/main/db/client';
import { BackupRepository, validateSqliteBackupFile } from '../../src/main/db/repositories/backupRepository';
import { PatientRepository } from '../../src/main/db/repositories/patientRepository';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doctorcare-backup-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors on temp dirs
    }
  }
});

describe('BackupRepository (Phase 6)', () => {
  it('creates, verifies, detects tampering, restores safely, and deletes backups', async () => {
    const root = makeTempDir();
    const dbPath = path.join(root, 'live.sqlite');
    const backupDir = path.join(root, 'backups');

    const ctx = createDatabase(dbPath);
    const patientRepo = new PatientRepository(ctx.db);
    const backupRepo = new BackupRepository(ctx, backupDir);

    // Seed initial patient
    const p1 = patientRepo.create({
      fullName: 'Test Patient One',
      ageYears: 35,
      gender: 'male',
      phone: '01700000001',
    });

    // 1. Create backup
    const created = await backupRepo.createBackup({ notes: 'Before change' });
    expect(created.status).toBe('verified');
    expect(created.fileExists).toBe(true);
    expect(created.sizeBytes).toBeGreaterThan(0);
    expect(created.checksumSha256).toHaveLength(64);

    // 2. Verify passes
    const verified = backupRepo.verifyBackup(created.id);
    expect(verified.valid).toBe(true);
    expect(verified.checksumMatch).toBe(true);
    expect(verified.integrityCheck.toLowerCase()).toBe('ok');

    // 3. Overview lists it
    const overview = backupRepo.getOverview();
    expect(overview.totalBackups).toBe(1);
    expect(overview.dbSizeBytes).toBeGreaterThan(0);

    // 4. Add a second patient AFTER backup
    patientRepo.create({
      fullName: 'Test Patient Two',
      ageYears: 28,
      gender: 'female',
      phone: '01700000002',
    });
    expect(patientRepo.list({ gender: 'all', search: '', sortBy: 'recent', sortDir: 'desc', includeArchived: false, limit: 50, offset: 0 }).total).toBe(2);

    // 5. Restore from first backup (also creates safety pre_restore backup)
    const restoreRes = await backupRepo.restoreFromFile(created.filePath, {
      expectedChecksum: created.checksumSha256,
    });
    expect(restoreRes.restored).toBe(true);
    expect(restoreRes.requiresRestart).toBe(true);
    expect(restoreRes.preRestoreBackupPath).toBeTruthy();
    expect(fs.existsSync(restoreRes.preRestoreBackupPath!)).toBe(true);

    // 6. Reopen live DB and verify patient count rolled back to 1
    const reopened = createDatabase(dbPath);
    const reopenedPatients = new PatientRepository(reopened.db);
    expect(reopenedPatients.list({ gender: 'all', search: '', sortBy: 'recent', sortDir: 'desc', includeArchived: false, limit: 50, offset: 0 }).total).toBe(1);
    expect(reopenedPatients.getById(p1.id)?.fullName).toBe('Test Patient One');

    // 7. Tampered backup fails SHA-256 verification
    fs.appendFileSync(created.filePath, 'corrupt-bytes');
    const badVerify = validateSqliteBackupFile(created.filePath, created.checksumSha256);
    expect(badVerify.valid).toBe(false);
    expect(badVerify.checksumMatch).toBe(false);

    // 8. Create a fresh backup on reopened DB and delete it cleanly
    const backupRepo2 = new BackupRepository(reopened, backupDir);
    const fresh = await backupRepo2.createBackup({ notes: 'Post-restore' });
    const del = backupRepo2.deleteBackup(fresh.id);
    expect(del.deleted).toBe(true);
    expect(fs.existsSync(fresh.filePath)).toBe(false);
    expect(backupRepo2.getOverview().totalBackups).toBe(0);

    reopened.close();
  });
});
