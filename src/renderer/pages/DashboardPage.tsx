import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Users,
  UserPlus,
  Stethoscope,
  FileText,
  CalendarDays,
  Activity,
  Search,
} from 'lucide-react';
import type { DashboardStats } from '@shared/types';
import { doctorCareApi } from '../services/api';
import { StatCard } from '../components/ui/StatCard';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { formatDate } from '../utils/format';

export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'bn' ? 'bn' : 'en';
  const navigate = useNavigate();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await doctorCareApi.getDashboardStats();
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load dashboard statistics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  if (loading) return <LoadingState label={t('common.loading')} />;
  if (error || !stats) {
    return (
      <ErrorState
        message={error ?? t('app.dbUnavailable')}
        onRetry={() => void loadStats()}
        retryLabel={t('common.retry')}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('dashboard.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t('dashboard.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/patients?new=1')}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-700"
        >
          <UserPlus className="h-4 w-4" />
          {t('dashboard.registerPatient')}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label={t('dashboard.totalPatients')} value={stats.totalPatients} icon={Users} accent="brand" />
        <StatCard label={t('dashboard.todayPatients')} value={stats.todayPatients} icon={UserPlus} accent="teal" />
        <StatCard label={t('dashboard.todayConsultations')} value={stats.todayConsultations} icon={Stethoscope} accent="brand" />
        <StatCard label={t('dashboard.monthConsultations')} value={stats.monthConsultations} icon={Activity} accent="teal" />
        <StatCard label={t('dashboard.totalPrescriptions')} value={stats.totalPrescriptions} icon={FileText} accent="slate" />
        <StatCard label={t('dashboard.upcomingAppointments')} value={stats.upcomingAppointmentsCount} icon={CalendarDays} accent="slate" />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {t('dashboard.quickActions')}
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => navigate('/patients?new=1')}
            className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-left text-sm font-medium text-slate-800 transition-colors hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <UserPlus className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            {t('dashboard.registerPatient')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/patients')}
            className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-left text-sm font-medium text-slate-800 transition-colors hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Search className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            {t('dashboard.searchPatient')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/consultations/new')}
            className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-left text-sm font-medium text-slate-800 transition-colors hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Stethoscope className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            {t('dashboard.startConsultation')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/prescriptions')}
            className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-left text-sm font-medium text-slate-800 transition-colors hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <FileText className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            {t('dashboard.createPrescription')}
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('dashboard.recentPatients')}
            </h2>
            <button
              type="button"
              onClick={() => navigate('/patients')}
              className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
            >
              {t('nav.patients')} →
            </button>
          </div>
          {stats.recentPatients.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              {t('dashboard.noRecentPatients')}
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {stats.recentPatients.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => navigate(`/patients/${p.id}`)}
                      className="truncate text-sm font-medium text-slate-900 hover:text-brand-700 dark:text-slate-100 dark:hover:text-brand-300"
                    >
                      {p.fullName}
                    </button>
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {p.patientCode} · {p.phone}
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {formatDate(p.registeredAt, locale)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t('dashboard.recentConsultations')}
          </h2>
          {stats.recentConsultations.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              {t('dashboard.noRecentConsultations')}
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {stats.recentConsultations.map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => navigate(`/patients/${c.patientId}`)}
                      className="truncate text-sm font-medium text-slate-900 hover:text-brand-700 dark:text-slate-100"
                    >
                      {c.patientName ?? c.visitCode}
                    </button>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {c.diagnosis || c.chiefComplaints || c.visitCode}
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {formatDate(c.visitDate, locale)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
