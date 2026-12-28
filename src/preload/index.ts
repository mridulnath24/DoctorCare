import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../shared/ipcChannels';
import type {
  AppInfo,
  ApplicationSettingsRecord,
  ChamberProfileRecord,
  ConsultationRecord,
  ConsultationRevisionRecord,
  DashboardStats,
  DoctorProfileRecord,
  DuplicatePatientMatch,
  IpcResult,
  PatientRecord,
  PrescriptionPreferencesRecord,
  SettingsBundle,
  DuplicateMedicineMatch,
  MedicineCsvImportResult,
  MedicineCsvPreviewResult,
  MedicineFilterFacets,
  MedicineRecord,
  PrescriptionPdfResult,
  PrescriptionRecord,
  PrescriptionRevisionRecord,
  BackupOverview,
  BackupRecord,
  BackupVerifyResult,
  BackupRestoreResult,
  AppointmentRecord,
  AppointmentStats,
  ReportSummary,
  SecurityStatus,
} from '../shared/types';
import type {
  CreateConsultationInput,
  ListConsultationsInput,
  UpdateConsultationInput,
} from '../shared/validation/consultation';
import type {
  CheckDuplicatesInput,
  CreatePatientInput,
  ListPatientsInput,
  UpdatePatientInput,
} from '../shared/validation/patient';
import type {
  ApplicationSettingsInput,
  ChamberProfileInput,
  DoctorProfileInput,
  PrescriptionPreferencesInput,
} from '../shared/validation/settings';
import type {
  CheckMedicineDuplicatesInput,
  CreateMedicineInput,
  CsvImportInput,
  ListMedicinesInput,
  UpdateMedicineInput,
} from '../shared/validation/medicine';
import type {
  CreateBackupInput,
} from '../shared/validation/backup';
import type {
  CreateAppointmentInput,
  ListAppointmentsInput,
  UpdateAppointmentInput,
} from '../shared/validation/appointment';
import type {
  CreatePrescriptionInput,
  ListPrescriptionsInput,
  UpdatePrescriptionInput,
} from '../shared/validation/prescription';

export interface DoctorCareBridgeAPI {
  app: {
    getInfo: () => Promise<IpcResult<AppInfo>>;
  };
  dashboard: {
    getStats: () => Promise<IpcResult<DashboardStats>>;
  };
  patients: {
    list: (
      input?: Partial<ListPatientsInput>
    ) => Promise<IpcResult<{ items: PatientRecord[]; total: number }>>;
    get: (id: number) => Promise<IpcResult<PatientRecord>>;
    checkDuplicates: (
      input: CheckDuplicatesInput
    ) => Promise<IpcResult<DuplicatePatientMatch[]>>;
    create: (input: CreatePatientInput) => Promise<IpcResult<PatientRecord>>;
    update: (input: UpdatePatientInput) => Promise<IpcResult<PatientRecord>>;
    archive: (id: number) => Promise<IpcResult<PatientRecord>>;
    restore: (id: number) => Promise<IpcResult<PatientRecord>>;
  };
  consultations: {
    list: (
      input?: Partial<ListConsultationsInput>
    ) => Promise<IpcResult<{ items: ConsultationRecord[]; total: number }>>;
    listByPatient: (patientId: number) => Promise<IpcResult<ConsultationRecord[]>>;
    get: (id: number) => Promise<IpcResult<ConsultationRecord>>;
    create: (input: CreateConsultationInput) => Promise<IpcResult<ConsultationRecord>>;
    update: (input: UpdateConsultationInput) => Promise<IpcResult<ConsultationRecord>>;
    archive: (id: number) => Promise<IpcResult<ConsultationRecord>>;
    restore: (id: number) => Promise<IpcResult<ConsultationRecord>>;
    revisions: (id: number) => Promise<IpcResult<ConsultationRevisionRecord[]>>;
  };
  medicines: {
    list: (
      input?: Partial<ListMedicinesInput>
    ) => Promise<IpcResult<{ items: MedicineRecord[]; total: number }>>;
    get: (id: number) => Promise<IpcResult<MedicineRecord>>;
    facets: () => Promise<IpcResult<MedicineFilterFacets>>;
    recentlyUsed: (limit?: number) => Promise<IpcResult<MedicineRecord[]>>;
    checkDuplicates: (
      input: CheckMedicineDuplicatesInput
    ) => Promise<IpcResult<DuplicateMedicineMatch[]>>;
    create: (input: CreateMedicineInput) => Promise<IpcResult<MedicineRecord>>;
    update: (input: UpdateMedicineInput) => Promise<IpcResult<MedicineRecord>>;
    toggleFavorite: (id: number, isFavorite: boolean) => Promise<IpcResult<MedicineRecord>>;
    archive: (id: number) => Promise<IpcResult<MedicineRecord>>;
    restore: (id: number) => Promise<IpcResult<MedicineRecord>>;
    previewCsv: (csvText: string) => Promise<IpcResult<MedicineCsvPreviewResult>>;
    importCsv: (input: CsvImportInput) => Promise<IpcResult<MedicineCsvImportResult>>;
    exportCsv: (scope: 'all' | 'custom' | 'favorites') => Promise<IpcResult<string>>;
    csvTemplate: () => Promise<IpcResult<string>>;
  };
  prescriptions: {
    list: (
      input?: Partial<ListPrescriptionsInput>
    ) => Promise<IpcResult<{ items: PrescriptionRecord[]; total: number }>>;
    listByPatient: (patientId: number) => Promise<IpcResult<PrescriptionRecord[]>>;
    listByConsultation: (consultationId: number) => Promise<IpcResult<PrescriptionRecord[]>>;
    get: (id: number) => Promise<IpcResult<PrescriptionRecord>>;
    create: (input: CreatePrescriptionInput) => Promise<IpcResult<PrescriptionRecord>>;
    update: (input: UpdatePrescriptionInput) => Promise<IpcResult<PrescriptionRecord>>;
    duplicate: (id: number) => Promise<IpcResult<PrescriptionRecord>>;
    archive: (id: number) => Promise<IpcResult<PrescriptionRecord>>;
    restore: (id: number) => Promise<IpcResult<PrescriptionRecord>>;
    deletePermanent: (id: number) => Promise<IpcResult<{ deleted: boolean; id: number }>>;
    revisions: (id: number) => Promise<IpcResult<PrescriptionRevisionRecord[]>>;
    exportPdf: (id: number) => Promise<IpcResult<PrescriptionPdfResult>>;
    print: (id: number) => Promise<IpcResult<{ printed: boolean }>>;
  };
  settings: {
    getAll: () => Promise<IpcResult<SettingsBundle>>;
    saveDoctorProfile: (
      input: DoctorProfileInput
    ) => Promise<IpcResult<DoctorProfileRecord>>;
    saveChamberProfile: (
      input: ChamberProfileInput
    ) => Promise<IpcResult<ChamberProfileRecord>>;
    savePrescriptionPreferences: (
      input: PrescriptionPreferencesInput
    ) => Promise<IpcResult<PrescriptionPreferencesRecord>>;
    saveAppSettings: (
      input: ApplicationSettingsInput
    ) => Promise<IpcResult<ApplicationSettingsRecord>>;
  };
  backup: {
    getOverview: () => Promise<IpcResult<BackupOverview>>;
    create: (input?: CreateBackupInput) => Promise<IpcResult<BackupRecord>>;
    verify: (id: number) => Promise<IpcResult<BackupVerifyResult>>;
    delete: (id: number) => Promise<IpcResult<{ deleted: boolean }>>;
    restore: (id: number) => Promise<IpcResult<BackupRestoreResult>>;
    restoreFromFile: () => Promise<IpcResult<BackupRestoreResult>>;
    exportCopy: (id: number) => Promise<IpcResult<{ saved: boolean; filePath?: string }>>;
    chooseFolder: () => Promise<IpcResult<{ canceled: boolean; folder: string | null }>>;
    openFolder: () => Promise<IpcResult<{ opened: boolean; folder: string }>>;
  };
  appointments: {
    getStats: () => Promise<IpcResult<AppointmentStats>>;
    list: (
      input?: Partial<ListAppointmentsInput>
    ) => Promise<IpcResult<{ items: AppointmentRecord[]; total: number }>>;
    create: (input: CreateAppointmentInput) => Promise<IpcResult<AppointmentRecord>>;
    update: (input: UpdateAppointmentInput) => Promise<IpcResult<AppointmentRecord>>;
    delete: (id: number) => Promise<IpcResult<{ deleted: boolean }>>;
  };
  reports: {
    getSummary: (days?: number) => Promise<IpcResult<ReportSummary>>;
  };
  security: {
    getStatus: () => Promise<IpcResult<SecurityStatus>>;
    setPin: (newPin: string, currentPin?: string | null) => Promise<IpcResult<SecurityStatus>>;
    disablePin: (currentPin: string) => Promise<IpcResult<SecurityStatus>>;
    verifyPin: (pin: string) => Promise<IpcResult<{ valid: boolean }>>;
    setAutoLockMinutes: (minutes: number) => Promise<IpcResult<SecurityStatus>>;
  };
}

const api: DoctorCareBridgeAPI = {
  app: {
    getInfo: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INFO),
  },
  dashboard: {
    getStats: () => ipcRenderer.invoke(IPC_CHANNELS.DASHBOARD_GET_STATS),
  },
  patients: {
    list: (input) => ipcRenderer.invoke(IPC_CHANNELS.PATIENTS_LIST, input ?? {}),
    get: (id) => ipcRenderer.invoke(IPC_CHANNELS.PATIENTS_GET, { id }),
    checkDuplicates: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.PATIENTS_CHECK_DUPLICATES, input),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.PATIENTS_CREATE, input),
    update: (input) => ipcRenderer.invoke(IPC_CHANNELS.PATIENTS_UPDATE, input),
    archive: (id) => ipcRenderer.invoke(IPC_CHANNELS.PATIENTS_ARCHIVE, { id }),
    restore: (id) => ipcRenderer.invoke(IPC_CHANNELS.PATIENTS_RESTORE, { id }),
  },
  consultations: {
    list: (input) => ipcRenderer.invoke(IPC_CHANNELS.CONSULTATIONS_LIST, input ?? {}),
    listByPatient: (patientId) =>
      ipcRenderer.invoke(IPC_CHANNELS.CONSULTATIONS_LIST_BY_PATIENT, { id: patientId }),
    get: (id) => ipcRenderer.invoke(IPC_CHANNELS.CONSULTATIONS_GET, { id }),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.CONSULTATIONS_CREATE, input),
    update: (input) => ipcRenderer.invoke(IPC_CHANNELS.CONSULTATIONS_UPDATE, input),
    archive: (id) => ipcRenderer.invoke(IPC_CHANNELS.CONSULTATIONS_ARCHIVE, { id }),
    restore: (id) => ipcRenderer.invoke(IPC_CHANNELS.CONSULTATIONS_RESTORE, { id }),
    revisions: (id) => ipcRenderer.invoke(IPC_CHANNELS.CONSULTATIONS_REVISIONS, { id }),
  },
  medicines: {
    list: (input) => ipcRenderer.invoke(IPC_CHANNELS.MEDICINES_LIST, input ?? {}),
    get: (id) => ipcRenderer.invoke(IPC_CHANNELS.MEDICINES_GET, { id }),
    facets: () => ipcRenderer.invoke(IPC_CHANNELS.MEDICINES_FACETS),
    recentlyUsed: (limit) => ipcRenderer.invoke(IPC_CHANNELS.MEDICINES_RECENTLY_USED, limit),
    checkDuplicates: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.MEDICINES_CHECK_DUPLICATES, input),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.MEDICINES_CREATE, input),
    update: (input) => ipcRenderer.invoke(IPC_CHANNELS.MEDICINES_UPDATE, input),
    toggleFavorite: (id, isFavorite) =>
      ipcRenderer.invoke(IPC_CHANNELS.MEDICINES_TOGGLE_FAVORITE, { id, isFavorite }),
    archive: (id) => ipcRenderer.invoke(IPC_CHANNELS.MEDICINES_ARCHIVE, { id }),
    restore: (id) => ipcRenderer.invoke(IPC_CHANNELS.MEDICINES_RESTORE, { id }),
    previewCsv: (csvText) =>
      ipcRenderer.invoke(IPC_CHANNELS.MEDICINES_PREVIEW_CSV, { csvText }),
    importCsv: (input) => ipcRenderer.invoke(IPC_CHANNELS.MEDICINES_IMPORT_CSV, input),
    exportCsv: (scope) => ipcRenderer.invoke(IPC_CHANNELS.MEDICINES_EXPORT_CSV, { scope }),
    csvTemplate: () => ipcRenderer.invoke(IPC_CHANNELS.MEDICINES_CSV_TEMPLATE),
  },
  prescriptions: {
    list: (input) => ipcRenderer.invoke(IPC_CHANNELS.PRESCRIPTIONS_LIST, input ?? {}),
    listByPatient: (patientId) =>
      ipcRenderer.invoke(IPC_CHANNELS.PRESCRIPTIONS_LIST_BY_PATIENT, { id: patientId }),
    listByConsultation: (consultationId) =>
      ipcRenderer.invoke(IPC_CHANNELS.PRESCRIPTIONS_LIST_BY_CONSULTATION, { id: consultationId }),
    get: (id) => ipcRenderer.invoke(IPC_CHANNELS.PRESCRIPTIONS_GET, { id }),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.PRESCRIPTIONS_CREATE, input),
    update: (input) => ipcRenderer.invoke(IPC_CHANNELS.PRESCRIPTIONS_UPDATE, input),
    duplicate: (id) => ipcRenderer.invoke(IPC_CHANNELS.PRESCRIPTIONS_DUPLICATE, { id }),
    archive: (id) => ipcRenderer.invoke(IPC_CHANNELS.PRESCRIPTIONS_ARCHIVE, { id }),
    restore: (id) => ipcRenderer.invoke(IPC_CHANNELS.PRESCRIPTIONS_RESTORE, { id }),
    deletePermanent: (id) => ipcRenderer.invoke(IPC_CHANNELS.PRESCRIPTIONS_DELETE_PERMANENT, { id }),
    revisions: (id) => ipcRenderer.invoke(IPC_CHANNELS.PRESCRIPTIONS_REVISIONS, { id }),
    exportPdf: (id) => ipcRenderer.invoke(IPC_CHANNELS.PRESCRIPTIONS_EXPORT_PDF, { id }),
    print: (id) => ipcRenderer.invoke(IPC_CHANNELS.PRESCRIPTIONS_PRINT, { id }),
  },
  settings: {
    getAll: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET_ALL),
    saveDoctorProfile: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE_DOCTOR, input),
    saveChamberProfile: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE_CHAMBER, input),
    savePrescriptionPreferences: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE_PRESCRIPTION_PREFS, input),
    saveAppSettings: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE_APP_SETTINGS, input),
  },
  backup: {
    getOverview: () => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_GET_OVERVIEW),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_CREATE, input ?? {}),
    verify: (id) => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_VERIFY, { id }),
    delete: (id) => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_DELETE, { id }),
    restore: (id) => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_RESTORE, { id }),
    restoreFromFile: () => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_RESTORE_FROM_FILE),
    exportCopy: (id) => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_EXPORT_COPY, { id }),
    chooseFolder: () => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_CHOOSE_FOLDER),
    openFolder: () => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_OPEN_FOLDER),
  },
  appointments: {
    getStats: () => ipcRenderer.invoke(IPC_CHANNELS.APPOINTMENTS_GET_STATS),
    list: (input) => ipcRenderer.invoke(IPC_CHANNELS.APPOINTMENTS_LIST, input ?? {}),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.APPOINTMENTS_CREATE, input),
    update: (input) => ipcRenderer.invoke(IPC_CHANNELS.APPOINTMENTS_UPDATE, input),
    delete: (id) => ipcRenderer.invoke(IPC_CHANNELS.APPOINTMENTS_DELETE, { id }),
  },
  reports: {
    getSummary: (days) => ipcRenderer.invoke(IPC_CHANNELS.REPORTS_GET_SUMMARY, { days: days ?? 30 }),
  },
  security: {
    getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.SECURITY_GET_STATUS),
    setPin: (newPin, currentPin) =>
      ipcRenderer.invoke(IPC_CHANNELS.SECURITY_SET_PIN, { newPin, currentPin: currentPin ?? null }),
    disablePin: (currentPin) =>
      ipcRenderer.invoke(IPC_CHANNELS.SECURITY_DISABLE_PIN, { currentPin }),
    verifyPin: (pin) => ipcRenderer.invoke(IPC_CHANNELS.SECURITY_VERIFY_PIN, { pin }),
    setAutoLockMinutes: (minutes) =>
      ipcRenderer.invoke(IPC_CHANNELS.SECURITY_SET_AUTO_LOCK, { minutes }),
  },
};

contextBridge.exposeInMainWorld('doctorCareAPI', api);
