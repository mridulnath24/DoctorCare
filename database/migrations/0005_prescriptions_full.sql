-- Phase 5: Complete Prescription Builder & Prescription Management System
-- Extends existing prescriptions and prescription_items tables and adds immutable revision snapshots.

ALTER TABLE prescriptions ADD COLUMN prescription_date TEXT NOT NULL DEFAULT '';
UPDATE prescriptions SET prescription_date = created_at WHERE prescription_date = '';

ALTER TABLE prescriptions ADD COLUMN clinical_notes_snapshot TEXT;
ALTER TABLE prescriptions ADD COLUMN chamber_snapshot_json TEXT;
ALTER TABLE prescriptions ADD COLUMN follow_up_date TEXT;
ALTER TABLE prescriptions ADD COLUMN footer_text TEXT;
ALTER TABLE prescriptions ADD COLUMN show_clinical_notes INTEGER NOT NULL DEFAULT 0;
ALTER TABLE prescriptions ADD COLUMN revision_number INTEGER NOT NULL DEFAULT 1;
ALTER TABLE prescriptions ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE prescriptions ADD COLUMN archived_at TEXT;
ALTER TABLE prescriptions ADD COLUMN usage_recorded_at TEXT;

CREATE INDEX IF NOT EXISTS idx_prescriptions_status ON prescriptions(status);
CREATE INDEX IF NOT EXISTS idx_prescriptions_archived ON prescriptions(is_archived);
CREATE INDEX IF NOT EXISTS idx_prescriptions_date ON prescriptions(prescription_date);

-- Extended snapshot fields on prescription_items so Medicine Library edits never alter old prescriptions
ALTER TABLE prescription_items ADD COLUMN bangla_brand_name TEXT;
ALTER TABLE prescription_items ADD COLUMN dosage_form TEXT;
ALTER TABLE prescription_items ADD COLUMN manufacturer TEXT;
ALTER TABLE prescription_items ADD COLUMN is_custom_medicine INTEGER NOT NULL DEFAULT 0;

-- Immutable revision history snapshots created before editing any finalized prescription
CREATE TABLE IF NOT EXISTS prescription_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prescription_id INTEGER NOT NULL REFERENCES prescriptions(id) ON DELETE RESTRICT,
  revision_number INTEGER NOT NULL,
  snapshot_json TEXT NOT NULL,
  edit_reason TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_prescription_revisions_rx_id
  ON prescription_revisions(prescription_id);
