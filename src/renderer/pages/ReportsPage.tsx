import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Users,
  Stethoscope,
  FileText,
  CalendarDays,
  Pill,
  Download,
  BarChart3,
} from 'lucide-react';
import type { ReportSummary } from '@shared/types';
import { doctorCareApi } from '../services/api';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';

function downloadCsv(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ReportsPage() {
  const { t } = useTranslation();
  const [days, setDays] = useState(30);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await doctorCareApi.getReportSummary(days);
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleExportCsv = () => {
    if (!summary) return;
    const lines = [
      'Section,Metric,Value',
      `Overview,Total Patients,${summary.totalPatients}`,
      `Overview,New Patients (${days === 0 ? 'All Time' : `${days}d`}),${summary.newPatients}`,
      `Overview,Consultations,${summary.totalConsultations}`,
      `Overview,Prescriptions,${summary.totalPrescriptions}`,
      `Overview,Finalized Prescriptions,${summary.finalizedPrescriptions}`,
      `Overview,Draft Prescriptions,${summary.draftPrescriptions}`,
      `Overview,Appointments,${summary.totalAppointments}`,
      `Overview,Active Medicines,${summary.activeMedicines}`,
      `Gender,Male,${summary.genderBreakdown.male}`,
      `Gender,Female,${summary.genderBreakdown.female}`,
      `Gender,Other,${summary.genderBreakdown.other}`,
      ...summary.topMedicines.map(
        (m) => `Top Medicine,"${m.medicineName.replace(/"/g, '""')}",${m.count}`
      ),
      ...summary.dailyActivity.map(
        (d) => `Daily Activity,${d.date},"Consultations: ${d.consultations} / Rx: ${d.prescriptions}"`
      ),
    ];
    downloadCsv(`doctorcare-report-${days === 0 ? 'all' : `${days}d`}.csv`, lines.join('\n'));
  };

  if (loading && !summary) {
    return <LoadingState label={t('common.loading')} />;
  }
  if (error || !summary) {
    return <ErrorState message={error || 'Unable to load report.'} onRetry={() => void loadReport()} retryLabel={t('common.retry')} />;
  }

  const genderTotal =
    summary.genderBreakdown.male + summary.genderBreakdown.female + summary.genderBreakdown.other;
  const rxTotal = Math.max(1, summary.totalPrescriptions);
  const topMax = Math.max(1, ...(summary.topMedicines.map((m) => m.count)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('reports.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('reports.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
          >
            <option value={7}>{t('reports.ranges.d7')}</option>
            <option value={30}>{t('reports.ranges.d30')}</option>
            <option value={90}>{t('reports.ranges.d90')}</option>
            <option value={0}>{t('reports.ranges.all')}</option>
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-medium text-white hover:bg-brand-700"
          >
            <Download className="h-4 w-4" />
            {t('reports.exportCsv')}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Users className="h-4 w-4 text-brand-600" />
            {t('reports.kpi.totalPatients')}
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {summary.totalPatients}
          </p>
          <p className="mt-0.5 text-[11px] text-teal-600">+{summary.newPatients} {t('reports.kpi.new')}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Stethoscope className="h-4 w-4 text-indigo-600" />
            {t('reports.kpi.consultations')}
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {summary.totalConsultations}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <FileText className="h-4 w-4 text-teal-600" />
            {t('reports.kpi.prescriptions')}
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {summary.totalPrescriptions}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {summary.finalizedPrescriptions} {t('reports.kpi.finalized')} · {summary.draftPrescriptions} {t('reports.kpi.draft')}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <CalendarDays className="h-4 w-4 text-amber-600" />
            {t('reports.kpi.appointments')}
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {summary.totalAppointments}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Pill className="h-4 w-4 text-rose-500" />
            {t('reports.kpi.activeMedicines')}
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {summary.activeMedicines}
          </p>
        </div>
      </div>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <BarChart3 className="h-4 w-4 text-brand-600" />
            {t('reports.sections.gender')}
          </h2>
          <div className="mt-4 space-y-3">
            {[
              { label: t('common.male'), value: summary.genderBreakdown.male, color: 'bg-brand-600' },
              { label: t('common.female'), value: summary.genderBreakdown.female, color: 'bg-teal-500' },
              { label: t('common.other'), value: summary.genderBreakdown.other, color: 'bg-amber-500' },
            ].map((row) => {
              const pct = genderTotal > 0 ? Math.round((row.value / genderTotal) * 100) : 0;
              return (
                <div key={row.label}>
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>{row.label}</span>
                    <span className="font-semibold">
                      {row.value} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <h3 className="mt-6 text-xs font-semibold uppercase tracking-wider text-slate-500">
            {t('reports.sections.rxStatus')}
          </h3>
          <div className="mt-3 space-y-2">
            {[
              {
                label: t('reports.kpi.finalized'),
                value: summary.finalizedPrescriptions,
                color: 'bg-teal-600',
              },
              {
                label: t('reports.kpi.draft'),
                value: summary.draftPrescriptions,
                color: 'bg-slate-400',
              },
            ].map((row) => {
              const pct = Math.round((row.value / rxTotal) * 100);
              return (
                <div key={row.label}>
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>{row.label}</span>
                    <span className="font-semibold">{row.value}</span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Pill className="h-4 w-4 text-teal-600" />
            {t('reports.sections.topMedicines')}
          </h2>
          {summary.topMedicines.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">{t('reports.empty')}</p>
          ) : (
            <div className="mt-4 space-y-3">
              {summary.topMedicines.map((med) => {
                const pct = Math.round((med.count / topMax) * 100);
                return (
                  <div key={`${med.medicineName}-${med.genericName ?? ''}`}>
                    <div className="flex justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {med.medicineName}
                        {med.genericName && (
                          <span className="ml-1 font-normal text-slate-400">
                            ({med.genericName})
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 font-semibold text-slate-700 dark:text-slate-300">
                        {med.count}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full rounded-full bg-teal-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Daily Activity Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t('reports.sections.dailyActivity')}
          </h2>
        </div>
        {summary.dailyActivity.length === 0 ? (
          <p className="p-5 text-xs text-slate-500">{t('reports.empty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-5 py-2.5">{t('reports.table.date')}</th>
                  <th className="px-5 py-2.5">{t('reports.kpi.consultations')}</th>
                  <th className="px-5 py-2.5">{t('reports.kpi.prescriptions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {summary.dailyActivity.map((d) => (
                  <tr key={d.date} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-5 py-2.5 font-mono text-slate-700 dark:text-slate-300">
                      {d.date}
                    </td>
                    <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                      {d.consultations}
                    </td>
                    <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                      {d.prescriptions}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
