/**
 * Encryption Strategy & Key Management Notes (Phase 8 implementation target)
 *
 * DoctorCare stores sensitive patient records on a local SQLite database.
 * Before real clinical deployment in a chamber:
 * 1. Full database encryption at rest should use SQLCipher (AES-256-CBC with HMAC-SHA512)
 *    or OS-protected encrypted volume (e.g., Windows BitLocker) as an additional layer.
 * 2. Key Management: The encryption key must NOT be hardcoded in renderer or main bundles.
 *    On Windows, Electron `safeStorage` (DPAPI-backed) or a doctor-supplied passphrase
 *    derived with scrypt/Argon2id should protect the database key.
 * 3. Recovery Limitations: If the doctor forgets a passphrase-only key and has no printed
 *    recovery key or unencrypted/separately keyed backup, encrypted records CANNOT be recovered.
 *
 * Current Phase 1-2 status: encryptionStatus = 'not_enabled_yet'.
 */
export interface EncryptionStatus {
  enabled: boolean;
  mechanism: 'none' | 'sqlcipher_planned';
  notes: string;
}

export function getEncryptionStatus(): EncryptionStatus {
  return {
    enabled: false,
    mechanism: 'sqlcipher_planned',
    notes: 'At-rest database encryption is planned for Phase 8. Protect this Windows account and enable BitLocker in the meantime.',
  };
}
