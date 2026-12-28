import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core';

export const patients = sqliteTable(
  'patients',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    patientCode: text('patient_code').notNull().unique(),
    fullName: text('full_name').notNull(),
    banglaName: text('bangla_name'),
    dateOfBirth: text('date_of_birth'),
    ageYears: integer('age_years'),
    gender: text('gender', { enum: ['male', 'female', 'other'] }).notNull(),
    phone: text('phone').notNull(),
    altPhone: text('alt_phone'),
    address: text('address'),
    bloodGroup: text('blood_group'),
    emergencyContact: text('emergency_contact'),
    knownAllergies: text('known_allergies'),
    chronicConditions: text('chronic_conditions'),
    notes: text('notes'),
    isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
    archivedAt: text('archived_at'),
    registeredAt: text('registered_at').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    idxPatientsName: index('idx_patients_full_name').on(table.fullName),
    idxPatientsPhone: index('idx_patients_phone').on(table.phone),
    idxPatientsCode: index('idx_patients_code').on(table.patientCode),
    idxPatientsArchived: index('idx_patients_archived').on(table.isArchived),
  })
);

export const consultations = sqliteTable(
  'consultations',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    visitCode: text('visit_code').notNull().unique(),
    patientId: integer('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'restrict' }),
    visitDate: text('visit_date').notNull(),
    consultationType: text('consultation_type', {
      enum: ['new_visit', 'follow_up', 'emergency', 'review'],
    })
      .notNull()
      .default('new_visit'),
    status: text('status', { enum: ['draft', 'finalized'] })
      .notNull()
      .default('finalized'),
    chiefComplaints: text('chief_complaints'),
    chiefComplaintsJson: text('chief_complaints_json'),
    presentIllnessHistory: text('present_illness_history'),
    relevantMedicalHistory: text('relevant_medical_history'),
    previousDiseases: text('previous_diseases'),
    currentMedications: text('current_medications'),
    knownAllergiesSnapshot: text('known_allergies_snapshot'),
    familyHistory: text('family_history'),
    personalHistory: text('personal_history'),
    bloodPressure: text('blood_pressure'),
    bpSystolic: integer('bp_systolic'),
    bpDiastolic: integer('bp_diastolic'),
    pulse: integer('pulse'),
    temperatureF: real('temperature_f'),
    respiratoryRate: integer('respiratory_rate'),
    oxygenSaturation: integer('oxygen_saturation'),
    weightKg: real('weight_kg'),
    heightCm: real('height_cm'),
    bmi: real('bmi'),
    generalExamination: text('general_examination'),
    systemicExamination: text('systemic_examination'),
    clinicalExamination: text('clinical_examination'),
    diagnosis: text('diagnosis'),
    additionalDiagnosis: text('additional_diagnosis'),
    investigationAdvice: text('investigation_advice'),
    doctorNotes: text('doctor_notes'),
    treatmentPlan: text('treatment_plan'),
    nonMedicationAdvice: text('non_medication_advice'),
    followUpDate: text('follow_up_date'),
    followUpInstructions: text('follow_up_instructions'),
    revisionNumber: integer('revision_number').notNull().default(1),
    finalizedAt: text('finalized_at'),
    isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
    archivedAt: text('archived_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    idxConsultationsPatient: index('idx_consultations_patient_id').on(table.patientId),
    idxConsultationsDate: index('idx_consultations_visit_date').on(table.visitDate),
    idxConsultationsArchived: index('idx_consultations_archived').on(table.isArchived),
    idxConsultationsStatus: index('idx_consultations_status').on(table.status),
  })
);

export const consultationRevisions = sqliteTable(
  'consultation_revisions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    consultationId: integer('consultation_id')
      .notNull()
      .references(() => consultations.id, { onDelete: 'restrict' }),
    revisionNumber: integer('revision_number').notNull(),
    snapshotJson: text('snapshot_json').notNull(),
    editReason: text('edit_reason'),
    createdAt: text('created_at').notNull(),
  },
  (table) => ({
    idxConsultationRevisionsConsultation: index(
      'idx_consultation_revisions_consultation_id'
    ).on(table.consultationId),
  })
);

export const prescriptions = sqliteTable(
  'prescriptions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    prescriptionCode: text('prescription_code').notNull().unique(),
    patientId: integer('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'restrict' }),
    consultationId: integer('consultation_id').references(() => consultations.id, {
      onDelete: 'set null',
    }),
    prescriptionDate: text('prescription_date').notNull().default(''),
    version: integer('version').notNull().default(1),
    parentPrescriptionId: integer('parent_prescription_id'),
    language: text('language', { enum: ['en', 'bn'] }).notNull().default('en'),
    status: text('status', { enum: ['draft', 'finalized'] }).notNull().default('draft'),
    patientSnapshotJson: text('patient_snapshot_json').notNull(),
    doctorSnapshotJson: text('doctor_snapshot_json').notNull(),
    chamberSnapshotJson: text('chamber_snapshot_json'),
    diagnosis: text('diagnosis'),
    clinicalNotesSnapshot: text('clinical_notes_snapshot'),
    showClinicalNotes: integer('show_clinical_notes', { mode: 'boolean' })
      .notNull()
      .default(false),
    advice: text('advice'),
    investigations: text('investigations'),
    followUpDate: text('follow_up_date'),
    followUpInstructions: text('follow_up_instructions'),
    footerText: text('footer_text'),
    revisionNumber: integer('revision_number').notNull().default(1),
    isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
    archivedAt: text('archived_at'),
    usageRecordedAt: text('usage_recorded_at'),
    finalizedAt: text('finalized_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    idxPrescriptionsPatient: index('idx_prescriptions_patient_id').on(table.patientId),
    idxPrescriptionsConsultation: index('idx_prescriptions_consultation_id').on(
      table.consultationId
    ),
    idxPrescriptionsStatus: index('idx_prescriptions_status').on(table.status),
    idxPrescriptionsArchived: index('idx_prescriptions_archived').on(table.isArchived),
    idxPrescriptionsDate: index('idx_prescriptions_date').on(table.prescriptionDate),
  })
);

export const prescriptionRevisions = sqliteTable(
  'prescription_revisions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    prescriptionId: integer('prescription_id')
      .notNull()
      .references(() => prescriptions.id, { onDelete: 'restrict' }),
    revisionNumber: integer('revision_number').notNull(),
    snapshotJson: text('snapshot_json').notNull(),
    editReason: text('edit_reason'),
    createdAt: text('created_at').notNull(),
  },
  (table) => ({
    idxPrescriptionRevisionsRx: index('idx_prescription_revisions_rx_id').on(
      table.prescriptionId
    ),
  })
);

export const medicines = sqliteTable(
  'medicines',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    brandName: text('brand_name').notNull(),
    banglaBrandName: text('bangla_brand_name'),
    genericName: text('generic_name'),
    strength: text('strength'),
    dosageForm: text('dosage_form'),
    manufacturer: text('manufacturer'),
    category: text('category'),
    route: text('route'),
    packSize: text('pack_size'),
    defaultInstructions: text('default_instructions'),
    source: text('source', { enum: ['custom', 'imported', 'starter'] })
      .notNull()
      .default('custom'),
    sourceName: text('source_name'),
    verificationStatus: text('verification_status', {
      enum: ['unverified', 'doctor_verified', 'imported_unverified'],
    })
      .notNull()
      .default('unverified'),
    isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
    usageCount: integer('usage_count').notNull().default(0),
    lastUsedAt: text('last_used_at'),
    isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
    archivedAt: text('archived_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    idxMedicinesBrand: index('idx_medicines_brand_name').on(table.brandName),
    idxMedicinesBanglaBrand: index('idx_medicines_bangla_brand').on(table.banglaBrandName),
    idxMedicinesGeneric: index('idx_medicines_generic_name').on(table.genericName),
    idxMedicinesDosageForm: index('idx_medicines_dosage_form').on(table.dosageForm),
    idxMedicinesManufacturer: index('idx_medicines_manufacturer').on(table.manufacturer),
    idxMedicinesCategory: index('idx_medicines_category').on(table.category),
    idxMedicinesFavorite: index('idx_medicines_favorite').on(table.isFavorite),
    idxMedicinesArchived: index('idx_medicines_archived').on(table.isArchived),
    idxMedicinesLastUsed: index('idx_medicines_last_used').on(table.lastUsedAt),
  })
);

export const prescriptionItems = sqliteTable(
  'prescription_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    prescriptionId: integer('prescription_id')
      .notNull()
      .references(() => prescriptions.id, { onDelete: 'cascade' }),
    medicineId: integer('medicine_id').references(() => medicines.id, {
      onDelete: 'set null',
    }),
    sortOrder: integer('sort_order').notNull().default(0),
    // Snapshot fields so later medicine-library edits never mutate historical prescriptions
    medicineName: text('medicine_name').notNull(),
    banglaBrandName: text('bangla_brand_name'),
    genericName: text('generic_name'),
    strength: text('strength'),
    dosageForm: text('dosage_form'),
    manufacturer: text('manufacturer'),
    dosage: text('dosage'),
    route: text('route'),
    frequency: text('frequency'),
    timing: text('timing'),
    duration: text('duration'),
    quantity: text('quantity'),
    instructions: text('instructions'),
    isCustomInstruction: integer('is_custom_instruction', { mode: 'boolean' })
      .notNull()
      .default(false),
    isCustomMedicine: integer('is_custom_medicine', { mode: 'boolean' })
      .notNull()
      .default(false),
  },
  (table) => ({
    idxPrescriptionItemsRx: index('idx_prescription_items_rx_id').on(table.prescriptionId),
  })
);

export const appointments = sqliteTable(
  'appointments',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    patientId: integer('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'restrict' }),
    scheduledAt: text('scheduled_at').notNull(),
    status: text('status', { enum: ['scheduled', 'completed', 'cancelled'] })
      .notNull()
      .default('scheduled'),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    idxAppointmentsScheduled: index('idx_appointments_scheduled_at').on(table.scheduledAt),
    idxAppointmentsPatient: index('idx_appointments_patient_id').on(table.patientId),
  })
);

export const doctorProfile = sqliteTable('doctor_profile', {
  id: integer('id').primaryKey(),
  fullName: text('full_name').notNull().default(''),
  banglaName: text('bangla_name'),
  qualifications: text('qualifications'),
  bmdcRegNo: text('bmdc_reg_no'),
  specialty: text('specialty'),
  designation: text('designation'),
  phone: text('phone'),
  signatureLabel: text('signature_label'),
  profilePhoto: text('profile_photo'),
  updatedAt: text('updated_at').notNull(),
});

export const chamberProfile = sqliteTable('chamber_profile', {
  id: integer('id').primaryKey(),
  chamberName: text('chamber_name').notNull().default(''),
  banglaChamberName: text('bangla_chamber_name'),
  address: text('address'),
  banglaAddress: text('bangla_address'),
  phone: text('phone'),
  altPhone: text('alt_phone'),
  visitingHours: text('visiting_hours'),
  logoPath: text('logo_path'),
  prescriptionFooter: text('prescription_footer'),
  updatedAt: text('updated_at').notNull(),
});

export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const backupHistory = sqliteTable('backup_history', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  filePath: text('file_path').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  checksumSha256: text('checksum_sha256').notNull(),
  backupType: text('backup_type', { enum: ['manual', 'scheduled', 'pre_restore'] }).notNull(),
  isEncrypted: integer('is_encrypted', { mode: 'boolean' }).notNull().default(false),
  status: text('status', { enum: ['completed', 'failed', 'verified'] }).notNull(),
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
});

export const syncQueue = sqliteTable(
  'sync_queue',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    operation: text('operation', { enum: ['create', 'update', 'archive'] }).notNull(),
    payloadVersion: integer('payload_version').notNull().default(1),
    status: text('status', { enum: ['pending', 'syncing', 'synced', 'failed', 'conflict'] })
      .notNull()
      .default('pending'),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    idxSyncQueueStatus: index('idx_sync_queue_status').on(table.status),
  })
);

export const auditEvents = sqliteTable(
  'audit_events',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    // Never store sensitive patient PHI in audit details
    metadataJson: text('metadata_json'),
    createdAt: text('created_at').notNull(),
  },
  (table) => ({
    idxAuditCreated: index('idx_audit_events_created_at').on(table.createdAt),
  })
);
