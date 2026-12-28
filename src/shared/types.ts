import type { BanglaFontFamily } from './fonts';
export type { BanglaFontFamily };

export type Gender = 'male' | 'female' | 'other';
export type AppLanguage = 'en' | 'bn';
export type AppTheme = 'light' | 'dark';

export interface PatientRecord {
  id: number;
  patientCode: string;
  fullName: string;
  banglaName: string | null;
  dateOfBirth: string | null;
  ageYears: number | null;
  gender: Gender;
  phone: string;
  altPhone: string | null;
  address: string | null;
  bloodGroup: string | null;
  emergencyContact: string | null;
  knownAllergies: string | null;
  chronicConditions: string | null;
  notes: string | null;
  isArchived: boolean;
  archivedAt: string | null;
  registeredAt: string;
  createdAt: string;
  updatedAt: string;
  visitCount?: number;
  lastVisitDate?: string | null;
}

export interface DuplicatePatientMatch {
  id: number;
  patientCode: string;
  fullName: string;
  banglaName: string | null;
  phone: string;
  gender: Gender;
  ageYears: number | null;
  reason: 'phone' | 'name' | 'both';
}

export interface ChiefComplaintItem {
  complaint: string;
  duration: string;
}

export type ConsultationType = 'new_visit' | 'follow_up' | 'emergency' | 'review';
export type ConsultationStatus = 'draft' | 'finalized';

export interface ConsultationRecord {
  id: number;
  visitCode: string;
  patientId: number;
  visitDate: string;
  consultationType: ConsultationType;
  status: ConsultationStatus;
  chiefComplaints: string | null;
  chiefComplaintsJson: string | null;
  chiefComplaintsItems?: ChiefComplaintItem[];
  presentIllnessHistory: string | null;
  relevantMedicalHistory: string | null;
  previousDiseases: string | null;
  currentMedications: string | null;
  knownAllergiesSnapshot: string | null;
  familyHistory: string | null;
  personalHistory: string | null;
  bloodPressure: string | null;
  bpSystolic: number | null;
  bpDiastolic: number | null;
  pulse: number | null;
  temperatureF: number | null;
  respiratoryRate: number | null;
  oxygenSaturation: number | null;
  weightKg: number | null;
  heightCm: number | null;
  bmi: number | null;
  generalExamination: string | null;
  systemicExamination: string | null;
  clinicalExamination: string | null;
  diagnosis: string | null;
  additionalDiagnosis: string | null;
  investigationAdvice: string | null;
  doctorNotes: string | null;
  treatmentPlan: string | null;
  nonMedicationAdvice: string | null;
  followUpDate: string | null;
  followUpInstructions: string | null;
  revisionNumber: number;
  finalizedAt: string | null;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  patientName?: string;
  patientCode?: string;
  patientPhone?: string;
}

export interface ConsultationRevisionRecord {
  id: number;
  consultationId: number;
  revisionNumber: number;
  snapshotJson: string;
  editReason: string | null;
  createdAt: string;
}

export interface DashboardStats {
  totalPatients: number;
  todayPatients: number;
  todayConsultations: number;
  totalPrescriptions: number;
  monthConsultations: number;
  recentPatients: PatientRecord[];
  recentConsultations: ConsultationRecord[];
  upcomingAppointmentsCount: number;
}

export interface DoctorProfileRecord {
  id: number;
  fullName: string;
  banglaName: string | null;
  qualifications: string | null;
  bmdcRegNo: string | null;
  specialty: string | null;
  designation: string | null;
  phone: string | null;
  signatureLabel: string | null;
  profilePhoto: string | null;
  banglaQualifications?: string | null;
  banglaSpecialty?: string | null;
  banglaDesignation?: string | null;
  updatedAt: string;
}

export interface ChamberProfileRecord {
  id: number;
  chamberName: string;
  banglaChamberName: string | null;
  address: string | null;
  banglaAddress: string | null;
  phone: string | null;
  altPhone: string | null;
  visitingHours: string | null;
  logoPath: string | null;
  prescriptionFooter: string | null;
  updatedAt: string;
}

export interface PrescriptionPreferencesRecord {
  defaultLanguage: AppLanguage;
  paperSize: 'A4';
  showDoctorPhoto: boolean;
  showChamberLogo: boolean;
  showBmdcRegNo: boolean;
  footerText: string;
  signatureAreaText: string;
  signatureImage: string | null;
  showSignatureImage: boolean;
  warningSigns: string;
}

export interface ApplicationSettingsRecord {
  language: AppLanguage;
  theme: AppTheme;
  appLockEnabled: boolean;
  appLockTimeoutMinutes: number;
  backupLocation: string;
  banglaFont: BanglaFontFamily;
}

export interface SettingsBundle {
  doctorProfile: DoctorProfileRecord;
  chamberProfile: ChamberProfileRecord;
  prescriptionPreferences: PrescriptionPreferencesRecord;
  appSettings: ApplicationSettingsRecord;
  databaseStatus: {
    connected: boolean;
    migrationCount: number;
    encryptionEnabled: boolean;
  };
}

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  isPackaged: boolean;
  databaseReady: boolean;
  encryptionStatus: 'not_enabled_yet';
}

export type IpcResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string; fieldErrors?: Record<string, string> } };

export type MedicineSource = 'custom' | 'imported' | 'starter';
export type MedicineVerificationStatus =
  | 'unverified'
  | 'doctor_verified'
  | 'imported_unverified';

export interface MedicineRecord {
  id: number;
  brandName: string;
  banglaBrandName: string | null;
  genericName: string | null;
  strength: string | null;
  dosageForm: string | null;
  manufacturer: string | null;
  category: string | null;
  route: string | null;
  packSize: string | null;
  defaultInstructions: string | null;
  source: MedicineSource;
  sourceName: string | null;
  verificationStatus: MedicineVerificationStatus;
  isFavorite: boolean;
  usageCount: number;
  lastUsedAt: string | null;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MedicineFilterFacets {
  dosageForms: string[];
  manufacturers: string[];
  categories: string[];
}

export interface DuplicateMedicineMatch {
  id: number;
  brandName: string;
  banglaBrandName: string | null;
  genericName: string | null;
  strength: string | null;
  dosageForm: string | null;
  manufacturer: string | null;
  isArchived: boolean;
}

export interface MedicineCsvPreviewRow {
  rowNumber: number;
  brandName: string;
  banglaBrandName: string | null;
  genericName: string | null;
  strength: string | null;
  dosageForm: string | null;
  manufacturer: string | null;
  category: string | null;
  route: string | null;
  packSize: string | null;
  defaultInstructions: string | null;
  status: 'valid' | 'duplicate' | 'error';
  errors: string[];
  duplicateInfo?: string;
}

export interface MedicineCsvPreviewResult {
  missingBrandColumn: boolean;
  totalRows: number;
  validCount: number;
  duplicateCount: number;
  errorCount: number;
  rows: MedicineCsvPreviewRow[];
}

export interface MedicineCsvImportResult {
  importedCount: number;
  skippedDuplicates: number;
  errorCount: number;
  errors: { rowNumber: number; message: string }[];
}

export type PrescriptionStatus = 'draft' | 'finalized';
export type PrescriptionStatusFilter = 'all' | 'draft' | 'finalized' | 'archived';

export interface PrescriptionPatientSnapshot {
  id: number;
  patientCode: string;
  fullName: string;
  banglaName: string | null;
  ageYears: number | null;
  gender: Gender;
  phone: string;
  bloodGroup: string | null;
  knownAllergies: string | null;
  visitCode?: string | null;
  weightKg?: number | null;
  bloodPressure?: string | null;
  address?: string | null;
  chiefComplaints?: string | null;
  history?: string | null;
  pulse?: number | null;
  temperatureF?: number | null;
  oxygenSaturation?: number | null;
  clinicalFindings?: string | null;
}

export interface PrescriptionDoctorSnapshot {
  fullName: string;
  banglaName: string | null;
  qualifications: string | null;
  specialty: string | null;
  designation: string | null;
  bmdcRegNo: string | null;
  phone: string | null;
  signatureLabel: string | null;
  profilePhoto: string | null;
  showDoctorPhoto?: boolean;
  showBmdcRegNo?: boolean;
  signatureImage?: string | null;
  showSignatureImage?: boolean;
  banglaFont?: BanglaFontFamily;
  warningSigns?: string | null;
  banglaQualifications?: string | null;
  banglaSpecialty?: string | null;
  banglaDesignation?: string | null;
}

export interface PrescriptionChamberSnapshot {
  chamberName: string;
  banglaChamberName: string | null;
  address: string | null;
  banglaAddress: string | null;
  phone: string | null;
  altPhone: string | null;
  visitingHours: string | null;
  logoPath: string | null;
  prescriptionFooter: string | null;
  showChamberLogo?: boolean;
}

export interface PrescriptionItemRecord {
  id: number;
  prescriptionId: number;
  medicineId: number | null;
  sortOrder: number;
  medicineName: string;
  banglaBrandName: string | null;
  genericName: string | null;
  strength: string | null;
  dosageForm: string | null;
  manufacturer: string | null;
  dosage: string | null;
  route: string | null;
  frequency: string | null;
  timing: string | null;
  duration: string | null;
  quantity: string | null;
  instructions: string | null;
  isCustomInstruction: boolean;
  isCustomMedicine: boolean;
}

export interface PrescriptionRecord {
  id: number;
  prescriptionCode: string;
  patientId: number;
  consultationId: number | null;
  prescriptionDate: string;
  version: number;
  parentPrescriptionId: number | null;
  language: AppLanguage;
  status: PrescriptionStatus;
  patientSnapshotJson: string;
  doctorSnapshotJson: string;
  chamberSnapshotJson: string | null;
  patientSnapshot?: PrescriptionPatientSnapshot;
  doctorSnapshot?: PrescriptionDoctorSnapshot;
  chamberSnapshot?: PrescriptionChamberSnapshot | null;
  diagnosis: string | null;
  clinicalNotesSnapshot: string | null;
  showClinicalNotes: boolean;
  advice: string | null;
  investigations: string | null;
  followUpDate: string | null;
  followUpInstructions: string | null;
  footerText: string | null;
  revisionNumber: number;
  isArchived: boolean;
  archivedAt: string | null;
  usageRecordedAt: string | null;
  finalizedAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: PrescriptionItemRecord[];
  patientName?: string;
  patientCode?: string;
  visitCode?: string | null;
}

export interface PrescriptionRevisionRecord {
  id: number;
  prescriptionId: number;
  revisionNumber: number;
  snapshotJson: string;
  editReason: string | null;
  createdAt: string;
}

export interface PrescriptionPdfResult {
  saved: boolean;
  filePath?: string;
}

export type BackupType = 'manual' | 'scheduled' | 'pre_restore';
export type BackupStatus = 'completed' | 'failed' | 'verified';

export interface BackupRecord {
  id: number;
  filePath: string;
  fileName: string;
  sizeBytes: number;
  checksumSha256: string;
  backupType: BackupType;
  isEncrypted: boolean;
  status: BackupStatus;
  notes: string | null;
  createdAt: string;
  fileExists: boolean;
}

export interface BackupOverview {
  dbPath: string;
  dbSizeBytes: number;
  defaultBackupDir: string;
  totalBackups: number;
  lastBackupAt: string | null;
  records: BackupRecord[];
}

export interface BackupVerifyResult {
  id: number;
  valid: boolean;
  fileExists: boolean;
  checksumMatch: boolean;
  integrityCheck: string;
  missingTables: string[];
  error?: string;
}

export interface BackupRestoreResult {
  restored: boolean;
  sourcePath: string;
  preRestoreBackupPath?: string;
  requiresRestart: boolean;
  canceled?: boolean;
}

export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled';

export interface AppointmentRecord {
  id: number;
  patientId: number;
  patientName: string;
  patientCode: string;
  patientPhone: string;
  scheduledAt: string;
  status: AppointmentStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentStats {
  today: number;
  scheduled: number;
  completed: number;
  cancelled: number;
}

export interface ReportSummary {
  days: number;
  totalPatients: number;
  newPatients: number;
  totalConsultations: number;
  totalPrescriptions: number;
  finalizedPrescriptions: number;
  draftPrescriptions: number;
  totalAppointments: number;
  activeMedicines: number;
  genderBreakdown: {
    male: number;
    female: number;
    other: number;
  };
  topMedicines: Array<{
    medicineName: string;
    genericName: string | null;
    count: number;
  }>;
  dailyActivity: Array<{
    date: string;
    consultations: number;
    prescriptions: number;
  }>;
}

export interface SecurityStatus {
  enabled: boolean;
  hasPin: boolean;
  autoLockMinutes: number;
}
