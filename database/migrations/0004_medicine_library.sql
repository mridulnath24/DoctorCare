-- DoctorCare Migration 0004: Hybrid Medicine Library Extensions

ALTER TABLE medicines ADD COLUMN bangla_brand_name TEXT;
ALTER TABLE medicines ADD COLUMN pack_size TEXT;
ALTER TABLE medicines ADD COLUMN source_name TEXT;
ALTER TABLE medicines ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'unverified';
ALTER TABLE medicines ADD COLUMN last_used_at TEXT;
ALTER TABLE medicines ADD COLUMN archived_at TEXT;

CREATE INDEX IF NOT EXISTS idx_medicines_bangla_brand ON medicines (bangla_brand_name);
CREATE INDEX IF NOT EXISTS idx_medicines_dosage_form ON medicines (dosage_form);
CREATE INDEX IF NOT EXISTS idx_medicines_manufacturer ON medicines (manufacturer);
CREATE INDEX IF NOT EXISTS idx_medicines_category ON medicines (category);
CREATE INDEX IF NOT EXISTS idx_medicines_favorite ON medicines (is_favorite);
CREATE INDEX IF NOT EXISTS idx_medicines_archived ON medicines (is_archived);
CREATE INDEX IF NOT EXISTS idx_medicines_last_used ON medicines (last_used_at);
