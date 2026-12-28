import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import type { DuplicatePatientMatch, Gender, PatientRecord } from '@shared/types';
import { createPatientSchema, type CreatePatientInput } from '@shared/validation/patient';
import { doctorCareApi } from '../../services/api';
import { calculateAgeFromDob } from '../../utils/format';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

interface PatientFormProps {
  initialPatient?: PatientRecord | null;
  onSubmit: (data: CreatePatientInput) => Promise<void>;
  onCancel: () => void;
  onOpenExisting?: (patientId: number) => void;
  submitting?: boolean;
}

export function PatientForm({
  initialPatient,
  onSubmit,
  onCancel,
  onOpenExisting,
  submitting = false,
}: PatientFormProps) {
  const { t } = useTranslation();

  const [fullName, setFullName] = useState(initialPatient?.fullName ?? '');
  const [banglaName, setBanglaName] = useState(initialPatient?.banglaName ?? '');
  const [ageYears, setAgeYears] = useState(
    initialPatient?.ageYears !== null && initialPatient?.ageYears !== undefined
      ? String(initialPatient.ageYears)
      : ''
  );
  const [dateOfBirth, setDateOfBirth] = useState(initialPatient?.dateOfBirth ?? '');
  const [gender, setGender] = useState<Gender>(initialPatient?.gender ?? 'male');
  const [phone, setPhone] = useState(initialPatient?.phone ?? '');
  const [altPhone, setAltPhone] = useState(initialPatient?.altPhone ?? '');
  const [address, setAddress] = useState(initialPatient?.address ?? '');
  const [bloodGroup, setBloodGroup] = useState(initialPatient?.bloodGroup ?? '');
  const [emergencyContact, setEmergencyContact] = useState(initialPatient?.emergencyContact ?? '');
  const [knownAllergies, setKnownAllergies] = useState(initialPatient?.knownAllergies ?? '');
  const [chronicConditions, setChronicConditions] = useState(
    initialPatient?.chronicConditions ?? ''
  );
  const [notes, setNotes] = useState(initialPatient?.notes ?? '');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [duplicates, setDuplicates] = useState<DuplicatePatientMatch[]>([]);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);

  const buildPayload = () => ({
    fullName,
    banglaName: banglaName || null,
    dateOfBirth: dateOfBirth || null,
    ageYears: ageYears.trim() === '' ? null : Number(ageYears),
    gender,
    phone,
    altPhone: altPhone || null,
    address: address || null,
    bloodGroup: (bloodGroup || null) as CreatePatientInput['bloodGroup'],
    emergencyContact: emergencyContact || null,
    knownAllergies: knownAllergies || null,
    chronicConditions: chronicConditions || null,
    notes: notes || null,
  });

  const handleSubmit = async (e: FormEvent, skipDuplicateCheck = false) => {
    e.preventDefault();
    setFieldErrors({});

    const parsed = createPatientSchema.safeParse(buildPayload());
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    if (!skipDuplicateCheck) {
      try {
        setCheckingDuplicates(true);
        const found = await doctorCareApi.checkDuplicatePatients({
          fullName: parsed.data.fullName,
          phone: parsed.data.phone,
          excludeId: initialPatient?.id,
        });
        if (found.length > 0) {
          setDuplicates(found);
          return;
        }
      } catch {
        // Proceed cleanly to main process validation if duplicate check fails
      } finally {
        setCheckingDuplicates(false);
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
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                {t('patients.duplicateTitle')}
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                {t('patients.duplicateDescription')}
              </p>
              <ul className="mt-3 space-y-2">
                {duplicates.map((match) => (
                  <li
                    key={match.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs dark:border-amber-800/70 dark:bg-slate-900"
                  >
                    <div>
                      <span className="font-mono font-medium text-brand-700 dark:text-brand-300">
                        {match.patientCode}
                      </span>{' '}
                      · <span className="font-semibold text-slate-900 dark:text-slate-100">{match.fullName}</span>
                      {match.phone && <span className="ml-2 font-mono text-slate-500">{match.phone}</span>}
                      <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                        {match.reason === 'both'
                          ? t('patients.reasonBoth')
                          : match.reason === 'phone'
                            ? t('patients.reasonPhone')
                            : t('patients.reasonName')}
                      </span>
                    </div>
                    {onOpenExisting && (
                      <button
                        type="button"
                        onClick={() => onOpenExisting(match.id)}
                        className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline dark:text-brand-300"
                      >
                        {t('patients.reviewExisting')}
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDuplicates([])}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={(e) => void handleSubmit(e as unknown as FormEvent, true)}
                  className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {t('patients.registerAnyway')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass}>{t('patients.fullName')} *</label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={inputClass}
            placeholder="e.g. Md. Rafiqul Islam"
          />
          {fieldErrors.fullName && (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.fullName}</p>
          )}
        </div>

        <div>
          <label className={labelClass}>
            {t('patients.banglaName')} ({t('common.optional')})
          </label>
          <input
            type="text"
            value={banglaName}
            onChange={(e) => setBanglaName(e.target.value)}
            className={inputClass}
            placeholder="যেমন: মোঃ রফিকুল ইসলাম"
          />
        </div>

        <div>
          <label className={labelClass}>{t('patients.ageYears')}</label>
          <input
            type="number"
            min={0}
            max={130}
            value={ageYears}
            onChange={(e) => {
              const nextAge = e.target.value;
              setAgeYears(nextAge);
              if (dateOfBirth && nextAge.trim() !== '') {
                const computed = calculateAgeFromDob(dateOfBirth);
                if (computed !== Number(nextAge)) {
                  setDateOfBirth('');
                }
              }
            }}
            className={inputClass}
            placeholder="e.g. 38"
          />
          {fieldErrors.ageYears && (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.ageYears}</p>
          )}
        </div>

        <div>
          <label className={labelClass}>
            {t('patients.dateOfBirth')} ({t('common.optional')})
          </label>
          <input
            type="date"
            value={dateOfBirth}
            onChange={(e) => {
              const nextDob = e.target.value;
              setDateOfBirth(nextDob);
              const computed = calculateAgeFromDob(nextDob);
              if (computed !== null) {
                setAgeYears(String(computed));
              }
            }}
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass}>{t('patients.gender')} *</label>
          <select
            value={gender}
            onChange={(e) => setGender(e.target.value as Gender)}
            className={inputClass}
          >
            <option value="male">{t('common.male')}</option>
            <option value="female">{t('common.female')}</option>
            <option value="other">{t('common.other')}</option>
          </select>
        </div>

        <div>
          <label className={labelClass}>
            {t('patients.bloodGroup')} ({t('common.optional')})
          </label>
          <select
            value={bloodGroup}
            onChange={(e) => setBloodGroup(e.target.value)}
            className={inputClass}
          >
            <option value="">—</option>
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass}>{t('patients.phone')} *</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={inputClass}
            placeholder="01XXXXXXXXX"
          />
          {fieldErrors.phone && <p className="mt-1 text-xs text-rose-600">{fieldErrors.phone}</p>}
        </div>

        <div>
          <label className={labelClass}>
            {t('patients.altPhone')} ({t('common.optional')})
          </label>
          <input
            type="tel"
            value={altPhone}
            onChange={(e) => setAltPhone(e.target.value)}
            className={inputClass}
            placeholder="01XXXXXXXXX"
          />
          {fieldErrors.altPhone && (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.altPhone}</p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className={labelClass}>
            {t('patients.address')} ({t('common.optional')})
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className={inputClass}
            placeholder="Village / Road, Upazila, District"
          />
        </div>

        <div>
          <label className={labelClass}>
            {t('patients.emergencyContact')} ({t('common.optional')})
          </label>
          <input
            type="text"
            value={emergencyContact}
            onChange={(e) => setEmergencyContact(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass}>{t('patients.knownAllergies')}</label>
          <input
            type="text"
            value={knownAllergies}
            onChange={(e) => setKnownAllergies(e.target.value)}
            className={inputClass}
            placeholder="e.g. Penicillin, NSAIDs"
          />
        </div>

        <div className="sm:col-span-2">
          <label className={labelClass}>{t('patients.chronicConditions')}</label>
          <input
            type="text"
            value={chronicConditions}
            onChange={(e) => setChronicConditions(e.target.value)}
            className={inputClass}
            placeholder="e.g. Hypertension, Type 2 Diabetes"
          />
        </div>

        <div className="sm:col-span-2">
          <label className={labelClass}>{t('patients.notes')}</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          disabled={submitting || checkingDuplicates}
          className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {submitting || checkingDuplicates ? t('common.loading') : t('common.save')}
        </button>
      </div>
    </form>
  );
}
