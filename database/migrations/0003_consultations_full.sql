-- DoctorCare Migration 0003: Full Consultation Management & Revision History

ALTER TABLE consultations ADD COLUMN consultation_type TEXT NOT NULL DEFAULT 'new_visit';
ALTER TABLE consultations ADD COLUMN status TEXT NOT NULL DEFAULT 'finalized';
ALTER TABLE consultations ADD COLUMN chief_complaints_json TEXT;
ALTER TABLE consultations ADD COLUMN previous_diseases TEXT;
ALTER TABLE consultations ADD COLUMN family_history TEXT;
ALTER TABLE consultations ADD COLUMN personal_history TEXT;
ALTER TABLE consultations ADD COLUMN bp_systolic INTEGER;
ALTER TABLE consultations ADD COLUMN bp_diastolic INTEGER;
ALTER TABLE consultations ADD COLUMN general_examination TEXT;
ALTER TABLE consultations ADD COLUMN systemic_examination TEXT;
ALTER TABLE consultations ADD COLUMN additional_diagnosis TEXT;
ALTER TABLE consultations ADD COLUMN treatment_plan TEXT;
ALTER TABLE consultations ADD COLUMN non_medication_advice TEXT;
ALTER TABLE consultations ADD COLUMN follow_up_instructions TEXT;
ALTER TABLE consultations ADD COLUMN revision_number INTEGER NOT NULL DEFAULT 1;
ALTER TABLE consultations ADD COLUMN finalized_at TEXT;
ALTER TABLE consultations ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE consultations ADD COLUMN archived_at TEXT;

CREATE INDEX IF NOT EXISTS idx_consultations_archived ON consultations (is_archived);
CREATE INDEX IF NOT EXISTS idx_consultations_status ON consultations (status);

CREATE TABLE IF NOT EXISTS consultation_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  consultation_id INTEGER NOT NULL REFERENCES consultations (id) ON DELETE RESTRICT,
  revision_number INTEGER NOT NULL,
  snapshot_json TEXT NOT NULL,
  edit_reason TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_consultation_revisions_consultation_id
  ON consultation_revisions (consultation_id);
