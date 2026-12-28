import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, Pencil, Archive, RotateCcw, Plus, Stethoscope } from 'lucide-react';
import type { ConsultationRecord } from '@shared/types';
import { doctorCareApi } from '../services/api';
import { useAppStore } from '../store/appStore';
import { SearchBar } from '../components/ui/SearchBar';
import { Badge } from '../components/ui/Badge';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog';
import { formatDateTime } from '../utils/format';

export function ConsultationHistoryPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'bn' ? 'bn' : 'en';
  const navigate = useNavigate();
  const { addToast } = useAppStore();

  const [items, setItems] = useState<ConsultationRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [status, setStatus] = useState<'all' | 'draft' | 'finalized'>('all');
  const [includeArchived, setIncludeArchived] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<ConsultationRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await doctorCareApi.listConsultations({
        search,
        dateFrom: dateFrom || null,
        dateTo: dateTo || null,
        status,
        includeArchived,
        limit: 100,
        offset: 0,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load consultations.');
    } finally {
      setLoading(false);
    }
  }, [search, dateFrom, dateTo, status, includeArchived]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadList();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadList]);

  const handleArchiveConfirm = async () => {
    if (!archiveTarget) return;
    setBusy(true);
    try {
      if (archiveTarget.isArchived) {
        await doctorCareApi.restoreConsultation(archiveTarget.id);
        addToast('success', t('consultation.messages.restored'));
      } else {
        await doctorCareApi.archiveConsultation(archiveTarget.id);
        addToast('success', t('consultation.messages.archived'));
      }
      setArchiveTarget(null);
      await loadList();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('consultation.historyTitle')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t('consultation.historySubtitle')} · {total}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/consultations/new')}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          {t('consultation.newTitle')}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder={t('consultation.filters.searchPlaceholder')}
          className="min-w-[220px] flex-1"
        />
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label={t('consultation.filters.dateFrom')}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          aria-label={t('consultation.filters.dateTo')}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="all">{t('consultation.filters.allStatuses')}</option>
          <option value="finalized">{t('consultation.status.finalized')}</option>
          <option value="draft">{t('consultation.status.draft')}</option>
        </select>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand-600"
          />
          {t('patients.showArchived')}
        </label>
      </div>

      {loading ? (
        <LoadingState label={t('common.loading')} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => void loadList()}
          retryLabel={t('common.retry')}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Stethoscope}
          title={t('patients.noVisitsTitle')}
          description={t('patients.noVisitsDesc')}
          action={
            <button
              type="button"
              onClick={() => navigate('/consultations/new')}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" />
              {t('consultation.newTitle')}
            </button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-4 py-3">{t('consultation.fields.visitId')}</th>
                  <th className="px-4 py-3">{t('patients.fullName')}</th>
                  <th className="px-4 py-3">{t('common.date')}</th>
                  <th className="px-4 py-3">{t('consultation.fields.diagnosis')}</th>
                  <th className="px-4 py-3">{t('common.status')}</th>
                  <th className="px-4 py-3 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-brand-700 dark:text-brand-300">
                      <button
                        type="button"
                        onClick={() => navigate(`/consultations/${item.id}`)}
                        className="hover:underline"
                      >
                        {item.visitCode}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {item.patientName}
                      </p>
                      <p className="font-mono text-xs text-slate-500">{item.patientCode}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {formatDateTime(item.visitDate, locale)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                      {item.diagnosis || item.chiefComplaints || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={item.status === 'finalized' ? 'teal' : 'amber'}>
                          {t(`consultation.status.${item.status}`)}
                        </Badge>
                        {item.isArchived && <Badge variant="rose">{t('common.archived')}</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/consultations/${item.id}`)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-950/60 dark:hover:text-brand-300"
                          title={t('common.view')}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/consultations/${item.id}/edit`)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                          title={t('common.edit')}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setArchiveTarget(item)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-amber-950/50 dark:hover:text-amber-300"
                          title={item.isArchived ? t('common.restore') : t('common.archive')}
                        >
                          {item.isArchived ? (
                            <RotateCcw className="h-4 w-4" />
                          ) : (
                            <Archive className="h-4 w-4" />
                          )}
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

      <ConfirmationDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => void handleArchiveConfirm()}
        title={
          archiveTarget?.isArchived ? t('common.restore') : t('consultation.archive.title')
        }
        description={
          archiveTarget
            ? archiveTarget.isArchived
              ? archiveTarget.visitCode
              : t('consultation.archive.description', { visitCode: archiveTarget.visitCode })
            : ''
        }
        confirmLabel={archiveTarget?.isArchived ? t('common.restore') : t('common.archive')}
        cancelLabel={t('common.cancel')}
        variant={archiveTarget?.isArchived ? 'primary' : 'danger'}
        busy={busy}
      />
    </div>
  );
}
