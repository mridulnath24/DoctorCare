import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CalendarPlus,
  CalendarDays,
  CheckCircle2,
  XCircle,
  Pencil,
  Trash2,
  Stethoscope,
  Clock,
} from 'lucide-react';
import type { AppointmentRecord, AppointmentStats, AppointmentStatus, PatientRecord } from '@shared/types';
import { doctorCareApi } from '../services/api';
import { useAppStore } from '../store/appStore';
import { formatDateTime } from '../utils/format';
import { SearchBar } from '../components/ui/SearchBar';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog';

function defaultDateTimeLocal(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AppointmentsPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'bn' ? 'bn' : 'en';
  const navigate = useNavigate();
  const { addToast } = useAppStore();

  const [items, setItems] = useState<AppointmentRecord[]>([]);
  const [stats, setStats] = useState<AppointmentStats>({
    today: 0,
    scheduled: 0,
    completed: 0,
    cancelled: 0,
  });
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<'today' | 'upcoming' | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AppointmentRecord | null>(null);
  const [patientId, setPatientId] = useState<string>('');
  const [scheduledAt, setScheduledAt] = useState(defaultDateTimeLocal());
  const [status, setStatus] = useState<AppointmentStatus>('scheduled');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AppointmentRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [listRes, statsRes, patientRes] = await Promise.all([
        doctorCareApi.listAppointments({
          search,
          scope,
          status: statusFilter,
          limit: 200,
          offset: 0,
        }),
        doctorCareApi.getAppointmentStats(),
        doctorCareApi.listPatients({
          includeArchived: false,
          gender: 'all',
          search: '',
          sortBy: 'name',
          sortDir: 'asc',
          limit: 200,
          offset: 0,
        }),
      ]);
      setItems(listRes.items);
      setStats(statsRes);
      setPatients(patientRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [search, scope, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 120);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openNewModal = () => {
    setEditing(null);
    setPatientId(patients[0] ? String(patients[0].id) : '');
    setScheduledAt(defaultDateTimeLocal());
    setStatus('scheduled');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (rec: AppointmentRecord) => {
    setEditing(rec);
    setPatientId(String(rec.patientId));
    setScheduledAt(rec.scheduledAt.slice(0, 16));
    setStatus(rec.status);
    setNotes(rec.notes ?? '');
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!patientId) {
      addToast('error', t('appointments.messages.selectPatient'));
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await doctorCareApi.updateAppointment({
          id: editing.id,
          patientId: Number(patientId),
          scheduledAt,
          status,
          notes: notes || null,
        });
        addToast('success', t('appointments.messages.updated'));
      } else {
        await doctorCareApi.createAppointment({
          patientId: Number(patientId),
          scheduledAt,
          status,
          notes: notes || null,
        });
        addToast('success', t('appointments.messages.created'));
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to save appointment.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (rec: AppointmentRecord, nextStatus: AppointmentStatus) => {
    try {
      await doctorCareApi.updateAppointment({ id: rec.id, status: nextStatus });
      addToast('success', t('appointments.messages.updated'));
      await loadData();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await doctorCareApi.deleteAppointment(deleteTarget.id);
      addToast('success', t('appointments.messages.deleted'));
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to delete appointment.');
    } finally {
      setDeleting(false);
    }
  };

  const inputClass =
    'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('appointments.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t('appointments.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
        >
          <CalendarPlus className="h-4 w-4" />
          {t('appointments.bookNew')}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <CalendarDays className="h-4 w-4 text-brand-600" />
            {t('appointments.stats.today')}
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">{stats.today}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="h-4 w-4 text-amber-600" />
            {t('appointments.stats.upcoming')}
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">{stats.scheduled}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <CheckCircle2 className="h-4 w-4 text-teal-600" />
            {t('appointments.stats.completed')}
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">{stats.completed}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <XCircle className="h-4 w-4 text-rose-500" />
            {t('appointments.stats.cancelled')}
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">{stats.cancelled}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder={t('appointments.searchPlaceholder')}
          className="min-w-[220px] flex-1"
        />
        <select
          value={scope}
          onChange={(e) => setScope(e.target.value as typeof scope)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">{t('appointments.filters.allDates')}</option>
          <option value="today">{t('appointments.filters.today')}</option>
          <option value="upcoming">{t('appointments.filters.upcoming')}</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">{t('common.all')}</option>
          <option value="scheduled">{t('appointments.status.scheduled')}</option>
          <option value="completed">{t('appointments.status.completed')}</option>
          <option value="cancelled">{t('appointments.status.cancelled')}</option>
        </select>
      </div>

      {loading ? (
        <LoadingState label={t('common.loading')} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadData()} retryLabel={t('common.retry')} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={t('appointments.empty.title')}
          description={t('appointments.empty.description')}
          action={
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              <CalendarPlus className="h-4 w-4" />
              {t('appointments.bookNew')}
            </button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-4 py-3">{t('appointments.table.dateTime')}</th>
                  <th className="px-4 py-3">{t('appointments.table.patient')}</th>
                  <th className="px-4 py-3">{t('appointments.table.phone')}</th>
                  <th className="px-4 py-3">{t('appointments.table.notes')}</th>
                  <th className="px-4 py-3">{t('common.status')}</th>
                  <th className="px-4 py-3 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 text-xs font-medium text-slate-800 dark:text-slate-200">
                      {formatDateTime(rec.scheduledAt, locale)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/patients/${rec.patientId}`)}
                        className="font-medium text-brand-700 hover:underline dark:text-brand-300"
                      >
                        {rec.patientName}
                      </button>
                      <p className="font-mono text-[10px] text-slate-400">{rec.patientCode}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {rec.patientPhone}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {rec.notes || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          rec.status === 'completed'
                            ? 'teal'
                            : rec.status === 'cancelled'
                              ? 'rose'
                              : 'amber'
                        }
                      >
                        {t(`appointments.status.${rec.status}`)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/consultations/new?patientId=${rec.patientId}`)}
                          title={t('appointments.actions.startConsultation')}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-900/30 dark:hover:text-brand-300"
                        >
                          <Stethoscope className="h-4 w-4" />
                        </button>
                        {rec.status === 'scheduled' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(rec, 'completed')}
                              title={t('appointments.actions.markCompleted')}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-teal-50 hover:text-teal-700 dark:hover:bg-teal-900/30 dark:hover:text-teal-300"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(rec, 'cancelled')}
                              title={t('appointments.actions.markCancelled')}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-amber-900/30 dark:hover:text-amber-300"
                            >
                              <XCircle className="h-4 w-4" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(rec)}
                          title={t('common.edit')}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rec)}
                          title={t('common.delete')}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-900/30 dark:hover:text-rose-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t('appointments.editTitle') : t('appointments.bookNew')}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('appointments.table.patient')} *
            </label>
            <select
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className={inputClass}
              required
            >
              <option value="">{t('appointments.messages.selectPatient')}</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.patientCode}) · {p.phone}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('appointments.table.dateTime')} *
            </label>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('common.status')}
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
              className={inputClass}
            >
              <option value="scheduled">{t('appointments.status.scheduled')}</option>
              <option value="completed">{t('appointments.status.completed')}</option>
              <option value="cancelled">{t('appointments.status.cancelled')}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('appointments.table.notes')}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClass}
              placeholder={t('appointments.notesPlaceholder')}
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {saving ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title={t('appointments.deleteTitle')}
        description={
          deleteTarget
            ? t('appointments.deleteDescription', { name: deleteTarget.patientName })
            : ''
        }
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        variant="danger"
        busy={deleting}
      />
    </div>
  );
}
