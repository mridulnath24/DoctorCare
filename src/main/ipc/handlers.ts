import { app, dialog, ipcMain, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { ZodError } from 'zod';
import { IPC_CHANNELS } from '../../shared/ipcChannels';
import type { AppInfo, IpcResult } from '../../shared/types';
import {
  consultationIdSchema,
  createConsultationSchema,
  listConsultationsSchema,
  updateConsultationSchema,
} from '../../shared/validation/consultation';
import {
  checkDuplicatesSchema,
  createPatientSchema,
  listPatientsSchema,
  patientIdSchema,
  updatePatientSchema,
} from '../../shared/validation/patient';
import {
  applicationSettingsSchema,
  chamberProfileSchema,
  doctorProfileSchema,
  prescriptionPreferencesSchema,
} from '../../shared/validation/settings';
import type { DatabaseContext } from '../db/client';
import { ConsultationRepository } from '../db/repositories/consultationRepository';
import { DashboardRepository } from '../db/repositories/dashboardRepository';
import { PatientRepository } from '../db/repositories/patientRepository';
import { SettingsRepository } from '../db/repositories/settingsRepository';
import { MedicineRepository } from '../db/repositories/medicineRepository';
import { PrescriptionRepository } from '../db/repositories/prescriptionRepository';
import { BackupRepository } from '../db/repositories/backupRepository';
import { AppointmentRepository } from '../db/repositories/appointmentRepository';
import { ReportRepository } from '../db/repositories/reportRepository';
import { SecurityRepository } from '../db/repositories/securityRepository';
import {
  disablePinSchema,
  setAutoLockSchema,
  setPinSchema,
  verifyPinSchema,
} from '../../shared/validation/security';
import {
  appointmentIdSchema,
  createAppointmentSchema,
  listAppointmentsSchema,
  updateAppointmentSchema,
} from '../../shared/validation/appointment';
import { backupIdSchema, createBackupSchema, restoreBackupSchema } from '../../shared/validation/backup';
import { exportPrescriptionPdf, printPrescriptionNative } from '../pdf/prescriptionPdf';
import {
  createPrescriptionSchema,
  listPrescriptionsSchema,
  prescriptionIdSchema,
  updatePrescriptionSchema,
} from '../../shared/validation/prescription';
import { z } from 'zod';
import {
  checkMedicineDuplicatesSchema,
  createMedicineSchema,
  csvImportSchema,
  listMedicinesSchema,
  medicineIdSchema,
  toggleFavoriteSchema,
  updateMedicineSchema,
} from '../../shared/validation/medicine';

function formatZodErrors(error: ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

function wrapHandler<T>(fn: () => T): IpcResult<T> {
  try {
    return { ok: true, data: fn() };
  } catch (err) {
    if (err instanceof ZodError) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input provided.',
          fieldErrors: formatZodErrors(err),
        },
      };
    }
    if (err instanceof Error && err.message === 'PRESCRIPTION_NOT_FOUND') {
      return {
        ok: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Prescription record was not found.',
        },
      };
    }
    if (err instanceof Error && err.message === 'CONSULTATION_NOT_FOUND') {
      return {
        ok: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Linked consultation record was not found for this patient.',
        },
      };
    }
    if (err instanceof Error && err.message === 'INVALID_CURRENT_PIN') {
      return {
        ok: false,
        error: {
          code: 'INVALID_PIN',
          message: 'Current PIN is incorrect.',
        },
      };
    }
    if (err instanceof Error && err.message === 'PATIENT_NOT_FOUND') {
      return {
        ok: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Patient record was not found.',
        },
      };
    }
    // Never log patient payload data
    console.error('[IPC] Operation failed:', err instanceof Error ? err.message : 'Unknown error');
    return {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Could not complete the requested operation.',
      },
    };
  }
}

export function registerIpcHandlers(dbContext: DatabaseContext): void {
  const patientRepo = new PatientRepository(dbContext.db);
  const consultationRepo = new ConsultationRepository(dbContext.db);
  const dashboardRepo = new DashboardRepository(dbContext.db);
  const settingsRepo = new SettingsRepository(dbContext.db);
  const medicineRepo = new MedicineRepository(dbContext.db);
  const prescriptionRepo = new PrescriptionRepository(dbContext.db);
  const defaultBackupDir = path.join(app.getPath('userData'), 'backups');
  const backupRepo = new BackupRepository(dbContext, defaultBackupDir);
  const appointmentRepo = new AppointmentRepository(dbContext.db);
  const reportRepo = new ReportRepository(dbContext.db);
  const securityRepo = new SecurityRepository(dbContext.db);
  const resolveBackupDir = () => {
    try {
      return settingsRepo.getAll().appSettings.backupLocation || defaultBackupDir;
    } catch {
      return defaultBackupDir;
    }
  };

  ipcMain.handle(IPC_CHANNELS.APP_GET_INFO, (): IpcResult<AppInfo> =>
    wrapHandler(() => ({
      name: 'DoctorCare',
      version: app.getVersion(),
      platform: process.platform,
      isPackaged: app.isPackaged,
      databaseReady: true,
      encryptionStatus: 'not_enabled_yet',
    }))
  );

  ipcMain.handle(IPC_CHANNELS.DASHBOARD_GET_STATS, () =>
    wrapHandler(() => dashboardRepo.getStats())
  );

  ipcMain.handle(IPC_CHANNELS.PATIENTS_LIST, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = listPatientsSchema.parse(rawInput ?? {});
      return patientRepo.list(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.PATIENTS_GET, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = patientIdSchema.parse(rawInput);
      const patient = patientRepo.getById(input.id);
      if (!patient) {
        throw new Error('PATIENT_NOT_FOUND');
      }
      return patient;
    })
  );

  ipcMain.handle(IPC_CHANNELS.PATIENTS_CHECK_DUPLICATES, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = checkDuplicatesSchema.parse(rawInput);
      return patientRepo.checkDuplicates(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.PATIENTS_CREATE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = createPatientSchema.parse(rawInput);
      return patientRepo.create(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.PATIENTS_UPDATE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = updatePatientSchema.parse(rawInput);
      const updated = patientRepo.update(input);
      if (!updated) {
        throw new Error('PATIENT_NOT_FOUND');
      }
      return updated;
    })
  );

  ipcMain.handle(IPC_CHANNELS.PATIENTS_ARCHIVE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = patientIdSchema.parse(rawInput);
      const updated = patientRepo.setArchived(input.id, true);
      if (!updated) {
        throw new Error('PATIENT_NOT_FOUND');
      }
      return updated;
    })
  );

  ipcMain.handle(IPC_CHANNELS.PATIENTS_RESTORE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = patientIdSchema.parse(rawInput);
      const updated = patientRepo.setArchived(input.id, false);
      if (!updated) {
        throw new Error('PATIENT_NOT_FOUND');
      }
      return updated;
    })
  );

  ipcMain.handle(IPC_CHANNELS.CONSULTATIONS_LIST, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = listConsultationsSchema.parse(rawInput ?? {});
      return consultationRepo.list(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.CONSULTATIONS_LIST_BY_PATIENT, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = patientIdSchema.parse(rawInput);
      return consultationRepo.listByPatient(input.id);
    })
  );

  ipcMain.handle(IPC_CHANNELS.CONSULTATIONS_GET, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = consultationIdSchema.parse(rawInput);
      const record = consultationRepo.getById(input.id);
      if (!record) {
        throw new Error('PATIENT_NOT_FOUND');
      }
      return record;
    })
  );

  ipcMain.handle(IPC_CHANNELS.CONSULTATIONS_CREATE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = createConsultationSchema.parse(rawInput);
      return consultationRepo.create(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.CONSULTATIONS_UPDATE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = updateConsultationSchema.parse(rawInput);
      const updated = consultationRepo.update(input);
      if (!updated) {
        throw new Error('PATIENT_NOT_FOUND');
      }
      return updated;
    })
  );

  ipcMain.handle(IPC_CHANNELS.CONSULTATIONS_ARCHIVE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = consultationIdSchema.parse(rawInput);
      const updated = consultationRepo.setArchived(input.id, true);
      if (!updated) {
        throw new Error('PATIENT_NOT_FOUND');
      }
      return updated;
    })
  );

  ipcMain.handle(IPC_CHANNELS.CONSULTATIONS_RESTORE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = consultationIdSchema.parse(rawInput);
      const updated = consultationRepo.setArchived(input.id, false);
      if (!updated) {
        throw new Error('PATIENT_NOT_FOUND');
      }
      return updated;
    })
  );

  ipcMain.handle(IPC_CHANNELS.CONSULTATIONS_REVISIONS, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = consultationIdSchema.parse(rawInput);
      return consultationRepo.listRevisions(input.id);
    })
  );

  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET_ALL, () =>
    wrapHandler(() => settingsRepo.getAll())
  );

  ipcMain.handle(IPC_CHANNELS.SETTINGS_SAVE_DOCTOR, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = doctorProfileSchema.parse(rawInput);
      return settingsRepo.saveDoctorProfile(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.SETTINGS_SAVE_CHAMBER, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = chamberProfileSchema.parse(rawInput);
      return settingsRepo.saveChamberProfile(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.SETTINGS_SAVE_PRESCRIPTION_PREFS, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = prescriptionPreferencesSchema.parse(rawInput);
      return settingsRepo.savePrescriptionPreferences(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.SETTINGS_SAVE_APP_SETTINGS, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = applicationSettingsSchema.parse(rawInput);
      return settingsRepo.saveAppSettings(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.MEDICINES_LIST, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = listMedicinesSchema.parse(rawInput ?? {});
      return medicineRepo.list(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.MEDICINES_GET, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = medicineIdSchema.parse(rawInput);
      const med = medicineRepo.getById(input.id);
      if (!med) throw new Error('PATIENT_NOT_FOUND');
      return med;
    })
  );

  ipcMain.handle(IPC_CHANNELS.MEDICINES_FACETS, () =>
    wrapHandler(() => medicineRepo.getFilterFacets())
  );

  ipcMain.handle(IPC_CHANNELS.MEDICINES_RECENTLY_USED, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const limit = typeof rawInput === 'number' && rawInput > 0 ? Math.min(rawInput, 50) : 10;
      return medicineRepo.listRecentlyUsed(limit);
    })
  );

  ipcMain.handle(IPC_CHANNELS.MEDICINES_CHECK_DUPLICATES, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = checkMedicineDuplicatesSchema.parse(rawInput);
      return medicineRepo.checkDuplicates(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.MEDICINES_CREATE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = createMedicineSchema.parse(rawInput);
      return medicineRepo.create(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.MEDICINES_UPDATE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = updateMedicineSchema.parse(rawInput);
      const updated = medicineRepo.update(input);
      if (!updated) throw new Error('PATIENT_NOT_FOUND');
      return updated;
    })
  );

  ipcMain.handle(IPC_CHANNELS.MEDICINES_TOGGLE_FAVORITE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = toggleFavoriteSchema.parse(rawInput);
      const updated = medicineRepo.toggleFavorite(input.id, input.isFavorite);
      if (!updated) throw new Error('PATIENT_NOT_FOUND');
      return updated;
    })
  );

  ipcMain.handle(IPC_CHANNELS.MEDICINES_ARCHIVE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = medicineIdSchema.parse(rawInput);
      const updated = medicineRepo.setArchived(input.id, true);
      if (!updated) throw new Error('PATIENT_NOT_FOUND');
      return updated;
    })
  );

  ipcMain.handle(IPC_CHANNELS.MEDICINES_RESTORE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = medicineIdSchema.parse(rawInput);
      const updated = medicineRepo.setArchived(input.id, false);
      if (!updated) throw new Error('PATIENT_NOT_FOUND');
      return updated;
    })
  );

  ipcMain.handle(IPC_CHANNELS.MEDICINES_PREVIEW_CSV, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const csvText = z.object({ csvText: z.string().min(1).max(5_000_000) }).parse(rawInput).csvText;
      return medicineRepo.previewCsvImport(csvText);
    })
  );

  ipcMain.handle(IPC_CHANNELS.MEDICINES_IMPORT_CSV, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = csvImportSchema.parse(rawInput);
      return medicineRepo.importCsv(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.MEDICINES_EXPORT_CSV, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const scope = z.object({ scope: z.enum(['all', 'custom', 'favorites']).default('all') }).parse(rawInput ?? {}).scope;
      return medicineRepo.exportCsv(scope);
    })
  );

  ipcMain.handle(IPC_CHANNELS.MEDICINES_CSV_TEMPLATE, () =>
    wrapHandler(() => medicineRepo.getCsvTemplate())
  );

  // Prescriptions (Phase 5)
  ipcMain.handle(IPC_CHANNELS.PRESCRIPTIONS_LIST, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = listPrescriptionsSchema.parse(rawInput ?? {});
      return prescriptionRepo.list(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.PRESCRIPTIONS_LIST_BY_PATIENT, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const { id } = prescriptionIdSchema.parse(rawInput);
      return prescriptionRepo.listByPatient(id);
    })
  );

  ipcMain.handle(IPC_CHANNELS.PRESCRIPTIONS_LIST_BY_CONSULTATION, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const { id } = prescriptionIdSchema.parse(rawInput);
      return prescriptionRepo.listByConsultation(id);
    })
  );

  ipcMain.handle(IPC_CHANNELS.PRESCRIPTIONS_GET, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const { id } = prescriptionIdSchema.parse(rawInput);
      const rx = prescriptionRepo.getById(id);
      if (!rx) throw new Error('PRESCRIPTION_NOT_FOUND');
      return rx;
    })
  );

  ipcMain.handle(IPC_CHANNELS.PRESCRIPTIONS_CREATE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = createPrescriptionSchema.parse(rawInput);
      return prescriptionRepo.create(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.PRESCRIPTIONS_UPDATE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = updatePrescriptionSchema.parse(rawInput);
      return prescriptionRepo.update(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.PRESCRIPTIONS_DUPLICATE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const { id } = prescriptionIdSchema.parse(rawInput);
      return prescriptionRepo.duplicateAsDraft(id);
    })
  );

  ipcMain.handle(IPC_CHANNELS.PRESCRIPTIONS_ARCHIVE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const { id } = prescriptionIdSchema.parse(rawInput);
      return prescriptionRepo.archive(id);
    })
  );

  ipcMain.handle(IPC_CHANNELS.PRESCRIPTIONS_RESTORE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const { id } = prescriptionIdSchema.parse(rawInput);
      return prescriptionRepo.restore(id);
    })
  );

  ipcMain.handle(IPC_CHANNELS.PRESCRIPTIONS_DELETE_PERMANENT, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const { id } = prescriptionIdSchema.parse(rawInput);
      return prescriptionRepo.deletePermanent(id);
    })
  );

  ipcMain.handle(IPC_CHANNELS.PRESCRIPTIONS_REVISIONS, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const { id } = prescriptionIdSchema.parse(rawInput);
      return prescriptionRepo.listRevisions(id);
    })
  );

  ipcMain.handle(IPC_CHANNELS.PRESCRIPTIONS_EXPORT_PDF, async (_event, rawInput: unknown) => {
    try {
      const { id } = prescriptionIdSchema.parse(rawInput);
      const rx = prescriptionRepo.getById(id);
      if (!rx) throw new Error('PRESCRIPTION_NOT_FOUND');
      const result = await exportPrescriptionPdf(rx);
      return { ok: true, data: result };
    } catch (err) {
      if (err instanceof ZodError) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid prescription ID.',
            fieldErrors: formatZodErrors(err),
          },
        };
      }
      console.error('[IPC] PDF export failed:', err instanceof Error ? err.message : 'Unknown error');
      return {
        ok: false,
        error: { code: 'PDF_ERROR', message: 'Failed to export prescription PDF.' },
      };
    }
  });

  ipcMain.handle(IPC_CHANNELS.PRESCRIPTIONS_PRINT, async (_event, rawInput: unknown) => {
    try {
      const { id } = prescriptionIdSchema.parse(rawInput);
      const rx = prescriptionRepo.getById(id);
      if (!rx) throw new Error('PRESCRIPTION_NOT_FOUND');
      const result = await printPrescriptionNative(rx);
      return { ok: true, data: result };
    } catch (err) {
      console.error('[IPC] Print failed:', err instanceof Error ? err.message : 'Unknown error');
      return {
        ok: false,
        error: { code: 'PRINT_ERROR', message: 'Failed to print prescription.' },
      };
    }
  });

  // --- Phase 6: Backup & Restore ---
  ipcMain.handle(IPC_CHANNELS.BACKUP_GET_OVERVIEW, () =>
    wrapHandler(() => backupRepo.getOverview(resolveBackupDir()))
  );

  ipcMain.handle(IPC_CHANNELS.BACKUP_CREATE, async (_event, rawInput: unknown) => {
    try {
      const input = createBackupSchema.parse(rawInput ?? {});
      const record = await backupRepo.createBackup({
        backupType: 'manual',
        notes: input.notes ?? null,
        customFolder: input.customFolder ?? resolveBackupDir(),
      });
      return { ok: true, data: record };
    } catch (err) {
      console.error('[IPC] Backup create failed:', err instanceof Error ? err.message : 'Unknown');
      return {
        ok: false,
        error: {
          code: 'BACKUP_ERROR',
          message: err instanceof Error ? err.message : 'Failed to create backup.',
        },
      };
    }
  });

  ipcMain.handle(IPC_CHANNELS.BACKUP_VERIFY, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const { id } = backupIdSchema.parse(rawInput);
      return backupRepo.verifyBackup(id);
    })
  );

  ipcMain.handle(IPC_CHANNELS.BACKUP_DELETE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const { id } = backupIdSchema.parse(rawInput);
      return backupRepo.deleteBackup(id);
    })
  );

  ipcMain.handle(IPC_CHANNELS.BACKUP_CHOOSE_FOLDER, async () => {
    try {
      const result = await dialog.showOpenDialog({
        title: 'Select Backup Folder',
        defaultPath: resolveBackupDir(),
        properties: ['openDirectory', 'createDirectory'],
      });
      if (result.canceled || result.filePaths.length === 0) {
        return { ok: true, data: { canceled: true as const, folder: null as string | null } };
      }
      const folder = result.filePaths[0];
      const current = settingsRepo.getAll().appSettings;
      settingsRepo.saveAppSettings({ ...current, backupLocation: folder });
      return { ok: true, data: { canceled: false as const, folder } };
    } catch (err) {
      return {
        ok: false,
        error: { code: 'DIALOG_ERROR', message: err instanceof Error ? err.message : 'Could not select folder.' },
      };
    }
  });

  ipcMain.handle(IPC_CHANNELS.BACKUP_OPEN_FOLDER, async () => {
    try {
      const dir = backupRepo.getBackupDir(resolveBackupDir());
      await shell.openPath(dir);
      return { ok: true, data: { opened: true, folder: dir } };
    } catch (err) {
      return {
        ok: false,
        error: { code: 'OPEN_FOLDER_ERROR', message: err instanceof Error ? err.message : 'Could not open folder.' },
      };
    }
  });

  ipcMain.handle(IPC_CHANNELS.BACKUP_EXPORT_COPY, async (_event, rawInput: unknown) => {
    try {
      const { id } = backupIdSchema.parse(rawInput);
      const record = backupRepo.getById(id);
      if (!record || !fs.existsSync(record.filePath)) {
        return { ok: false, error: { code: 'NOT_FOUND', message: 'Backup file not found on disk.' } };
      }
      const { canceled, filePath } = await dialog.showSaveDialog({
        title: 'Export Backup Copy',
        defaultPath: path.join(app.getPath('documents'), record.fileName),
        filters: [{ name: 'SQLite Backup', extensions: ['sqlite', 'db'] }],
      });
      if (canceled || !filePath) {
        return { ok: true, data: { saved: false } };
      }
      fs.copyFileSync(record.filePath, filePath);
      return { ok: true, data: { saved: true, filePath } };
    } catch (err) {
      return {
        ok: false,
        error: { code: 'EXPORT_ERROR', message: err instanceof Error ? err.message : 'Could not export backup copy.' },
      };
    }
  });

  ipcMain.handle(IPC_CHANNELS.BACKUP_RESTORE, async (_event, rawInput: unknown) => {
    try {
      const { id } = restoreBackupSchema.parse(rawInput);
      const record = backupRepo.getById(id);
      if (!record) {
        return { ok: false, error: { code: 'NOT_FOUND', message: 'Backup record not found.' } };
      }
      const result = await backupRepo.restoreFromFile(record.filePath, {
        expectedChecksum: record.checksumSha256,
        customFolder: resolveBackupDir(),
      });
      setTimeout(() => {
        app.relaunch();
        app.exit(0);
      }, 600);
      return { ok: true, data: result };
    } catch (err) {
      console.error('[IPC] Backup restore failed:', err instanceof Error ? err.message : 'Unknown');
      return {
        ok: false,
        error: { code: 'RESTORE_ERROR', message: err instanceof Error ? err.message : 'Restore failed.' },
      };
    }
  });

  ipcMain.handle(IPC_CHANNELS.BACKUP_RESTORE_FROM_FILE, async () => {
    try {
      const pick = await dialog.showOpenDialog({
        title: 'Select Backup File to Restore',
        defaultPath: resolveBackupDir(),
        properties: ['openFile'],
        filters: [{ name: 'SQLite Backup', extensions: ['sqlite', 'db'] }],
      });
      if (pick.canceled || pick.filePaths.length === 0) {
        return {
          ok: true,
          data: { restored: false, sourcePath: '', requiresRestart: false, canceled: true },
        };
      }
      const sourcePath = pick.filePaths[0];
      const result = await backupRepo.restoreFromFile(sourcePath, {
        customFolder: resolveBackupDir(),
      });
      setTimeout(() => {
        app.relaunch();
        app.exit(0);
      }, 600);
      return { ok: true, data: result };
    } catch (err) {
      console.error('[IPC] Restore from file failed:', err instanceof Error ? err.message : 'Unknown');
      return {
        ok: false,
        error: { code: 'RESTORE_ERROR', message: err instanceof Error ? err.message : 'Restore from file failed.' },
      };
    }
  });

  // --- Phase 7: Appointments & Reports ---
  ipcMain.handle(IPC_CHANNELS.APPOINTMENTS_GET_STATS, () =>
    wrapHandler(() => appointmentRepo.getStats())
  );

  ipcMain.handle(IPC_CHANNELS.APPOINTMENTS_LIST, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = listAppointmentsSchema.parse(rawInput ?? {});
      return appointmentRepo.list(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.APPOINTMENTS_CREATE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = createAppointmentSchema.parse(rawInput);
      return appointmentRepo.create(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.APPOINTMENTS_UPDATE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const input = updateAppointmentSchema.parse(rawInput);
      return appointmentRepo.update(input);
    })
  );

  ipcMain.handle(IPC_CHANNELS.APPOINTMENTS_DELETE, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const { id } = appointmentIdSchema.parse(rawInput);
      return appointmentRepo.delete(id);
    })
  );

  ipcMain.handle(IPC_CHANNELS.REPORTS_GET_SUMMARY, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const parsed = z.object({ days: z.number().int().min(0).max(3650).optional().default(30) }).parse(rawInput ?? {});
      return reportRepo.getSummary(parsed.days);
    })
  );

  // --- Phase 8: App Lock & PIN Security ---
  ipcMain.handle(IPC_CHANNELS.SECURITY_GET_STATUS, () =>
    wrapHandler(() => securityRepo.getStatus())
  );

  ipcMain.handle(IPC_CHANNELS.SECURITY_SET_PIN, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const parsed = setPinSchema.parse(rawInput);
      return securityRepo.setPin(parsed.newPin, parsed.currentPin);
    })
  );

  ipcMain.handle(IPC_CHANNELS.SECURITY_DISABLE_PIN, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const parsed = disablePinSchema.parse(rawInput);
      return securityRepo.disablePin(parsed.currentPin);
    })
  );

  ipcMain.handle(IPC_CHANNELS.SECURITY_VERIFY_PIN, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const parsed = verifyPinSchema.parse(rawInput);
      return { valid: securityRepo.verifyPin(parsed.pin) };
    })
  );

  ipcMain.handle(IPC_CHANNELS.SECURITY_SET_AUTO_LOCK, (_event, rawInput: unknown) =>
    wrapHandler(() => {
      const parsed = setAutoLockSchema.parse(rawInput);
      return securityRepo.setAutoLockMinutes(parsed.minutes);
    })
  );
}
