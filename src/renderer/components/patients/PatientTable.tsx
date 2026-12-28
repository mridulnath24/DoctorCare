import { useTranslation } from 'react-i18next';
import { Eye, Pencil, Archive, RotateCcw, AlertCircle } from 'lucide-react';
import type { PatientRecord } from '@shared/types';
import { Badge } from '../ui/Badge';
import { displayPatientAge, formatDate } from '../../utils/format';

interface PatientTableProps {
  patients: PatientRecord[];
  onView: (patient: PatientRecord) => void;
  onEdit: (patient: PatientRecord) => void;
  onArchiveToggle: (patient: PatientRecord) => void;
}

export function PatientTable({ patients, onView, onEdit, onArchiveToggle }: PatientTableProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'bn' ? 'bn' : 'en';

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              <th className="px-4 py-3">{t('patients.patientId')}</th>
              <th className="px-4 py-3">{t('patients.fullName')}</th>
              <th className="px-4 py-3">
                {t('patients.ageYears')} / {t('patients.gender')}
              </th>
              <th className="px-4 py-3">{t('patients.phone')}</th>
              <th className="px-4 py-3">{t('patients.bloodGroup')}</th>
              <th className="px-4 py-3">{t('patients.lastVisit')}</th>
              <th className="px-4 py-3 text-right">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {patients.map((patient) => {
              const age = displayPatientAge(patient.ageYears, patient.dateOfBirth);
              return (
                <tr
                  key={patient.id}
                  className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                >
                  <td className="px-4 py-3 font-mono text-xs font-medium text-brand-700 dark:text-brand-300">
                    <button
                      type="button"
                      onClick={() => onView(patient)}
                      className="hover:underline"
                    >
                      {patient.patientCode}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => onView(patient)}
                          className="font-medium text-slate-900 hover:text-brand-700 dark:text-slate-100 dark:hover:text-brand-300"
                        >
                          {patient.fullName}
                        </button>
                        {patient.banglaName && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {patient.banglaName}
                          </p>
                        )}
                      </div>
                      {patient.isArchived && (
                        <Badge variant="slate">{t('common.archived')}</Badge>
                      )}
                      {patient.knownAllergies && (
                        <span
                          title={`${t('patients.knownAllergies')}: ${patient.knownAllergies}`}
                          className="text-rose-500"
                        >
                          <AlertCircle className="h-4 w-4" />
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {age !== null ? `${age} ${t('common.years')}` : '—'} ·{' '}
                    {t(`common.${patient.gender}`)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                    {patient.phone}
                  </td>
                  <td className="px-4 py-3">
                    {patient.bloodGroup ? (
                      <Badge variant="teal">{patient.bloodGroup}</Badge>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    {patient.lastVisitDate ? (
                      <span>
                        {formatDate(patient.lastVisitDate, locale)} ({patient.visitCount ?? 0})
                      </span>
                    ) : (
                      <span>0 {t('common.visits')}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onView(patient)}
                        title={t('common.view')}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-900/30 dark:hover:text-brand-300"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(patient)}
                        title={t('common.edit')}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onArchiveToggle(patient)}
                        title={patient.isArchived ? t('common.restore') : t('common.archive')}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-amber-900/30 dark:hover:text-amber-300"
                      >
                        {patient.isArchived ? (
                          <RotateCcw className="h-4 w-4" />
                        ) : (
                          <Archive className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
