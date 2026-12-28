# DoctorCare Architecture (Phases 1–4)

DoctorCare is an offline-first Electron desktop application built for a single doctor operating a single chamber in Bangladesh.

## Process Separation
- **Main process (`src/main/`)**: Owns the SQLite database connection (`better-sqlite3` + Drizzle ORM), runs versioned SQL migrations (`0001`–`0004`), enforces Zod validation on every IPC call, and writes non-PHI audit events and sync queue entries transactionally.
- **Preload bridge (`src/preload/index.ts`)**: Exposes a strict, typed allowlist (`window.doctorCareAPI`) via `contextBridge`. No Node.js APIs or raw `ipcRenderer` methods are exposed to the renderer.
- **Renderer (`src/renderer/`)**: React 18 + TypeScript + Tailwind CSS + React Router (`HashRouter`) + Zustand + i18next (English & Bangla).

## Modules Completed
- **Phase 1**: Secure Electron foundation, design system, Bangla/English localization, database migrations.
- **Phase 2**: Patient Management (CRUD, duplicate warning, search/filter/sort, safe archive/restore, visit history foundation) and database-driven Dashboard.
- **Settings & Profiles**: Singleton Doctor Profile, Chamber Profile, Prescription Preferences, and Application Settings persisted in SQLite and loaded on startup.
- **Phase 3**: Full Consultation Management (clinical workspace, allergy alerts, historical read-only reference panel, sections A–G, multi-row chief complaints, auto BMI, draft/finalize confirmation, tracked revision history, searchable consultation history).
- **Phase 4**: Medicine Library (CRUD, Bangla/English brand names, search & facet filters, persistent favorites, recently-used tracking hook, non-merging duplicate warnings, UTF-8/Bangla CSV template/preview/partial-import/export, reusable `MedicineSelector` for Phase 5).

## Phase 5: Complete Prescription Builder & Management

- **Repository**: `src/main/db/repositories/prescriptionRepository.ts`
  - Requires valid `patientId` (`ON DELETE RESTRICT`); `consultationId` is optional (`ON DELETE SET NULL`) for standalone/refill prescriptions.
  - Sequential unique `RX-YYYY-NNNNN` codes, transactional writes, non-PHI audit events, and `sync_queue` entries.
  - Snapshots patient (incl. allergies, weight, BP), doctor, chamber, and medicine items so later library or profile edits never mutate historical prescriptions.
  - Records medicine usage (`usage_count`, `last_used_at`) once per unique catalog medicine on first finalization (`usage_recorded_at` guard).
  - Editing finalized prescriptions appends an immutable `prescription_revisions` snapshot and increments `revision_number`.
  - Duplicate-as-draft copies medicine rows and instructions into a new unlinked `draft` prescription requiring doctor review.
- **PDF & Printing**: `src/main/pdf/prescriptionPdf.ts`
  - Generates standalone A4 HTML with embedded base64 `Noto Sans Bengali` (`Regular` & `Bold`) fonts from `public/fonts/` for reliable offline Unicode rendering across English, Bangla, and mixed-language prescriptions.
  - Electron `BrowserWindow` (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`) drives `printToPDF` and native `print`.
- **Renderer Pages & Components**:
  - `PrescriptionDocument.tsx`, `PrescriptionMedicineEditor.tsx` (integrating Phase 4 `MedicineSelector` + custom entries + editable schedule templates)
  - `PrescriptionsPage.tsx`, `PrescriptionEditorPage.tsx`, `PrescriptionPreviewPage.tsx`
  - Wired into `ConsultationDetailPage.tsx` and `PatientDetailPage.tsx`
