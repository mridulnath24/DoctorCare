import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  UserRound,
  Building2,
  FileText,
  SlidersHorizontal,
  Upload,
  Trash2,
  Database,
  ShieldAlert,
  Save,
} from 'lucide-react';
import clsx from 'clsx';
import type { SettingsBundle } from '@shared/types';
import {
  applicationSettingsSchema,
  chamberProfileSchema,
  doctorProfileSchema,
  prescriptionPreferencesSchema,
} from '@shared/validation/settings';
import { doctorCareApi } from '../services/api';
import { useAppStore } from '../store/appStore';
import { SecuritySettingsCard } from '../components/security/SecuritySettingsCard';
import { AboutSoftwareCard } from '../components/settings/AboutSoftwareCard';
import { BANGLA_FONT_OPTIONS, type BanglaFontFamily } from '@shared/fonts';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { Badge } from '../components/ui/Badge';

type SettingsTab = 'doctor' | 'chamber' | 'prescription' | 'app';

const MAX_IMAGE_BYTES = 500 * 1024;
const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!ALLOWED_MIME.has(file.type)) {
      reject(new Error('Only PNG, JPEG, or WebP images are supported.'));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      reject(new Error('Image is too large (please keep under 500 KB).'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function SettingsPage() {
  const { t } = useTranslation();
  const { setLanguage, setTheme, setBanglaFont: setBanglaFontStore, addToast } = useAppStore();

  const [activeTab, setActiveTab] = useState<SettingsTab>('doctor');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [dbStatus, setDbStatus] = useState<SettingsBundle['databaseStatus']>({
    connected: true,
    migrationCount: 0,
    encryptionEnabled: false,
  });

  // Doctor Profile
  const [docFullName, setDocFullName] = useState('');
  const [docBanglaName, setDocBanglaName] = useState('');
  const [docBanglaQualifications, setDocBanglaQualifications] = useState('');
  const [docBanglaSpecialty, setDocBanglaSpecialty] = useState('');
  const [docBanglaDesignation, setDocBanglaDesignation] = useState('');
  const [docQualifications, setDocQualifications] = useState('');
  const [docSpecialty, setDocSpecialty] = useState('');
  const [docBmdcRegNo, setDocBmdcRegNo] = useState('');
  const [docDesignation, setDocDesignation] = useState('');
  const [docPhone, setDocPhone] = useState('');
  const [docSignatureLabel, setDocSignatureLabel] = useState('');
  const [docPhoto, setDocPhoto] = useState<string | null>(null);

  // Chamber Profile
  const [chamberName, setChamberName] = useState('');
  const [chamberBanglaName, setChamberBanglaName] = useState('');
  const [chamberAddress, setChamberAddress] = useState('');
  const [chamberBanglaAddress, setChamberBanglaAddress] = useState('');
  const [chamberPhone, setChamberPhone] = useState('');
  const [chamberAltPhone, setChamberAltPhone] = useState('');
  const [chamberVisitingHours, setChamberVisitingHours] = useState('');
  const [chamberLogo, setChamberLogo] = useState<string | null>(null);
  const [chamberRxFooter, setChamberRxFooter] = useState('');

  // Prescription Preferences
  const [rxLang, setRxLang] = useState<'en' | 'bn'>('en');
  const [rxShowPhoto, setRxShowPhoto] = useState(false);
  const [rxShowLogo, setRxShowLogo] = useState(true);
  const [rxShowBmdc, setRxShowBmdc] = useState(true);
  const [rxFooterText, setRxFooterText] = useState('');
  const [rxSignatureImage, setRxSignatureImage] = useState<string | null>(null);
  const [rxShowSignatureImage, setRxShowSignatureImage] = useState(true);
  const [rxWarningSigns, setRxWarningSigns] = useState('');
  const [rxSignatureText, setRxSignatureText] = useState('Signature');

  // Application Settings
  const [appLang, setAppLang] = useState<'en' | 'bn'>('en');
  const [appTheme, setAppTheme] = useState<'light' | 'dark'>('light');
  const [appBanglaFont, setAppBanglaFont] = useState<BanglaFontFamily>('noto-sans');
  const [appLockEnabled, setAppLockEnabled] = useState(false);
  const [appLockTimeout, setAppLockTimeout] = useState(15);
  const [backupLocation, setBackupLocation] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const bundle = await doctorCareApi.getSettings();
      setDbStatus(bundle.databaseStatus);

      setDocFullName(bundle.doctorProfile.fullName);
      setDocBanglaName(bundle.doctorProfile.banglaName ?? '');
      setDocBanglaQualifications(bundle.doctorProfile.banglaQualifications ?? '');
      setDocBanglaSpecialty(bundle.doctorProfile.banglaSpecialty ?? '');
      setDocBanglaDesignation(bundle.doctorProfile.banglaDesignation ?? '');
      setDocQualifications(bundle.doctorProfile.qualifications ?? '');
      setDocSpecialty(bundle.doctorProfile.specialty ?? '');
      setDocBmdcRegNo(bundle.doctorProfile.bmdcRegNo ?? '');
      setDocDesignation(bundle.doctorProfile.designation ?? '');
      setDocPhone(bundle.doctorProfile.phone ?? '');
      setDocSignatureLabel(bundle.doctorProfile.signatureLabel ?? '');
      setDocPhoto(bundle.doctorProfile.profilePhoto);

      setChamberName(bundle.chamberProfile.chamberName);
      setChamberBanglaName(bundle.chamberProfile.banglaChamberName ?? '');
      setChamberAddress(bundle.chamberProfile.address ?? '');
      setChamberBanglaAddress(bundle.chamberProfile.banglaAddress ?? '');
      setChamberPhone(bundle.chamberProfile.phone ?? '');
      setChamberAltPhone(bundle.chamberProfile.altPhone ?? '');
      setChamberVisitingHours(bundle.chamberProfile.visitingHours ?? '');
      setChamberLogo(bundle.chamberProfile.logoPath);
      setChamberRxFooter(bundle.chamberProfile.prescriptionFooter ?? '');

      setRxLang(bundle.prescriptionPreferences.defaultLanguage);
      setRxShowPhoto(bundle.prescriptionPreferences.showDoctorPhoto);
      setRxShowLogo(bundle.prescriptionPreferences.showChamberLogo);
      setRxShowBmdc(bundle.prescriptionPreferences.showBmdcRegNo);
      setRxFooterText(bundle.prescriptionPreferences.footerText);
      setRxSignatureImage(bundle.prescriptionPreferences.signatureImage ?? null);
      setRxShowSignatureImage(bundle.prescriptionPreferences.showSignatureImage ?? true);
      setRxWarningSigns(bundle.prescriptionPreferences.warningSigns ?? '');
      setRxSignatureText(bundle.prescriptionPreferences.signatureAreaText);

      setAppLang(bundle.appSettings.language);
      setAppTheme(bundle.appSettings.theme);
      setAppBanglaFont(bundle.appSettings.banglaFont ?? 'noto-sans');
      setAppLockEnabled(bundle.appSettings.appLockEnabled);
      setAppLockTimeout(bundle.appSettings.appLockTimeoutMinutes);
      setBackupLocation(bundle.appSettings.backupLocation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleImageUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    setter: (value: string | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setter(dataUrl);
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Invalid image.');
    } finally {
      e.target.value = '';
    }
  };

  const mapIssues = (issues: { path: (string | number)[]; message: string }[]) => {
    const next: Record<string, string> = {};
    for (const issue of issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!next[key]) next[key] = issue.message;
    }
    setFieldErrors(next);
  };

  const handleSaveDoctor = async (e: FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    const parsed = doctorProfileSchema.safeParse({
      fullName: docFullName,
      banglaName: docBanglaName || null,
      banglaQualifications: docBanglaQualifications || null,
      banglaSpecialty: docBanglaSpecialty || null,
      banglaDesignation: docBanglaDesignation || null,
      qualifications: docQualifications || null,
      specialty: docSpecialty || null,
      bmdcRegNo: docBmdcRegNo || null,
      designation: docDesignation || null,
      phone: docPhone || null,
      signatureLabel: docSignatureLabel || null,
      profilePhoto: docPhoto,
    });
    if (!parsed.success) {
      mapIssues(parsed.error.issues);
      return;
    }
    setSaving(true);
    try {
      await doctorCareApi.saveDoctorProfile(parsed.data);
      addToast('success', t('settings.doctor.saveSuccess'));
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Could not save doctor profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveChamber = async (e: FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    const parsed = chamberProfileSchema.safeParse({
      chamberName,
      banglaChamberName: chamberBanglaName || null,
      address: chamberAddress || null,
      banglaAddress: chamberBanglaAddress || null,
      phone: chamberPhone || null,
      altPhone: chamberAltPhone || null,
      visitingHours: chamberVisitingHours || null,
      logoPath: chamberLogo,
      prescriptionFooter: chamberRxFooter || null,
    });
    if (!parsed.success) {
      mapIssues(parsed.error.issues);
      return;
    }
    setSaving(true);
    try {
      await doctorCareApi.saveChamberProfile(parsed.data);
      addToast('success', t('settings.chamber.saveSuccess'));
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Could not save chamber profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRxPrefs = async (e: FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    const parsed = prescriptionPreferencesSchema.safeParse({
      defaultLanguage: rxLang,
      paperSize: 'A4',
      showDoctorPhoto: rxShowPhoto,
      showChamberLogo: rxShowLogo,
      showBmdcRegNo: rxShowBmdc,
      footerText: rxFooterText,
      signatureAreaText: rxSignatureText,
      signatureImage: rxSignatureImage,
      showSignatureImage: rxShowSignatureImage,
      warningSigns: rxWarningSigns,
    });
    if (!parsed.success) {
      mapIssues(parsed.error.issues);
      return;
    }
    setSaving(true);
    try {
      await doctorCareApi.savePrescriptionPreferences(parsed.data);
      addToast('success', t('settings.prescription.saveSuccess'));
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Could not save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAppSettings = async (e: FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    const parsed = applicationSettingsSchema.safeParse({
      language: appLang,
      theme: appTheme,
      banglaFont: appBanglaFont,
      appLockEnabled,
      appLockTimeoutMinutes: Number(appLockTimeout),
      backupLocation,
    });
    if (!parsed.success) {
      mapIssues(parsed.error.issues);
      return;
    }
    setSaving(true);
    try {
      await doctorCareApi.saveAppSettings(parsed.data);
      setLanguage(parsed.data.language);
      setTheme(parsed.data.theme);
      addToast('success', t('settings.app.saveSuccess'));
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Could not save app settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label={t('common.loading')} />;
  if (error) {
    return (
      <ErrorState
        message={error}
        onRetry={() => void loadSettings()}
        retryLabel={t('common.retry')}
      />
    );
  }

  const tabs: { id: SettingsTab; label: string; icon: typeof UserRound }[] = [
    { id: 'doctor', label: t('settings.tabs.doctor'), icon: UserRound },
    { id: 'chamber', label: t('settings.tabs.chamber'), icon: Building2 },
    { id: 'prescription', label: t('settings.tabs.prescription'), icon: FileText },
    { id: 'app', label: t('settings.tabs.app'), icon: SlidersHorizontal },
  ];

  const inputClass =
    'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';
  const labelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-300';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {t('settings.title')}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('settings.subtitle')}</p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setActiveTab(id);
              setFieldErrors({});
            }}
            className={clsx(
              'inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors',
              activeTab === id
                ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'doctor' && (
        <form
          onSubmit={(e) => void handleSaveDoctor(e)}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t('settings.doctor.heading')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t('settings.doctor.description')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
              {docPhoto ? (
                <img src={docPhoto} alt="Doctor" className="h-full w-full object-cover" />
              ) : (
                <UserRound className="h-8 w-8 text-slate-400" />
              )}
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t('settings.doctor.profilePhoto')} ({t('common.optional')})
              </p>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800">
                  <Upload className="h-3.5 w-3.5" />
                  {t('settings.doctor.uploadPhoto')}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => void handleImageUpload(e, setDocPhoto)}
                  />
                </label>
                {docPhoto && (
                  <button
                    type="button"
                    onClick={() => setDocPhoto(null)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t('settings.doctor.removePhoto')}
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">{t('settings.doctor.photoHint')}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>{t('settings.doctor.fullName')} *</label>
              <input
                type="text"
                value={docFullName}
                onChange={(e) => setDocFullName(e.target.value)}
                className={inputClass}
                placeholder="Dr. A. K. M. Rahman"
              />
              {fieldErrors.fullName && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.fullName}</p>
              )}
            </div>
            <div>
              <label className={labelClass}>{t('settings.doctor.banglaName')}</label>
              <input
                type="text"
                value={docBanglaName}
                onChange={(e) => setDocBanglaName(e.target.value)}
                className={inputClass}
                placeholder="ডাঃ এ. কে. এম. রহমান"
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>{t('settings.doctor.qualifications')}</label>
              <input
                type="text"
                value={docQualifications}
                onChange={(e) => setDocQualifications(e.target.value)}
                className={inputClass}
                placeholder="MBBS, FCPS (Medicine)"
              />
            </div>
            <div>
              <label className={labelClass}>{t('settings.doctor.specialty')}</label>
              <input
                type="text"
                value={docSpecialty}
                onChange={(e) => setDocSpecialty(e.target.value)}
                className={inputClass}
                placeholder="Medicine Specialist"
              />
            </div>
            <div>
              <label className={labelClass}>
                {t('settings.doctor.bmdcRegNo')} ({t('common.optional')})
              </label>
              <input
                type="text"
                value={docBmdcRegNo}
                onChange={(e) => setDocBmdcRegNo(e.target.value)}
                className={inputClass}
                placeholder="A-XXXXX"
              />
            </div>
            <div>
              <label className={labelClass}>
                {t('settings.doctor.designation')} ({t('common.optional')})
              </label>
              <input
                type="text"
                value={docDesignation}
                onChange={(e) => setDocDesignation(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>
                {appLang === 'bn' ? 'ডিগ্রি / যোগ্যতা (বাংলা)' : 'Qualifications / Degrees (Bangla)'}
              </label>
              <input
                type="text"
                value={docBanglaQualifications}
                onChange={(e) => setDocBanglaQualifications(e.target.value)}
                placeholder="এমবিবিএস, ইডিসি (বারডেম), ডিএমইউডি (ঢাঃবিঃ)"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>
                {appLang === 'bn' ? 'বিশেষজ্ঞতা / স্পেশালিটি (বাংলা)' : 'Specialty (Bangla)'}
              </label>
              <input
                type="text"
                value={docBanglaSpecialty}
                onChange={(e) => setDocBanglaSpecialty(e.target.value)}
                placeholder="মেডিসিন, হৃদরোগ ও ডায়াবেটিস বিশেষজ্ঞ"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>
                {appLang === 'bn' ? 'পদবি ও হাসপাতাল (বাংলা)' : 'Designation / Hospital (Bangla)'}
              </label>
              <input
                type="text"
                value={docBanglaDesignation}
                onChange={(e) => setDocBanglaDesignation(e.target.value)}
                placeholder="প্রাক্তন চিকিৎসক: মেডিসিন ও হৃদরোগ বিভাগ, এম.এ.জি ওসমানী মেডিকেল কলেজ হাসপাতাল, সিলেট।"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{t('settings.doctor.phone')}</label>
              <input
                type="tel"
                value={docPhone}
                onChange={(e) => setDocPhone(e.target.value)}
                className={inputClass}
                placeholder="01XXXXXXXXX"
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.phone}</p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>{t('settings.doctor.signatureLabel')}</label>
              <input
                type="text"
                value={docSignatureLabel}
                onChange={(e) => setDocSignatureLabel(e.target.value)}
                className={inputClass}
                placeholder="Signature"
              />
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'chamber' && (
        <form
          onSubmit={(e) => void handleSaveChamber(e)}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t('settings.chamber.heading')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t('settings.chamber.description')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
              {chamberLogo ? (
                <img src={chamberLogo} alt="Chamber logo" className="h-full w-full object-contain" />
              ) : (
                <Building2 className="h-8 w-8 text-slate-400" />
              )}
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t('settings.chamber.logo')} ({t('common.optional')})
              </p>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800">
                  <Upload className="h-3.5 w-3.5" />
                  {t('settings.chamber.uploadLogo')}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => void handleImageUpload(e, setChamberLogo)}
                  />
                </label>
                {chamberLogo && (
                  <button
                    type="button"
                    onClick={() => setChamberLogo(null)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t('settings.chamber.removeLogo')}
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">{t('settings.chamber.logoHint')}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>{t('settings.chamber.chamberName')} *</label>
              <input
                type="text"
                value={chamberName}
                onChange={(e) => setChamberName(e.target.value)}
                className={inputClass}
              />
              {fieldErrors.chamberName && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.chamberName}</p>
              )}
            </div>
            <div>
              <label className={labelClass}>{t('settings.chamber.banglaChamberName')}</label>
              <input
                type="text"
                value={chamberBanglaName}
                onChange={(e) => setChamberBanglaName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{t('settings.chamber.address')}</label>
              <textarea
                rows={2}
                value={chamberAddress}
                onChange={(e) => setChamberAddress(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{t('settings.chamber.banglaAddress')}</label>
              <textarea
                rows={2}
                value={chamberBanglaAddress}
                onChange={(e) => setChamberBanglaAddress(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{t('settings.chamber.phone')}</label>
              <input
                type="tel"
                value={chamberPhone}
                onChange={(e) => setChamberPhone(e.target.value)}
                className={inputClass}
                placeholder="01XXXXXXXXX"
              />
            </div>
            <div>
              <label className={labelClass}>{t('settings.chamber.altPhone')}</label>
              <input
                type="tel"
                value={chamberAltPhone}
                onChange={(e) => setChamberAltPhone(e.target.value)}
                className={inputClass}
                placeholder="01XXXXXXXXX"
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>
                {t('settings.chamber.visitingHours')} ({t('common.optional')})
              </label>
              <input
                type="text"
                value={chamberVisitingHours}
                onChange={(e) => setChamberVisitingHours(e.target.value)}
                className={inputClass}
                placeholder="Sat – Thu, 5:00 PM – 9:00 PM"
              />
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'prescription' && (
        <form
          onSubmit={(e) => void handleSaveRxPrefs(e)}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t('settings.prescription.heading')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t('settings.prescription.description')}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>{t('settings.prescription.defaultLanguage')}</label>
              <select
                value={rxLang}
                onChange={(e) => setRxLang(e.target.value as 'en' | 'bn')}
                className={inputClass}
              >
                <option value="en">English</option>
                <option value="bn">বাংলা (Bangla)</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>{t('settings.prescription.paperSize')}</label>
              <input
                type="text"
                readOnly
                value={t('settings.prescription.paperA4Only')}
                className={clsx(inputClass, 'bg-slate-50 text-slate-500 dark:bg-slate-800/60')}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-700 dark:bg-slate-800/60">
            <label className="flex cursor-pointer items-center gap-2.5 text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={rxShowPhoto}
                onChange={(e) => setRxShowPhoto(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              {t('settings.prescription.showDoctorPhoto')}
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={rxShowLogo}
                onChange={(e) => setRxShowLogo(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              {t('settings.prescription.showChamberLogo')}
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={rxShowBmdc}
                onChange={(e) => setRxShowBmdc(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              {t('settings.prescription.showBmdcRegNo')}
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={rxShowSignatureImage}
                onChange={(e) => setRxShowSignatureImage(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              {appLang === 'bn' ? 'প্রেসক্রিপশনে ডিজিটাল স্বাক্ষর দেখান' : 'Show Digital Signature on Prescription'}
            </label>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
            <label className={labelClass}>
              {appLang === 'bn' ? 'ডাক্তারের ডিজিটাল স্বাক্ষর (PNG/JPG)' : 'Doctor Digital Signature Image (PNG/JPG)'}
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              {rxSignatureImage ? (
                <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                  <img
                    src={rxSignatureImage}
                    alt="Signature preview"
                    className="h-12 max-w-[160px] object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setRxSignatureImage(null)}
                    className="rounded px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    {appLang === 'bn' ? 'মুছে ফেলুন' : 'Remove'}
                  </button>
                </div>
              ) : (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {appLang === 'bn' ? 'এখনো কোনো স্বাক্ষর আপলোড করা হয়নি।' : 'No signature image uploaded yet.'}
                </span>
              )}
              <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
                {appLang === 'bn' ? 'স্বাক্ষর আপলোড করুন' : 'Upload Signature'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => void handleImageUpload(e, setRxSignatureImage)}
                />
              </label>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              {appLang === 'bn'
                ? 'টিপ: স্বচ্ছ ব্যাকগ্রাউন্ড (Transparent PNG) ব্যবহার করলে প্রিন্টে সবচেয়ে পরিষ্কার দেখাবে (সর্বোচ্চ ৫০০ KB)।'
                : 'Tip: Use a transparent PNG for the cleanest printout (max 500 KB).'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className={labelClass}>{t('settings.prescription.signatureAreaText')}</label>
              <input
                type="text"
                value={rxSignatureText}
                onChange={(e) => setRxSignatureText(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>
                {appLang === 'bn'
                  ? 'বিপদের লক্ষণ / সতর্কতা বক্স (প্রতি লাইনে একটি — ঐচ্ছিক)'
                  : 'Warning / Danger Signs Box (one per line — optional)'}
              </label>
              <textarea
                rows={3}
                value={rxWarningSigns}
                onChange={(e) => setRxWarningSigns(e.target.value)}
                placeholder={
                  appLang === 'bn'
                    ? 'জ্বর ৩ দিনের বেশি থাকলে\nশ্বাসকষ্ট হলে\nশরীরে লাল দানা দেখা দিলে'
                    : 'Fever lasting more than 3 days\nShortness of breath\nSkin rash or bleeding'
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{t('settings.prescription.footerText')}</label>
              <textarea
                rows={2}
                value={rxFooterText}
                onChange={(e) => setRxFooterText(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'app' && (
        <form
          onSubmit={(e) => void handleSaveAppSettings(e)}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t('settings.app.heading')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t('settings.app.description')}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>{t('settings.app.language')}</label>
              <select
                value={appLang}
                onChange={(e) => setAppLang(e.target.value as 'en' | 'bn')}
                className={inputClass}
              >
                <option value="en">English</option>
                <option value="bn">বাংলা (Bangla)</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>{t('settings.app.theme')}</label>
              <select
                value={appTheme}
                onChange={(e) => setAppTheme(e.target.value as 'light' | 'dark')}
                className={inputClass}
              >
                <option value="light">{t('header.themeLight')}</option>
                <option value="dark">{t('header.themeDark')}</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>
                {appLang === 'bn' ? 'বাংলা ফন্ট (পুরো সফটওয়্যার ও প্রেসক্রিপশন)' : 'Bangla Font (Software UI & Prescription)'}
              </label>
              <select
                value={appBanglaFont}
                onChange={(e) => {
                  const next = e.target.value as BanglaFontFamily;
                  setAppBanglaFont(next);
                  setBanglaFontStore(next);
                }}
                className={inputClass}
              >
                {BANGLA_FONT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {appLang === 'bn' ? opt.labelBn : opt.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {appLang === 'bn'
                  ? 'নমুনা: ডাঃ বদরুল ইসলাম — খাবার পর ১+০+১ ৭ দিন।'
                  : 'Preview: ডাঃ বদরুল ইসলাম — খাবার পর ১+০+১ ৭ দিন।'}
              </p>
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
            <div className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                  {t('settings.app.lockHeading')}
                </p>
                <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
                  {t('settings.app.lockNote')}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={appLockEnabled}
                  onChange={(e) => setAppLockEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                {t('settings.app.lockEnabled')}
              </label>
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-600 dark:text-slate-300">
                  {t('settings.app.lockTimeout')}
                </label>
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={appLockTimeout}
                  onChange={(e) => setAppLockTimeout(Number(e.target.value) || 15)}
                  className="w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
              <Database className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              {t('settings.app.dbStatus')}
            </div>
            <div className="grid grid-cols-1 gap-2 pt-1 text-xs sm:grid-cols-3">
              <div>
                <span className="text-slate-500 dark:text-slate-400">{t('common.status')}: </span>
                <Badge variant="teal">
                  {dbStatus.connected ? t('settings.app.dbConnected') : t('app.dbUnavailable')}
                </Badge>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">
                  {t('settings.app.dbMigrations')}:{' '}
                </span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {dbStatus.migrationCount}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">
                  {t('settings.app.dbEncryption')}:{' '}
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  {dbStatus.encryptionEnabled ? 'Enabled' : t('settings.app.encryptionPlanned')}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className={labelClass}>{t('settings.app.backupLocation')}</label>
            <input
              type="text"
              value={backupLocation}
              onChange={(e) => setBackupLocation(e.target.value)}
              className={inputClass}
              placeholder="e.g. D:\\DoctorCareBackups"
            />
            <p className="mt-1 text-[11px] text-slate-500">{t('settings.app.backupHint')}</p>
          </div>

          <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'app' && (
        <div className="mt-5 space-y-5">
          <SecuritySettingsCard
            onStatusChanged={(sec) => {
              window.dispatchEvent(
                new CustomEvent('dc-security-change', {
                  detail: { enabled: sec.enabled, autoLockMinutes: sec.autoLockMinutes },
                })
              );
            }}
            onLockNow={() => {
              window.dispatchEvent(
                new CustomEvent('dc-security-change', { detail: { lockNow: true } })
              );
            }}
          />
          <AboutSoftwareCard />
        </div>
      )}
    </div>
  );
}
