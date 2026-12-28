import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import type {
  DuplicateMedicineMatch,
  MedicineRecord,
  MedicineSource,
  MedicineVerificationStatus,
} from '@shared/types';
import { createMedicineSchema, type CreateMedicineInput } from '@shared/validation/medicine';
import { doctorCareApi } from '../../services/api';

interface MedicineFormProps {
  initialMedicine?: MedicineRecord | null;
  onSubmit: (input: CreateMedicineInput) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
}

export function MedicineForm({
  initialMedicine,
  onSubmit,
  onCancel,
  submitting = false,
}: MedicineFormProps) {
  const { t } = useTranslation();

  const [brandName, setBrandName] = useState(initialMedicine?.brandName ?? '');
  const [banglaBrandName, setBanglaBrandName] = useState(initialMedicine?.banglaBrandName ?? '');
  const [genericName, setGenericName] = useState(initialMedicine?.genericName ?? '');
  const [strength, setStrength] = useState(initialMedicine?.strength ?? '');
  const [dosageForm, setDosageForm] = useState(initialMedicine?.dosageForm ?? '');
  const [manufacturer, setManufacturer] = useState(initialMedicine?.manufacturer ?? '');
  const [category, setCategory] = useState(initialMedicine?.category ?? '');
  const [route, setRoute] = useState(initialMedicine?.route ?? '');
  const [packSize, setPackSize] = useState(initialMedicine?.packSize ?? '');
  const [defaultInstructions, setDefaultInstructions] = useState(
    initialMedicine?.defaultInstructions ?? ''
  );
  const [source, setSource] = useState<MedicineSource>(initialMedicine?.source ?? 'custom');
  const [sourceName, setSourceName] = useState(initialMedicine?.sourceName ?? '');
  const [verificationStatus, setVerificationStatus] = useState<MedicineVerificationStatus>(
    initialMedicine?.verificationStatus ?? 'doctor_verified'
  );
  const [isFavorite, setIsFavorite] = useState(initialMedicine?.isFavorite ?? false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [duplicates, setDuplicates] = useState<DuplicateMedicineMatch[]>([]);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: FormEvent, skipDup = false) => {
    e.preventDefault();
    setFieldErrors({});

    const parsed = createMedicineSchema.safeParse({
      brandName,
      banglaBrandName: banglaBrandName || null,
      genericName: genericName || null,
      strength: strength || null,
      dosageForm: dosageForm || null,
      manufacturer: manufacturer || null,
      category: category || null,
      route: route || null,
      packSize: packSize || null,
      defaultInstructions: defaultInstructions || null,
      source,
      sourceName: sourceName || null,
      verificationStatus,
      isFavorite,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    if (!skipDup) {
      try {
        setChecking(true);
        const matches = await doctorCareApi.checkMedicineDuplicates({
          brandName: parsed.data.brandName,
          genericName: parsed.data.genericName,
          strength: parsed.data.strength,
          dosageForm: parsed.data.dosageForm,
          excludeId: initialMedicine?.id,
        });
        if (matches.length > 0) {
          setDuplicates(matches);
          return;
        }
      } catch {
        // continue cleanly
      } finally {
        setChecking(false);
      }
    }

    setDuplicates([]);
    await onSubmit(parsed.data);
  };

  const inputClass =
    'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';
  const labelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-300';

  return (
    <form onSubmit={(e) => void handleSubmit(e, false)} className="space-y-4">
      {duplicates.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/40">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="flex-1 text-xs">
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                {t('medicines.duplicate.title')}
              </p>
              <p className="mt-0.5 text-amber-800 dark:text-amber-300">
                {t('medicines.duplicate.description')}
              </p>
              <ul className="mt-2 space-y-1">
                {duplicates.map((m) => (
                  <li key={m.id} className="font-medium text-slate-800 dark:text-slate-200">
                    {m.brandName} {m.strength ? `(${m.strength})` : ''}{' '}
                    {m.dosageForm ? `· ${m.dosageForm}` : ''}
                    {m.isArchived ? ' [Archived]' : ''}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDuplicates([])}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1 font-medium text-amber-900"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  onClick={(e) => void handleSubmit(e as unknown as FormEvent, true)}
                  className="rounded-lg bg-amber-600 px-3 py-1 font-medium text-white hover:bg-amber-700"
                >
                  {t('medicines.duplicate.addAnyway')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass}>{t('medicines.fields.brandName')} *</label>
          <input
            type="text"
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            className={inputClass}
          />
          {fieldErrors.brandName && (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.brandName}</p>
          )}
        </div>
        <div>
          <label className={labelClass}>{t('medicines.fields.banglaBrandName')}</label>
          <input
            type="text"
            value={banglaBrandName}
            onChange={(e) => setBanglaBrandName(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>{t('medicines.fields.genericName')}</label>
          <input
            type="text"
            value={genericName}
            onChange={(e) => setGenericName(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>{t('medicines.fields.strength')}</label>
          <input
            type="text"
            value={strength}
            onChange={(e) => setStrength(e.target.value)}
            className={inputClass}
            placeholder="e.g. 500 mg"
          />
        </div>
        <div>
          <label className={labelClass}>{t('medicines.fields.dosageForm')}</label>
          <input
            type="text"
            value={dosageForm}
            onChange={(e) => setDosageForm(e.target.value)}
            className={inputClass}
            placeholder="e.g. Tablet, Syrup, Capsule"
          />
        </div>
        <div>
          <label className={labelClass}>{t('medicines.fields.route')}</label>
          <input
            type="text"
            value={route}
            onChange={(e) => setRoute(e.target.value)}
            className={inputClass}
            placeholder="e.g. Oral, IV, Topical"
          />
        </div>
        <div>
          <label className={labelClass}>{t('medicines.fields.manufacturer')}</label>
          <input
            type="text"
            value={manufacturer}
            onChange={(e) => setManufacturer(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>{t('medicines.fields.category')}</label>
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>{t('medicines.fields.packSize')}</label>
          <input
            type="text"
            value={packSize}
            onChange={(e) => setPackSize(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>{t('medicines.fields.verificationStatus')}</label>
          <select
            value={verificationStatus}
            onChange={(e) => setVerificationStatus(e.target.value as MedicineVerificationStatus)}
            className={inputClass}
          >
            <option value="doctor_verified">{t('medicines.verification.doctor_verified')}</option>
            <option value="unverified">{t('medicines.verification.unverified')}</option>
            <option value="imported_unverified">
              {t('medicines.verification.imported_unverified')}
            </option>
          </select>
        </div>
        <div>
          <label className={labelClass}>{t('medicines.fields.source')}</label>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value as MedicineSource)}
            className={inputClass}
          >
            <option value="custom">{t('medicines.sources.custom')}</option>
            <option value="imported">{t('medicines.sources.imported')}</option>
            <option value="starter">{t('medicines.sources.starter')}</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>{t('medicines.fields.sourceName')}</label>
          <input
            type="text"
            value={sourceName}
            onChange={(e) => setSourceName(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass}>{t('medicines.fields.defaultInstructions')}</label>
          <textarea
            rows={2}
            value={defaultInstructions}
            onChange={(e) => setDefaultInstructions(e.target.value)}
            className={inputClass}
          />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={isFavorite}
            onChange={(e) => setIsFavorite(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand-600"
          />
          {t('medicines.favoritesOnly')}
        </label>
      </div>

      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          disabled={submitting || checking}
          className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {submitting || checking ? t('common.loading') : t('common.save')}
        </button>
      </div>
    </form>
  );
}
