import { useTranslation } from 'react-i18next';
import { CalendarClock, Stethoscope } from 'lucide-react';
import type { ConsultationRecord } from '@shared/types';
import { EmptyState } from '../ui/EmptyState';
import { Badge } from '../ui/Badge';
import { formatDateTime } from '../../utils/format';

interface VisitHistoryProps {
  visits: ConsultationRecord[];
}

export function VisitHistory({ visits }: VisitHistoryProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'bn' ? 'bn' : 'en';

  if (visits.length === 0) {
    return (
      <EmptyState
        icon={Stethoscope}
        title={t('patients.noVisitsTitle')}
        description={t('patients.noVisitsDesc')}
      />
    );
  }

  return (
    <div className="space-y-3">
      {visits.map((visit) => (
        <div
          key={visit.id}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Badge variant="brand">{visit.visitCode}</Badge>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <CalendarClock className="h-3.5 w-3.5" />
                {formatDateTime(visit.visitDate, locale)}
              </span>
            </div>
            {visit.bmi !== null && (
              <Badge variant="teal">
                {t('visit.bmiLabel')}: {visit.bmi}
              </Badge>
            )}
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            {visit.chiefComplaints && (
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t('visit.chiefComplaints')}
                </p>
                <p className="mt-0.5 text-slate-800 dark:text-slate-200">{visit.chiefComplaints}</p>
              </div>
            )}
            {visit.diagnosis && (
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t('visit.diagnosis')}
                </p>
                <p className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                  {visit.diagnosis}
                </p>
              </div>
            )}
          </div>

          {(visit.bloodPressure || visit.pulse || visit.temperatureF || visit.weightKg) && (
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-300">
              {visit.bloodPressure && (
                <span className="rounded-md bg-slate-100 px-2 py-1 dark:bg-slate-800">
                  BP: {visit.bloodPressure}
                </span>
              )}
              {visit.pulse && (
                <span className="rounded-md bg-slate-100 px-2 py-1 dark:bg-slate-800">
                  Pulse: {visit.pulse} bpm
                </span>
              )}
              {visit.temperatureF && (
                <span className="rounded-md bg-slate-100 px-2 py-1 dark:bg-slate-800">
                  Temp: {visit.temperatureF} °F
                </span>
              )}
              {visit.weightKg && (
                <span className="rounded-md bg-slate-100 px-2 py-1 dark:bg-slate-800">
                  Weight: {visit.weightKg} kg
                </span>
              )}
            </div>
          )}

          {visit.doctorNotes && (
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">{visit.doctorNotes}</p>
          )}
        </div>
      ))}
    </div>
  );
}
