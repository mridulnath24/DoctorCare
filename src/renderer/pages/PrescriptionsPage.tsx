import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Archive, Copy, Eye, FilePlus2, FileText, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import type { PrescriptionRecord, PrescriptionStatusFilter } from '@shared/types';
import { doctorCareApi } from '../services/api';
import { useAppStore } from '../store/appStore';
import { SearchBar } from '../components/ui/SearchBar';
import { Badge } from '../components/ui/Badge';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog';
import { formatDate } from '../utils/format';

export function PrescriptionsPage() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'bn' ? 'bn' : 'en';
  const { addToast } = useAppStore();

  const [items, setItems] = useState<PrescriptionRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<PrescriptionStatusFilter>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [archiveTarget, setArchiveTarget] = useState<PrescriptionRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PrescriptionRecord | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await doctorCareApi.listPrescriptions({
        search,
        status,
        dateFrom: dateFrom || null,
        dateTo: dateTo || null,
        includeArchived: status === 'archived',
        limit: 100,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load prescriptions.');
    } finally {
      setLoading(false);
    }
  }, [search, status, dateFrom, dateTo]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleDuplicate = async (rx: PrescriptionRecord) => {
    setBusyId(rx.id);
    try {
      const copy = await doctorCareApi.duplicatePrescription(rx.id);
      addToast('success', t('prescriptions.messages.duplicated'));
      navigate(`/prescriptions/${copy.id}/edit`);
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to duplicate.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePermanentConfirm = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await doctorCareApi.deletePrescriptionPermanent(deleteTarget.id);
      addToast('success', t('prescriptions.messages.deletedPermanent'));
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to delete prescription.');
    } finally {
      setBusyId(null);
    }
  };

  const handleArchiveConfirm = async () => {
    if (!archiveTarget) return;
    setBusyId(archiveTarget.id);
    try {
      if (archiveTarget.isArchived) {
        await doctorCareApi.restorePrescription(archiveTarget.id);
        addToast('success', t('prescriptions.messages.restored'));
      } else {
        await doctorCareApi.archivePrescription(archiveTarget.id);
        addToast('success', t('prescriptions.messages.archived'));
      }
      setArchiveTarget(null);
      await loadData();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            {t('prescriptions.title')}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t('prescriptions.subtitle', { count: total })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/prescriptions/new')}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          <FilePlus2 className="h-4 w-4" />
          {t('prescriptions.actions.new')}
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 md:grid-cols-12">
        <div className="md:col-span-5">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder={t('prescriptions.filters.searchPlaceholder')}
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as PrescriptionStatusFilter)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">{t('prescriptions.status.all')}</option>
            <option value="draft">{t('prescriptions.status.draft')}</option>
            <option value="finalized">{t('prescriptions.status.finalized')}</option>
            <option value="archived">{t('prescriptions.status.archived')}</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            title={t('prescriptions.filters.dateFrom')}
          />
        </div>
        <div className="md:col-span-2">
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            title={t('prescriptions.filters.dateTo')}
          />
        </div>
      </div>

      {loading ? (
        <LoadingState label={t('common.loading')} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadData()} retryLabel={t('common.retry')} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={t('prescriptions.empty.title')}
          description={t('prescriptions.empty.description')}
          action={
            <button
              type="button"
              onClick={() => navigate('/prescriptions/new')}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              <FilePlus2 className="h-4 w-4" />
              {t('prescriptions.actions.new')}
            </button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">{t('prescriptions.table.code')}</th>
                <th className="px-4 py-3">{t('prescriptions.table.patient')}</th>
                <th className="px-4 py-3">{t('prescriptions.table.date')}</th>
                <th className="px-4 py-3">{t('prescriptions.table.medicines')}</th>
                <th className="px-4 py-3">{t('prescriptions.table.status')}</th>
                <th className="px-4 py-3 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((rx) => (
                <tr key={rx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-300">
                      {rx.prescriptionCode}
                    </span>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {rx.visitCode ? rx.visitCode : t('prescriptions.badges.standalone')}
                      {' · '}v{rx.revisionNumber}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/patients/${rx.patientId}`)}
                      className="font-medium text-slate-900 hover:text-brand-700 hover:underline dark:text-slate-100"
                    >
                      {rx.patientName}
                    </button>
                    <p className="text-[11px] text-slate-500">{rx.patientCode}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {formatDate(rx.prescriptionDate, locale)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {rx.items.length} · <span className="uppercase">{rx.language}</span>
                  </td>
                  <td className="px-4 py-3">
                    {rx.isArchived ? (
                      <Badge variant="rose">{t('prescriptions.status.archived')}</Badge>
                    ) : rx.status === 'finalized' ? (
                      <Badge variant="teal">{t('prescriptions.status.finalized')}</Badge>
                    ) : (
                      <Badge variant="amber">{t('prescriptions.status.draft')}</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => navigate(`/prescriptions/${rx.id}/preview`)}
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        title={t('prescriptions.actions.preview')}
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {!rx.isArchived && (
                        <button
                          type="button"
                          onClick={() => navigate(`/prescriptions/${rx.id}/edit`)}
                          className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-slate-800"
                          title={t('common.edit')}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDuplicate(rx)}
                        disabled={busyId === rx.id}
                        className="rounded-lg p-1.5 text-teal-600 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-slate-800"
                        title={t('prescriptions.actions.duplicate')}
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setArchiveTarget(rx)}
                        disabled={busyId === rx.id}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-slate-800"
                        title={rx.isArchived ? t('common.restore') : t('common.archive')}
                      >
                        {rx.isArchived ? (
                          <RotateCcw className="h-4 w-4" />
                        ) : (
                          <Archive className="h-4 w-4" />
                        )}
                      </button>
                      {rx.isArchived && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rx)}
                          disabled={busyId === rx.id}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
                          title={t('prescriptions.actions.deletePermanent')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(archiveTarget)}
        title={
          archiveTarget?.isArchived
            ? t('prescriptions.confirm.restoreTitle')
            : t('prescriptions.confirm.archiveTitle')
        }
        description={
          archiveTarget?.isArchived
            ? t('prescriptions.confirm.restoreBody')
            : t('prescriptions.confirm.archiveBody')
        }
        confirmLabel={archiveTarget?.isArchived ? t('common.restore') : t('common.archive')}
        cancelLabel={t('common.cancel')}
        variant={archiveTarget?.isArchived ? 'primary' : 'danger'}
        busy={Boolean(archiveTarget && busyId === archiveTarget.id)}
        onConfirm={() => void handleArchiveConfirm()}
        onClose={() => setArchiveTarget(null)}
      />

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title={t('prescriptions.confirm.deletePermanentTitle')}
        description={t('prescriptions.confirm.deletePermanentBody', {
          rxNo: deleteTarget?.prescriptionCode ?? '',
        })}
        confirmLabel={t('prescriptions.actions.deletePermanent')}
        cancelLabel={t('common.cancel')}
        variant="danger"
        busy={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={() => void handleDeletePermanentConfirm()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
