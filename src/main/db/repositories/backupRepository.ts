import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { desc, eq } from 'drizzle-orm';
import { backupHistory } from '../../../../database/schema';
import type {
  BackupOverview,
  BackupRecord,
  BackupRestoreResult,
  BackupType,
  BackupVerifyResult,
} from '../../../shared/types';
import type { DatabaseContext } from '../client';
import { recordAuditEvent } from './auditRepository';

const REQUIRED_TABLES = ['patients', 'consultations', 'prescriptions', 'medicines', 'app_settings'];

export function computeFileSha256(filePath: string): string {
  const hash = crypto.createHash('sha256');
  const buf = fs.readFileSync(filePath);
  hash.update(buf);
  return hash.digest('hex');
}

function buildBackupFilename(type: BackupType): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const prefix = type === 'pre_restore' ? 'doctorcare-prerestore' : 'doctorcare-backup';
  return `${prefix}-${stamp}.sqlite`;
}

export function validateSqliteBackupFile(
  filePath: string,
  expectedChecksum?: string | null
): {
  valid: boolean;
  fileExists: boolean;
  checksumMatch: boolean;
  integrityCheck: string;
  missingTables: string[];
  error?: string;
} {
  if (!filePath || !fs.existsSync(filePath)) {
    return {
      valid: false,
      fileExists: false,
      checksumMatch: false,
      integrityCheck: 'missing',
      missingTables: [],
      error: 'Backup file does not exist on disk.',
    };
  }

  let checksumMatch = true;
  if (expectedChecksum) {
    try {
      const actual = computeFileSha256(filePath);
      checksumMatch = actual.toLowerCase() === expectedChecksum.toLowerCase();
    } catch (err) {
      return {
        valid: false,
        fileExists: true,
        checksumMatch: false,
        integrityCheck: 'error',
        missingTables: [],
        error: err instanceof Error ? err.message : 'Checksum calculation failed.',
      };
    }
  }

  let tempDb: Database.Database | null = null;
  try {
    tempDb = new Database(filePath, { readonly: true, fileMustExist: true });
    const integrityRow = tempDb.pragma('integrity_check', { simple: true }) as string;
    const tables = tempDb
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all() as Array<{ name: string }>;
    const tableSet = new Set(tables.map((t) => t.name));
    const missingTables = REQUIRED_TABLES.filter((t) => !tableSet.has(t));
    const integrityOk = String(integrityRow).toLowerCase() === 'ok';
    const valid = integrityOk && missingTables.length === 0 && checksumMatch;

    return {
      valid,
      fileExists: true,
      checksumMatch,
      integrityCheck: String(integrityRow),
      missingTables,
      error: !valid
        ? !checksumMatch
          ? 'Checksum mismatch: file may have been modified or corrupted.'
          : !integrityOk
            ? `SQLite integrity check failed: ${integrityRow}`
            : `Missing required tables: ${missingTables.join(', ')}`
        : undefined,
    };
  } catch (err) {
    return {
      valid: false,
      fileExists: true,
      checksumMatch,
      integrityCheck: 'error',
      missingTables: [],
      error: err instanceof Error ? err.message : 'File is not a valid SQLite database.',
    };
  } finally {
    try {
      tempDb?.close();
    } catch {
      // ignore close errors
    }
  }
}

export class BackupRepository {
  constructor(
    private readonly dbContext: DatabaseContext,
    private readonly defaultBackupDir: string
  ) {}

  getBackupDir(customDir?: string | null): string {
    const dir = customDir?.trim() || this.defaultBackupDir;
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  }

  private mapRow(row: typeof backupHistory.$inferSelect): BackupRecord {
    const fileExists = fs.existsSync(row.filePath);
    return {
      id: row.id,
      filePath: row.filePath,
      fileName: path.basename(row.filePath),
      sizeBytes: row.sizeBytes,
      checksumSha256: row.checksumSha256,
      backupType: row.backupType,
      isEncrypted: row.isEncrypted,
      status: row.status,
      notes: row.notes,
      createdAt: row.createdAt,
      fileExists,
    };
  }

  getOverview(customDir?: string | null): BackupOverview {
    const rows = this.dbContext.db
      .select()
      .from(backupHistory)
      .orderBy(desc(backupHistory.createdAt), desc(backupHistory.id))
      .all();

    let dbSizeBytes = 0;
    try {
      if (this.dbContext.dbPath !== ':memory:' && fs.existsSync(this.dbContext.dbPath)) {
        dbSizeBytes = fs.statSync(this.dbContext.dbPath).size;
      }
    } catch {
      dbSizeBytes = 0;
    }

    const records = rows.map((r) => this.mapRow(r));
    return {
      dbPath: this.dbContext.dbPath,
      dbSizeBytes,
      defaultBackupDir: customDir?.trim() || this.defaultBackupDir,
      totalBackups: records.length,
      lastBackupAt: records[0]?.createdAt ?? null,
      records,
    };
  }

  getById(id: number): BackupRecord | null {
    const row = this.dbContext.db
      .select()
      .from(backupHistory)
      .where(eq(backupHistory.id, id))
      .get();
    return row ? this.mapRow(row) : null;
  }

  async createBackup(options?: {
    backupType?: BackupType;
    notes?: string | null;
    customFolder?: string | null;
    recordInHistory?: boolean;
  }): Promise<BackupRecord> {
    const backupType: BackupType = options?.backupType ?? 'manual';
    const targetDir = this.getBackupDir(options?.customFolder);
    const destPath = path.join(targetDir, buildBackupFilename(backupType));
    const now = new Date().toISOString();

    await this.dbContext.sqlite.backup(destPath);

    const sizeBytes = fs.statSync(destPath).size;
    const checksumSha256 = computeFileSha256(destPath);
    const verify = validateSqliteBackupFile(destPath, checksumSha256);
    const status = verify.valid ? 'verified' : 'failed';

    if (options?.recordInHistory === false) {
      return {
        id: 0,
        filePath: destPath,
        fileName: path.basename(destPath),
        sizeBytes,
        checksumSha256,
        backupType,
        isEncrypted: false,
        status,
        notes: options?.notes ?? null,
        createdAt: now,
        fileExists: true,
      };
    }

    const inserted = this.dbContext.db
      .insert(backupHistory)
      .values({
        filePath: destPath,
        sizeBytes,
        checksumSha256,
        backupType,
        isEncrypted: false,
        status,
        notes: options?.notes ?? null,
        createdAt: now,
      })
      .returning()
      .get();

    recordAuditEvent(this.dbContext.db, {
      action: 'backup.create',
      entityType: 'backup',
      entityId: String(inserted.id),
      metadata: { backupType, sizeBytes, status },
    });

    return this.mapRow(inserted);
  }

  verifyBackup(id: number): BackupVerifyResult {
    const record = this.getById(id);
    if (!record) {
      throw new Error('BACKUP_NOT_FOUND');
    }
    const result = validateSqliteBackupFile(record.filePath, record.checksumSha256);
    const newStatus = result.valid ? 'verified' : 'failed';
    this.dbContext.db
      .update(backupHistory)
      .set({ status: newStatus })
      .where(eq(backupHistory.id, id))
      .run();

    recordAuditEvent(this.dbContext.db, {
      action: 'backup.verify',
      entityType: 'backup',
      entityId: String(id),
      metadata: { valid: result.valid },
    });

    return { id, ...result };
  }

  deleteBackup(id: number): { deleted: boolean } {
    const record = this.getById(id);
    if (!record) {
      throw new Error('BACKUP_NOT_FOUND');
    }
    if (fs.existsSync(record.filePath)) {
      try {
        fs.unlinkSync(record.filePath);
      } catch {
        // continue removing history row
      }
    }
    this.dbContext.db.delete(backupHistory).where(eq(backupHistory.id, id)).run();
    recordAuditEvent(this.dbContext.db, {
      action: 'backup.delete',
      entityType: 'backup',
      entityId: String(id),
    });
    return { deleted: true };
  }

  async restoreFromFile(
    sourcePath: string,
    options?: { expectedChecksum?: string | null; customFolder?: string | null }
  ): Promise<BackupRestoreResult> {
    if (this.dbContext.dbPath === ':memory:') {
      throw new Error('RESTORE_NOT_SUPPORTED_IN_MEMORY');
    }

    const check = validateSqliteBackupFile(sourcePath, options?.expectedChecksum);
    if (!check.valid) {
      throw new Error(`INVALID_BACKUP: ${check.error || 'Backup integrity check failed.'}`);
    }

    // 1. Always capture a safety pre_restore backup before touching live DB
    const safety = await this.createBackup({
      backupType: 'pre_restore',
      notes: `Auto safety backup before restoring ${path.basename(sourcePath)}`,
      customFolder: options?.customFolder,
      recordInHistory: false,
    });

    // 2. Replace live DB atomically via checkpoint + close + copy + remove stale WAL/SHM
    const targetDbPath = this.dbContext.dbPath;
    try {
      this.dbContext.sqlite.pragma('wal_checkpoint(TRUNCATE)');
    } catch {
      // proceed to close
    }

    this.dbContext.close();
    fs.copyFileSync(sourcePath, targetDbPath);

    for (const suffix of ['-wal', '-shm']) {
      const sidecar = `${targetDbPath}${suffix}`;
      if (fs.existsSync(sidecar)) {
        try {
          fs.unlinkSync(sidecar);
        } catch {
          // ignore
        }
      }
    }

    return {
      restored: true,
      sourcePath,
      preRestoreBackupPath: safety.filePath,
      requiresRestart: true,
    };
  }
}
