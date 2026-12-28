import { eq, sql } from 'drizzle-orm';
import { appSettings, chamberProfile, doctorProfile, syncQueue } from '../../../../database/schema';
import type {
  ApplicationSettingsRecord,
  ChamberProfileRecord,
  DoctorProfileRecord,
  PrescriptionPreferencesRecord,
  SettingsBundle,
} from '../../../shared/types';
import type {
  ApplicationSettingsInput,
  ChamberProfileInput,
  DoctorProfileInput,
  PrescriptionPreferencesInput,
} from '../../../shared/validation/settings';
import type { DoctorCareDatabase } from '../client';
import { recordAuditEvent } from './auditRepository';
import { normalizeBanglaFont } from '../../../shared/fonts';

const SINGLETON_ID = 1;

const SETTING_KEYS = {
  rxDefaultLanguage: 'prescription.defaultLanguage',
  rxPaperSize: 'prescription.paperSize',
  rxShowDoctorPhoto: 'prescription.showDoctorPhoto',
  rxShowChamberLogo: 'prescription.showChamberLogo',
  rxShowBmdcRegNo: 'prescription.showBmdcRegNo',
  rxFooterText: 'prescription.footerText',
  rxSignatureAreaText: 'prescription.signatureAreaText',
  rxSignatureImage: 'prescription.signatureImage',
  rxShowSignatureImage: 'prescription.showSignatureImage',
  rxWarningSigns: 'prescription.warningSigns',
  appLanguage: 'app.language',
  appTheme: 'app.theme',
  appLockEnabled: 'app.lockEnabled',
  appLockTimeoutMinutes: 'app.lockTimeoutMinutes',
  appBackupLocation: 'app.backupLocation',
  appBanglaFont: 'app.banglaFont',
  docBanglaQualifications: 'doctor.banglaQualifications',
  docBanglaSpecialty: 'doctor.banglaSpecialty',
  docBanglaDesignation: 'doctor.banglaDesignation',
} as const;

export class SettingsRepository {
  constructor(private readonly db: DoctorCareDatabase) {}

  private readSettingsMap(): Record<string, string> {
    const rows = this.db.select().from(appSettings).all();
    const map: Record<string, string> = {};
    for (const row of rows) {
      map[row.key] = row.value;
    }
    return map;
  }

  private upsertSetting(
    tx: DoctorCareDatabase,
    key: string,
    value: string,
    now: string
  ): void {
    tx.insert(appSettings)
      .values({ key, value, updatedAt: now })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: { value, updatedAt: now },
      })
      .run();
  }

  getAll(): SettingsBundle {
    const doc = this.db
      .select()
      .from(doctorProfile)
      .where(eq(doctorProfile.id, SINGLETON_ID))
      .get();

    const chamber = this.db
      .select()
      .from(chamberProfile)
      .where(eq(chamberProfile.id, SINGLETON_ID))
      .get();

    const map = this.readSettingsMap();
    const now = new Date().toISOString();

    const migrationCountRow = this.db.get<{ count: number }>(
      sql`SELECT count(*) as count FROM schema_migrations`
    );

    return {
      doctorProfile: {
        ...(doc ?? {
        id: SINGLETON_ID,
        fullName: '',
        banglaName: null,
        qualifications: null,
        bmdcRegNo: null,
        specialty: null,
        designation: null,
        phone: null,
        signatureLabel: null,
        profilePhoto: null,
        updatedAt: now,
      }),
        banglaQualifications: map[SETTING_KEYS.docBanglaQualifications] || null,
        banglaSpecialty: map[SETTING_KEYS.docBanglaSpecialty] || null,
        banglaDesignation: map[SETTING_KEYS.docBanglaDesignation] || null,
      },
      chamberProfile: chamber ?? {
        id: SINGLETON_ID,
        chamberName: '',
        banglaChamberName: null,
        address: null,
        banglaAddress: null,
        phone: null,
        altPhone: null,
        visitingHours: null,
        logoPath: null,
        prescriptionFooter: null,
        updatedAt: now,
      },
      prescriptionPreferences: {
        defaultLanguage: map[SETTING_KEYS.rxDefaultLanguage] === 'bn' ? 'bn' : 'en',
        paperSize: 'A4',
        showDoctorPhoto: map[SETTING_KEYS.rxShowDoctorPhoto] === 'true',
        showChamberLogo: map[SETTING_KEYS.rxShowChamberLogo] !== 'false',
        showBmdcRegNo: map[SETTING_KEYS.rxShowBmdcRegNo] !== 'false',
        footerText: map[SETTING_KEYS.rxFooterText] ?? '',
        signatureAreaText: map[SETTING_KEYS.rxSignatureAreaText] ?? 'Signature',
        signatureImage: map[SETTING_KEYS.rxSignatureImage] || null,
        showSignatureImage: map[SETTING_KEYS.rxShowSignatureImage] !== 'false',
        warningSigns: map[SETTING_KEYS.rxWarningSigns] ?? '',
      },
      appSettings: {
        language: map[SETTING_KEYS.appLanguage] === 'bn' ? 'bn' : 'en',
        theme: map[SETTING_KEYS.appTheme] === 'dark' ? 'dark' : 'light',
        appLockEnabled: map[SETTING_KEYS.appLockEnabled] === 'true',
        appLockTimeoutMinutes: Number.parseInt(
          map[SETTING_KEYS.appLockTimeoutMinutes] ?? '15',
          10
        ) || 15,
        backupLocation: map[SETTING_KEYS.appBackupLocation] ?? '',
        banglaFont: normalizeBanglaFont(map[SETTING_KEYS.appBanglaFont]),
      },
      databaseStatus: {
        connected: true,
        migrationCount: Number(migrationCountRow?.count ?? 0),
        encryptionEnabled: false,
      },
    };
  }

  saveDoctorProfile(input: DoctorProfileInput): DoctorProfileRecord {
    const now = new Date().toISOString();

    return this.db.transaction((tx) => {
      const saved = tx
        .insert(doctorProfile)
        .values({
          id: SINGLETON_ID,
          fullName: input.fullName,
          banglaName: input.banglaName ?? null,
          qualifications: input.qualifications ?? null,
          specialty: input.specialty ?? null,
          bmdcRegNo: input.bmdcRegNo ?? null,
          designation: input.designation ?? null,
          phone: input.phone ?? null,
          signatureLabel: input.signatureLabel ?? null,
          profilePhoto: input.profilePhoto ?? null,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: doctorProfile.id,
          set: {
            fullName: input.fullName,
            banglaName: input.banglaName ?? null,
            qualifications: input.qualifications ?? null,
            specialty: input.specialty ?? null,
            bmdcRegNo: input.bmdcRegNo ?? null,
            designation: input.designation ?? null,
            phone: input.phone ?? null,
            signatureLabel: input.signatureLabel ?? null,
            profilePhoto: input.profilePhoto ?? null,
            updatedAt: now,
          },
        })
        .returning()
        .get();

      tx.insert(syncQueue)
        .values({
          entityType: 'doctor_profile',
          entityId: '1',
          operation: 'update',
          payloadVersion: 1,
          status: 'pending',
          attempts: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      const tDb = tx as unknown as DoctorCareDatabase;
      this.upsertSetting(tDb, SETTING_KEYS.docBanglaQualifications, input.banglaQualifications ?? '', now);
      this.upsertSetting(tDb, SETTING_KEYS.docBanglaSpecialty, input.banglaSpecialty ?? '', now);
      this.upsertSetting(tDb, SETTING_KEYS.docBanglaDesignation, input.banglaDesignation ?? '', now);

      recordAuditEvent(tDb, {
        action: 'settings.doctor.update',
        entityType: 'doctor_profile',
        entityId: SINGLETON_ID,
        metadata: { hasBmdc: Boolean(saved.bmdcRegNo), hasPhoto: Boolean(saved.profilePhoto) },
      });

      return {
        ...saved,
        banglaQualifications: input.banglaQualifications ?? null,
        banglaSpecialty: input.banglaSpecialty ?? null,
        banglaDesignation: input.banglaDesignation ?? null,
      };
    });
  }

  saveChamberProfile(input: ChamberProfileInput): ChamberProfileRecord {
    const now = new Date().toISOString();

    return this.db.transaction((tx) => {
      const saved = tx
        .insert(chamberProfile)
        .values({
          id: SINGLETON_ID,
          chamberName: input.chamberName,
          banglaChamberName: input.banglaChamberName ?? null,
          address: input.address ?? null,
          banglaAddress: input.banglaAddress ?? null,
          phone: input.phone ?? null,
          altPhone: input.altPhone ?? null,
          visitingHours: input.visitingHours ?? null,
          logoPath: input.logoPath ?? null,
          prescriptionFooter: input.prescriptionFooter ?? null,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: chamberProfile.id,
          set: {
            chamberName: input.chamberName,
            banglaChamberName: input.banglaChamberName ?? null,
            address: input.address ?? null,
            banglaAddress: input.banglaAddress ?? null,
            phone: input.phone ?? null,
            altPhone: input.altPhone ?? null,
            visitingHours: input.visitingHours ?? null,
            logoPath: input.logoPath ?? null,
            prescriptionFooter: input.prescriptionFooter ?? null,
            updatedAt: now,
          },
        })
        .returning()
        .get();

      tx.insert(syncQueue)
        .values({
          entityType: 'chamber_profile',
          entityId: '1',
          operation: 'update',
          payloadVersion: 1,
          status: 'pending',
          attempts: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      recordAuditEvent(tx as unknown as DoctorCareDatabase, {
        action: 'settings.chamber.update',
        entityType: 'chamber_profile',
        entityId: SINGLETON_ID,
        metadata: { hasLogo: Boolean(saved.logoPath) },
      });

      return saved;
    });
  }

  savePrescriptionPreferences(
    input: PrescriptionPreferencesInput
  ): PrescriptionPreferencesRecord {
    const now = new Date().toISOString();

    return this.db.transaction((tx) => {
      const tDb = tx as unknown as DoctorCareDatabase;
      this.upsertSetting(tDb, SETTING_KEYS.rxDefaultLanguage, input.defaultLanguage ?? 'en', now);
      this.upsertSetting(tDb, SETTING_KEYS.rxPaperSize, input.paperSize ?? 'A4', now);
      this.upsertSetting(
        tDb,
        SETTING_KEYS.rxShowDoctorPhoto,
        String(Boolean(input.showDoctorPhoto)),
        now
      );
      this.upsertSetting(
        tDb,
        SETTING_KEYS.rxShowChamberLogo,
        String(input.showChamberLogo ?? true),
        now
      );
      this.upsertSetting(
        tDb,
        SETTING_KEYS.rxShowBmdcRegNo,
        String(input.showBmdcRegNo ?? true),
        now
      );
      this.upsertSetting(tDb, SETTING_KEYS.rxFooterText, input.footerText ?? '', now);
      this.upsertSetting(
        tDb,
        SETTING_KEYS.rxSignatureAreaText,
        input.signatureAreaText ?? 'Signature',
        now
      );
      this.upsertSetting(
        tDb,
        SETTING_KEYS.rxSignatureImage,
        input.signatureImage ?? '',
        now
      );
      this.upsertSetting(
        tDb,
        SETTING_KEYS.rxShowSignatureImage,
        String(input.showSignatureImage ?? true),
        now
      );
      this.upsertSetting(
        tDb,
        SETTING_KEYS.rxWarningSigns,
        input.warningSigns ?? '',
        now
      );

      recordAuditEvent(tDb, {
        action: 'settings.prescription_prefs.update',
        entityType: 'app_settings',
        entityId: 'prescription',
      });

      return {
        defaultLanguage: input.defaultLanguage ?? 'en',
        paperSize: 'A4',
        showDoctorPhoto: Boolean(input.showDoctorPhoto),
        showChamberLogo: input.showChamberLogo ?? true,
        showBmdcRegNo: input.showBmdcRegNo ?? true,
        footerText: input.footerText ?? '',
        signatureAreaText: input.signatureAreaText ?? 'Signature',
        signatureImage: input.signatureImage ?? null,
        showSignatureImage: input.showSignatureImage ?? true,
        warningSigns: input.warningSigns ?? '',
      };
    });
  }

  saveAppSettings(input: ApplicationSettingsInput): ApplicationSettingsRecord {
    const now = new Date().toISOString();

    return this.db.transaction((tx) => {
      const tDb = tx as unknown as DoctorCareDatabase;
      this.upsertSetting(tDb, SETTING_KEYS.appLanguage, input.language ?? 'en', now);
      this.upsertSetting(tDb, SETTING_KEYS.appTheme, input.theme ?? 'light', now);
      this.upsertSetting(
        tDb,
        SETTING_KEYS.appLockEnabled,
        String(Boolean(input.appLockEnabled)),
        now
      );
      this.upsertSetting(
        tDb,
        SETTING_KEYS.appLockTimeoutMinutes,
        String(input.appLockTimeoutMinutes ?? 15),
        now
      );
      this.upsertSetting(tDb, SETTING_KEYS.appBackupLocation, input.backupLocation ?? '', now);
      this.upsertSetting(tDb, SETTING_KEYS.appBanglaFont, normalizeBanglaFont(input.banglaFont), now);

      recordAuditEvent(tDb, {
        action: 'settings.app.update',
        entityType: 'app_settings',
        entityId: 'app',
      });

      return {
        language: input.language ?? 'en',
        theme: input.theme ?? 'light',
        appLockEnabled: Boolean(input.appLockEnabled),
        appLockTimeoutMinutes: input.appLockTimeoutMinutes ?? 15,
        backupLocation: input.backupLocation ?? '',
        banglaFont: normalizeBanglaFont(input.banglaFont),
      };
    });
  }
}
