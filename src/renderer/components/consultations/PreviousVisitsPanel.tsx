import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarClock, Eye, History } from 'lucide-react';
import type { ConsultationRecord } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { formatDateTime } from '../../utils/format';

interface PreviousVisitsPanelProps {
  visits: ConsultationRecord[];
  excludeId?: number;
}

export function PreviousVisitsPanel({ visits, excludeId }: PreviousVisitsPanelProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'bn' ? 'bn' : 'en';
  const [selected, setSelected] = useState<ConsultationRecord | null>(null);

  const visibleVisits = excludeId ? visits.filter((v) => v.id !== excludeId) : visits;

  return (
    <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/70">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
          <History className="h-4 w-4 text-slate-500" />
          {t('consultation.previousVisits.title')}
        </div>
        <Badge variant="amber">{t('consultation.previousVisits.badge')}</Badge>
      </div>

      {visibleVisits.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          {t('consultation.previousVisits.empty')}
        </p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {visibleVisits.map((visit) => (
            <div
              key={visit.id}
              className="rounded-lg border border-slate-200 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-medium text-brand-700 dark:text-brand-300">
                  {visit.visitCode}
                </span>
                <button
                  type="button"
                  onClick={() => setSelected(visit)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:underline dark:text-brand-400"
                >
                  <Eye className="h-3 w-3" />
                  {t('consultation.actions.openReadOnly')}
                </button>
              </div>
              <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <CalendarClock className="h-3 w-3" />
                {formatDateTime(visit.visitDate, locale)}
              </p>
              {visit.chiefComplaints && (
                <p className="mt-1.5 text-slate-700 dark:text-slate-300">
                  <span className="font-medium">{t('consultation.sections.complaints')}:</span>{' '}
                  {visit.chiefComplaints}
                </p>
              )}
              {visit.diagnosis && (
                <p className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                  {t('consultation.fields.diagnosis')}: {visit.diagnosis}
                </p>
              )}
              {(visit.bloodPressure || visit.pulse || visit.temperatureF || visit.weightKg) && (
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                  {visit.bloodPressure && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">
                      BP {visit.bloodPressure}
                    </span>
                  )}
                  {visit.pulse && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">
                      P {visit.pulse}
                    </span>
                  )}
                  {visit.temperatureF && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">
                      T {visit.temperatureF}°F
                    </span>
                  )}
                  {visit.weightKg && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">
                      Wt {visit.weightKg}kg
                    </span>
                  )}
                </div>
              )}
              <p className="mt-1.5 text-[10px] italic text-slate-400">
                {t('consultation.previousVisits.prescriptionsNote')}
              </p>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.visitCode} — ${t('consultation.previousVisits.badge')}` : ''}
        subtitle={selected ? formatDateTime(selected.visitDate, locale) : undefined}
        maxWidth="xl"
      >
        {selected && (
          <div className="space-y-3 text-sm">
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              {t('consultation.previousVisits.title')} — {t('consultation.previousVisits.badge')}
            </div>
            {selected.chiefComplaints && (
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {t('consultation.sections.complaints')}
                </p>
                <p className="mt-0.5 text-slate-900 dark:text-slate-100">
                  {selected.chiefComplaints}
                </p>
              </div>
            )}
            {selected.diagnosis && (
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {t('consultation.fields.diagnosis')}
                </p>
                <p className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                  {selected.diagnosis}
                </p>
              </div>
            )}
            {selected.bloodPressure && (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                BP: {selected.bloodPressure} | Pulse: {selected.pulse ?? '—'} | Temp:{' '}
                {selected.temperatureF ?? '—'} °F | SpO2: {selected.oxygenSaturation ?? '—'}% | BMI:{' '}
                {selected.bmi ?? '—'}
              </p>
            )}
            {selected.doctorNotes && (
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {t('consultation.fields.doctorNotes')}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                  {selected.doctorNotes}
                </p>
              </div>
            )}
            {selected.treatmentPlan && (
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {t('consultation.fields.treatmentPlan')}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                  {selected.treatmentPlan}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </section>
  );
}
