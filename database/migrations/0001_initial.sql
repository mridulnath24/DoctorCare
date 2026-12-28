-- DoctorCare Initial Schema Migration (0001_initial.sql)
-- SQLite with WAL mode & foreign_keys enforced at connection time.

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS patients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  bangla_name TEXT,
  date_of_birth TEXT,
  age_years INTEGER,
  gender TEXT NOT NULL CHECK (gender IN ('male', 'female', 'other')),
  phone TEXT NOT NULL,
  alt_phone TEXT,
  address TEXT,
  blood_group TEXT,
  emergency_contact TEXT,
  known_allergies TEXT,
  chronic_conditions TEXT,
  notes TEXT,
  is_archived INTEGER NOT NULL DEFAULT 0,
  archived_at TEXT,
  registered_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_patients_full_name ON patients (full_name);
CREATE INDEX IF NOT EXISTS idx_patients_phone ON patients (phone);
CREATE INDEX IF NOT EXISTS idx_patients_code ON patients (patient_code);
CREATE INDEX IF NOT EXISTS idx_patients_archived ON patients (is_archived);

CREATE TABLE IF NOT EXISTS consultations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visit_code TEXT NOT NULL UNIQUE,
  patient_id INTEGER NOT NULL REFERENCES patients (id) ON DELETE RESTRICT,
  visit_date TEXT NOT NULL,
  chief_complaints TEXT,
  present_illness_history TEXT,
  relevant_medical_history TEXT,
  current_medications TEXT,
  known_allergies_snapshot TEXT,
  blood_pressure TEXT,
  pulse INTEGER,
  temperature_f REAL,
  respiratory_rate INTEGER,
  oxygen_saturation INTEGER,
  weight_kg REAL,
  height_cm REAL,
  bmi REAL,
  clinical_examination TEXT,
  diagnosis TEXT,
  investigation_advice TEXT,
  doctor_notes TEXT,
  follow_up_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_consultations_patient_id ON consultations (patient_id);
CREATE INDEX IF NOT EXISTS idx_consultations_visit_date ON consultations (visit_date);

CREATE TABLE IF NOT EXISTS prescriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prescription_code TEXT NOT NULL UNIQUE,
  patient_id INTEGER NOT NULL REFERENCES patients (id) ON DELETE RESTRICT,
  consultation_id INTEGER REFERENCES consultations (id) ON DELETE SET NULL,
  version INTEGER NOT NULL DEFAULT 1,
  parent_prescription_id INTEGER,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'bn')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalized')),
  patient_snapshot_json TEXT NOT NULL,
  doctor_snapshot_json TEXT NOT NULL,
  diagnosis TEXT,
  advice TEXT,
  investigations TEXT,
  follow_up_instructions TEXT,
  finalized_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_prescriptions_patient_id ON prescriptions (patient_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_consultation_id ON prescriptions (consultation_id);

CREATE TABLE IF NOT EXISTS medicines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  brand_name TEXT NOT NULL,
  generic_name TEXT,
  strength TEXT,
  dosage_form TEXT,
  manufacturer TEXT,
  category TEXT,
  route TEXT,
  default_instructions TEXT,
  source TEXT NOT NULL DEFAULT 'custom' CHECK (source IN ('custom', 'imported', 'starter')),
  is_favorite INTEGER NOT NULL DEFAULT 0,
  usage_count INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_medicines_brand_name ON medicines (brand_name);
CREATE INDEX IF NOT EXISTS idx_medicines_generic_name ON medicines (generic_name);

CREATE TABLE IF NOT EXISTS prescription_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prescription_id INTEGER NOT NULL REFERENCES prescriptions (id) ON DELETE CASCADE,
  medicine_id INTEGER REFERENCES medicines (id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  medicine_name TEXT NOT NULL,
  generic_name TEXT,
  strength TEXT,
  dosage TEXT,
  route TEXT,
  frequency TEXT,
  timing TEXT,
  duration TEXT,
  quantity TEXT,
  instructions TEXT,
  is_custom_instruction INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_prescription_items_rx_id ON prescription_items (prescription_id);

CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL REFERENCES patients (id) ON DELETE RESTRICT,
  scheduled_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_appointments_scheduled_at ON appointments (scheduled_at);
CREATE INDEX IF NOT EXISTS idx_appointments_patient_id ON appointments (patient_id);

CREATE TABLE IF NOT EXISTS doctor_profile (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL DEFAULT '',
  bangla_name TEXT,
  qualifications TEXT,
  bmdc_reg_no TEXT,
  specialty TEXT,
  phone TEXT,
  signature_label TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chamber_profile (
  id INTEGER PRIMARY KEY,
  chamber_name TEXT NOT NULL DEFAULT '',
  bangla_chamber_name TEXT,
  address TEXT,
  bangla_address TEXT,
  phone TEXT,
  visiting_hours TEXT,
  logo_path TEXT,
  prescription_footer TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS backup_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  file_path TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  checksum_sha256 TEXT NOT NULL,
  backup_type TEXT NOT NULL CHECK (backup_type IN ('manual', 'scheduled', 'pre_restore')),
  is_encrypted INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('completed', 'failed', 'verified')),
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN ('create', 'update', 'archive')),
  payload_version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'syncing', 'synced', 'failed', 'conflict')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sync_queue_status ON sync_queue (status);

CREATE TABLE IF NOT EXISTS audit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata_json TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_events_created_at ON audit_events (created_at);
