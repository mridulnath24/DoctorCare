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
} from '@shared/types';
import type {
  CreateConsultationInput,
  ListConsultationsInput,
  UpdateConsultationInput,
} from '@shared/validation/consultation';
import type {
  CheckDuplicatesInput,
  CreatePatientInput,
  ListPatientsInput,
  UpdatePatientInput,
} from '@shared/validation/patient';
import type {
  ApplicationSettingsInput,
  ChamberProfileInput,
  DoctorProfileInput,
  PrescriptionPreferencesInput,
} from '@shared/validation/settings';
import type {
  CheckMedicineDuplicatesInput,
  CreateMedicineInput,
  CsvImportInput,
  ListMedicinesInput,
  UpdateMedicineInput,
} from '@shared/validation/medicine';
import type {
  CreateBackupInput,
} from '@shared/validation/backup';
import type {
  CreateAppointmentInput,
  ListAppointmentsInput,
  UpdateAppointmentInput,
} from '@shared/validation/appointment';
import type {
  CreatePrescriptionInput,
  ListPrescriptionsInput,
  UpdatePrescriptionInput,
} from '@shared/validation/prescription';

function requireBridge() {
  if (!window.doctorCareAPI) {
    throw new Error('BRIDGE_UNAVAILABLE');
  }
  return window.doctorCareAPI;
}

export function isDesktopBridgeAvailable(): boolean {
  return Boolean(window.doctorCareAPI);
}

export async function unwrapResult<T>(promise: Promise<IpcResult<T>>): Promise<T> {
  const res = await promise;
  if (!res.ok) {
    const error = new Error(res.error.message) as Error & {
      code?: string;
      fieldErrors?: Record<string, string>;
    };
    error.code = res.error.code;
    error.fieldErrors = res.error.fieldErrors;
    throw error;
  }
  return res.data;
}

export const doctorCareApi = {
  getAppInfo: (): Promise<AppInfo> => unwrapResult(requireBridge().app.getInfo()),
  getDashboardStats: (): Promise<DashboardStats> =>
    unwrapResult(requireBridge().dashboard.getStats()),
  listPatients: (
    input?: Partial<ListPatientsInput>
  ): Promise<{ items: PatientRecord[]; total: number }> =>
    unwrapResult(requireBridge().patients.list(input)),
  getPatient: (id: number): Promise<PatientRecord> =>
    unwrapResult(requireBridge().patients.get(id)),
  checkDuplicatePatients: (input: CheckDuplicatesInput): Promise<DuplicatePatientMatch[]> =>
    unwrapResult(requireBridge().patients.checkDuplicates(input)),
  createPatient: (input: CreatePatientInput): Promise<PatientRecord> =>
    unwrapResult(requireBridge().patients.create(input)),
  updatePatient: (input: UpdatePatientInput): Promise<PatientRecord> =>
    unwrapResult(requireBridge().patients.update(input)),
  archivePatient: (id: number): Promise<PatientRecord> =>
    unwrapResult(requireBridge().patients.archive(id)),
  restorePatient: (id: number): Promise<PatientRecord> =>
    unwrapResult(requireBridge().patients.restore(id)),
  listConsultations: (
    input?: Partial<ListConsultationsInput>
  ): Promise<{ items: ConsultationRecord[]; total: number }> =>
    unwrapResult(requireBridge().consultations.list(input)),
  listConsultationsByPatient: (patientId: number): Promise<ConsultationRecord[]> =>
    unwrapResult(requireBridge().consultations.listByPatient(patientId)),
  getConsultation: (id: number): Promise<ConsultationRecord> =>
    unwrapResult(requireBridge().consultations.get(id)),
  createConsultation: (input: CreateConsultationInput): Promise<ConsultationRecord> =>
    unwrapResult(requireBridge().consultations.create(input)),
  updateConsultation: (input: UpdateConsultationInput): Promise<ConsultationRecord> =>
    unwrapResult(requireBridge().consultations.update(input)),
  archiveConsultation: (id: number): Promise<ConsultationRecord> =>
    unwrapResult(requireBridge().consultations.archive(id)),
  restoreConsultation: (id: number): Promise<ConsultationRecord> =>
    unwrapResult(requireBridge().consultations.restore(id)),
  getConsultationRevisions: (id: number): Promise<ConsultationRevisionRecord[]> =>
    unwrapResult(requireBridge().consultations.revisions(id)),
  listMedicines: (
    input?: Partial<ListMedicinesInput>
  ): Promise<{ items: MedicineRecord[]; total: number }> =>
    unwrapResult(requireBridge().medicines.list(input)),
  getMedicine: (id: number): Promise<MedicineRecord> =>
    unwrapResult(requireBridge().medicines.get(id)),
  getMedicineFacets: (): Promise<MedicineFilterFacets> =>
    unwrapResult(requireBridge().medicines.facets()),
  listRecentlyUsedMedicines: (limit?: number): Promise<MedicineRecord[]> =>
    unwrapResult(requireBridge().medicines.recentlyUsed(limit)),
  checkMedicineDuplicates: (
    input: CheckMedicineDuplicatesInput
  ): Promise<DuplicateMedicineMatch[]> =>
    unwrapResult(requireBridge().medicines.checkDuplicates(input)),
  createMedicine: (input: CreateMedicineInput): Promise<MedicineRecord> =>
    unwrapResult(requireBridge().medicines.create(input)),
  updateMedicine: (input: UpdateMedicineInput): Promise<MedicineRecord> =>
    unwrapResult(requireBridge().medicines.update(input)),
  toggleMedicineFavorite: (id: number, isFavorite: boolean): Promise<MedicineRecord> =>
    unwrapResult(requireBridge().medicines.toggleFavorite(id, isFavorite)),
  archiveMedicine: (id: number): Promise<MedicineRecord> =>
    unwrapResult(requireBridge().medicines.archive(id)),
  restoreMedicine: (id: number): Promise<MedicineRecord> =>
    unwrapResult(requireBridge().medicines.restore(id)),
  previewMedicineCsv: (csvText: string): Promise<MedicineCsvPreviewResult> =>
    unwrapResult(requireBridge().medicines.previewCsv(csvText)),
  importMedicineCsv: (input: CsvImportInput): Promise<MedicineCsvImportResult> =>
    unwrapResult(requireBridge().medicines.importCsv(input)),
  exportMedicineCsv: (scope: 'all' | 'custom' | 'favorites'): Promise<string> =>
    unwrapResult(requireBridge().medicines.exportCsv(scope)),
  getMedicineCsvTemplate: (): Promise<string> =>
    unwrapResult(requireBridge().medicines.csvTemplate()),
  listPrescriptions: (
    input?: Partial<ListPrescriptionsInput>
  ): Promise<{ items: PrescriptionRecord[]; total: number }> =>
    unwrapResult(requireBridge().prescriptions.list(input)),
  listPrescriptionsByPatient: (patientId: number): Promise<PrescriptionRecord[]> =>
    unwrapResult(requireBridge().prescriptions.listByPatient(patientId)),
  listPrescriptionsByConsultation: (consultationId: number): Promise<PrescriptionRecord[]> =>
    unwrapResult(requireBridge().prescriptions.listByConsultation(consultationId)),
  getPrescription: (id: number): Promise<PrescriptionRecord> =>
    unwrapResult(requireBridge().prescriptions.get(id)),
  createPrescription: (input: CreatePrescriptionInput): Promise<PrescriptionRecord> =>
    unwrapResult(requireBridge().prescriptions.create(input)),
  updatePrescription: (input: UpdatePrescriptionInput): Promise<PrescriptionRecord> =>
    unwrapResult(requireBridge().prescriptions.update(input)),
  duplicatePrescription: (id: number): Promise<PrescriptionRecord> =>
    unwrapResult(requireBridge().prescriptions.duplicate(id)),
  archivePrescription: (id: number): Promise<PrescriptionRecord> =>
    unwrapResult(requireBridge().prescriptions.archive(id)),
  restorePrescription: (id: number): Promise<PrescriptionRecord> =>
    unwrapResult(requireBridge().prescriptions.restore(id)),
  deletePrescriptionPermanent: (id: number): Promise<{ deleted: boolean; id: number }> =>
    unwrapResult(requireBridge().prescriptions.deletePermanent(id)),
  getPrescriptionRevisions: (id: number): Promise<PrescriptionRevisionRecord[]> =>
    unwrapResult(requireBridge().prescriptions.revisions(id)),
  exportPrescriptionPdf: (id: number): Promise<PrescriptionPdfResult> =>
    unwrapResult(requireBridge().prescriptions.exportPdf(id)),
  printPrescription: (id: number): Promise<{ printed: boolean }> =>
    unwrapResult(requireBridge().prescriptions.print(id)),
  getSettings: (): Promise<SettingsBundle> => unwrapResult(requireBridge().settings.getAll()),
  saveDoctorProfile: (input: DoctorProfileInput): Promise<DoctorProfileRecord> =>
    unwrapResult(requireBridge().settings.saveDoctorProfile(input)),
  saveChamberProfile: (input: ChamberProfileInput): Promise<ChamberProfileRecord> =>
    unwrapResult(requireBridge().settings.saveChamberProfile(input)),
  savePrescriptionPreferences: (
    input: PrescriptionPreferencesInput
  ): Promise<PrescriptionPreferencesRecord> =>
    unwrapResult(requireBridge().settings.savePrescriptionPreferences(input)),
  saveAppSettings: (input: ApplicationSettingsInput): Promise<ApplicationSettingsRecord> =>
    unwrapResult(requireBridge().settings.saveAppSettings(input)),
  getBackupOverview: (): Promise<BackupOverview> =>
    unwrapResult(requireBridge().backup.getOverview()),
  createBackup: (input?: CreateBackupInput): Promise<BackupRecord> =>
    unwrapResult(requireBridge().backup.create(input)),
  verifyBackup: (id: number): Promise<BackupVerifyResult> =>
    unwrapResult(requireBridge().backup.verify(id)),
  deleteBackup: (id: number): Promise<{ deleted: boolean }> =>
    unwrapResult(requireBridge().backup.delete(id)),
  restoreBackup: (id: number): Promise<BackupRestoreResult> =>
    unwrapResult(requireBridge().backup.restore(id)),
  restoreBackupFromFile: (): Promise<BackupRestoreResult> =>
    unwrapResult(requireBridge().backup.restoreFromFile()),
  exportBackupCopy: (id: number): Promise<{ saved: boolean; filePath?: string }> =>
    unwrapResult(requireBridge().backup.exportCopy(id)),
  chooseBackupFolder: (): Promise<{ canceled: boolean; folder: string | null }> =>
    unwrapResult(requireBridge().backup.chooseFolder()),
  openBackupFolder: (): Promise<{ opened: boolean; folder: string }> =>
    unwrapResult(requireBridge().backup.openFolder()),
  getAppointmentStats: (): Promise<AppointmentStats> =>
    unwrapResult(requireBridge().appointments.getStats()),
  listAppointments: (
    input?: Partial<ListAppointmentsInput>
  ): Promise<{ items: AppointmentRecord[]; total: number }> =>
    unwrapResult(requireBridge().appointments.list(input)),
  createAppointment: (input: CreateAppointmentInput): Promise<AppointmentRecord> =>
    unwrapResult(requireBridge().appointments.create(input)),
  updateAppointment: (input: UpdateAppointmentInput): Promise<AppointmentRecord> =>
    unwrapResult(requireBridge().appointments.update(input)),
  deleteAppointment: (id: number): Promise<{ deleted: boolean }> =>
    unwrapResult(requireBridge().appointments.delete(id)),
  getReportSummary: (days?: number): Promise<ReportSummary> =>
    unwrapResult(requireBridge().reports.getSummary(days)),
  getSecurityStatus: (): Promise<SecurityStatus> =>
    unwrapResult(requireBridge().security.getStatus()),
  setSecurityPin: (newPin: string, currentPin?: string | null): Promise<SecurityStatus> =>
    unwrapResult(requireBridge().security.setPin(newPin, currentPin)),
  disableSecurityPin: (currentPin: string): Promise<SecurityStatus> =>
    unwrapResult(requireBridge().security.disablePin(currentPin)),
  verifySecurityPin: (pin: string): Promise<{ valid: boolean }> =>
    unwrapResult(requireBridge().security.verifyPin(pin)),
  setSecurityAutoLock: (minutes: number): Promise<SecurityStatus> =>
    unwrapResult(requireBridge().security.setAutoLockMinutes(minutes)),
};
