# DoctorCare Database Schema

All normalized tables are created via versioned SQL migrations in `database/migrations/` and typed via Drizzle ORM in `database/schema/index.ts`:

- `0001_initial.sql`: Initial 12-table schema with indexes and foreign keys.
- `0002_settings_profiles.sql`: Adds `designation` and `profile_photo` to `doctor_profile`, and `alt_phone` to `chamber_profile`.
- `0003_consultations_full.sql`: Extends `consultations` with full clinical sections A–G, revision tracking, and archiving, and adds `consultation_revisions`.
- `0004_medicine_library.sql`: Extends `medicines` with `bangla_brand_name`, `pack_size`, `source_name`, `verification_status`, `last_used_at`, and `archived_at` plus search/filter indexes.

Tables:
1. `patients` — unique `patient_code` (`DC-YYYY-NNNNN`), Bangla & English names, age/DOB, contact info, medical alerts, soft-archive flag.
2. `consultations` — linked to `patients`, stores full clinical sections A–G, vitals, BMI, status, revision counter, and soft-archive flag.
3. `consultation_revisions` — immutable JSON snapshots written transactionally before every consultation edit.
4. `prescriptions` — versioned prescription headers storing patient and doctor snapshots (ready for Phase 5).
5. `prescription_items` — medicine snapshot fields so future library edits never alter historical prescriptions.
6. `medicines` — hybrid doctor-managed/imported medicine library with source tracking, verification labels, favorites, `last_used_at` / `usage_count`, and soft-archive flag.
7. `appointments` — scheduled/completed/cancelled chamber appointments.
8. `doctor_profile` — singleton (`id = 1`) chamber doctor credentials, BMDC registration number, designation, and optional photo.
9. `chamber_profile` — singleton (`id = 1`) chamber name, Bangla/English address, phone/alt phone, hours, optional logo, and footer.
10. `app_settings` — key/value application and prescription preferences (`prescription.*`, `app.*`).
11. `backup_history` — backup file metadata, SHA-256 checksums, and verification status.
12. `sync_queue` — offline-first pending change log for future cloud sync.
13. `audit_events` — security/action log (strictly non-PHI metadata).

## Migration `0005_prescriptions_full.sql` (Phase 5: Prescription Builder & Management)

Extends `prescriptions` and `prescription_items` and adds `prescription_revisions` (14 tables total):

- **`prescriptions` (extended)**:
  - `prescription_date` (TEXT, indexed)
  - `clinical_notes_snapshot` (TEXT, nullable)
  - `chamber_snapshot_json` (TEXT, nullable) — preserves chamber header details on finalized prescriptions
  - `follow_up_date` (TEXT, nullable)
  - `footer_text` (TEXT, nullable)
  - `show_clinical_notes` (INTEGER boolean, default `0`)
  - `revision_number` (INTEGER, default `1`)
  - `is_archived` (INTEGER boolean, indexed, default `0`)
  - `archived_at` (TEXT, nullable)
  - `usage_recorded_at` (TEXT, nullable) — idempotency guard preventing duplicate medicine usage tracking on repeated edits/re-finalization
  - Indexes: `idx_prescriptions_status`, `idx_prescriptions_archived`, `idx_prescriptions_date`
- **`prescription_items` (extended snapshot columns)**:
  - `bangla_brand_name`, `dosage_form`, `manufacturer`
  - `is_custom_medicine` (INTEGER boolean, default `0`) — distinguishes free-text entries from Medicine Library items
  - Editing the Medicine Library later never alters historical prescription items.
- **`prescription_revisions` (new immutable table)**:
  - `id`, `prescription_id` (FK `prescriptions.id` ON DELETE RESTRICT), `revision_number`, `snapshot_json`, `edit_reason`, `created_at`
  - Stores full pre-edit snapshots whenever a finalized prescription is revised.
