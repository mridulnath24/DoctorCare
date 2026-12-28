import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '../ui/Modal';
import { computeBmi, type CreateConsultationInput } from '@shared/validation/consultation';

interface QuickVisitModalProps {
  open: boolean;
  onClose: () => void;
  patientId: number;
  patientName: string;
  onSave: (input: CreateConsultationInput) => Promise<void>;
}

export function QuickVisitModal({
  open,
  onClose,
  patientId,
  patientName,
  onSave,
}: QuickVisitModalProps) {
  const { t } = useTranslation();
  const [chiefComplaints, setChiefComplaints] = useState('');
  const [bloodPressure, setBloodPressure] = useState('');
  const [pulse, setPulse] = useState('');
  const [temperatureF, setTemperatureF] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [doctorNotes, setDoctorNotes] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [busy, setBusy] = useState(false);

  const bmiPreview = computeBmi(
    weightKg.trim() ? Number(weightKg) : null,
    heightCm.trim() ? Number(heightCm) : null
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSave({
        patientId,
        chiefComplaints: chiefComplaints || null,
        bloodPressure: bloodPressure || null,
        pulse: pulse.trim() ? Number(pulse) : null,
        temperatureF: temperatureF.trim() ? Number(temperatureF) : null,
        weightKg: weightKg.trim() ? Number(weightKg) : null,
        heightCm: heightCm.trim() ? Number(heightCm) : null,
        diagnosis: diagnosis || null,
        doctorNotes: doctorNotes || null,
        followUpDate: followUpDate || null,
      });
      setChiefComplaints('');
      setBloodPressure('');
      setPulse('');
      setTemperatureF('');
      setWeightKg('');
      setHeightCm('');
      setDiagnosis('');
      setDoctorNotes('');
      setFollowUpDate('');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';
  const labelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-300';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('visit.modalTitle')}
      subtitle={patientName}
      maxWidth="xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className={labelClass}>{t('visit.chiefComplaints')}</label>
          <textarea
            rows={2}
            value={chiefComplaints}
            onChange={(e) => setChiefComplaints(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label className={labelClass}>{t('visit.bloodPressure')}</label>
            <input
              type="text"
              placeholder="120/80"
              value={bloodPressure}
              onChange={(e) => setBloodPressure(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>{t('visit.pulse')}</label>
            <input
              type="number"
              value={pulse}
              onChange={(e) => setPulse(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>{t('visit.temperatureF')}</label>
            <input
              type="number"
              step="0.1"
              value={temperatureF}
              onChange={(e) => setTemperatureF(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>{t('visit.weightKg')}</label>
            <input
              type="number"
              step="0.1"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>{t('visit.heightCm')}</label>
            <input
              type="number"
              step="0.1"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="flex flex-col justify-end">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {t('visit.bmiLabel')}: <span className="font-semibold">{bmiPreview ?? '—'}</span>
            </div>
          </div>
        </div>

        <div>
          <label className={labelClass}>{t('visit.diagnosis')}</label>
          <input
            type="text"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>{t('visit.followUpDate')}</label>
            <input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className={labelClass}>{t('visit.notes')}</label>
          <textarea
            rows={2}
            value={doctorNotes}
            onChange={(e) => setDoctorNotes(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {busy ? t('common.loading') : t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
