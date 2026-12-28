# DoctorCare Security & Privacy Notes

## Implemented Controls (Phase 1–2)
- Electron `BrowserWindow` runs with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, and strict `Content-Security-Policy`.
- External window creation and arbitrary navigation inside the app window are blocked.
- All IPC channels use a strict typed allowlist (`src/shared/ipcChannels.ts`) and Zod input validation in the main process.
- All SQL queries are parameterized via Drizzle ORM.
- `audit_events` records actions without logging patient names, phone numbers, diagnoses, or clinical notes.

## Current Limitations & Before Clinical Deployment
- **Database encryption at rest is NOT enabled yet** (planned for Phase 8 using SQLCipher with OS-backed key storage via Electron `safeStorage` or a scrypt/Argon2id-derived passphrase).
- **Recovery limitation**: Once passphrase-based encryption is enabled, losing the passphrase without a recovery key makes encrypted records permanently unrecoverable.
- **No regulatory compliance claim**: DoctorCare has not undergone formal legal or regulatory certification. Enable Windows BitLocker, strong OS account passwords, and regular offline backups before storing real patient records.
