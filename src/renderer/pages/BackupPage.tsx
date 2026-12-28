import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DatabaseBackup,
  ShieldCheck,
  FolderOpen,
  FolderCog,
  RotateCcw,
  Download,
  Trash2,
  HardDrive,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Upload,
} from 'lucide-react';
import type { BackupOverview, BackupRecord } from '@shared/types';
import { doctorCareApi } from '../services/api';
import { useAppStore } from '../store/appStore';
import { formatDateTime } from '../utils/format';
import { Badge } from '../components/ui/Badge';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function BackupPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'bn' ? 'bn' : 'en';
  const { addToast } = useAppStore();

  const [overview, setOverview] = useState<BackupOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [creating, setCreating] = useState(false);
  const [verifyingId, setVerifyingId] = useState<number | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<BackupRecord | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BackupRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await doctorCareApi.getBackupOverview();
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load backup history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleCreateBackup = async () => {
    setCreating(true);
    try {
      const rec = await doctorCareApi.createBackup({ notes: notes.trim() || null });
      setNotes('');
      addToast(
        rec.status === 'verified' ? 'success' : 'error',
        rec.status === 'verified'
          ? t('backup.messages.created', { name: rec.fileName })
          : t('backup.messages.verifyFailed')
      );
      await loadOverview();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('backup.messages.createFailed'));
    } finally {
      setCreating(false);
    }
  };

  const handleVerify = async (record: BackupRecord) => {
    setVerifyingId(record.id);
    try {
      const res = await doctorCareApi.verifyBackup(record.id);
      if (res.valid) {
        addToast('success', t('backup.messages.verifyOk', { name: record.fileName }));
      } else {
        addToast('error', res.error || t('backup.messages.verifyFailed'));
      }
      await loadOverview();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('backup.messages.verifyFailed'));
    } finally {
      setVerifyingId(null);
    }
  };

  const handleExportCopy = async (record: BackupRecord) => {
    try {
      const res = await doctorCareApi.exportBackupCopy(record.id);
      if (res.saved) {
        addToast('success', t('backup.messages.exported'));
      }
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to export backup.');
    }
  };

  const handleChooseFolder = async () => {
    try {
      const res = await doctorCareApi.chooseBackupFolder();
      if (!res.canceled && res.folder) {
        addToast('success', t('backup.messages.folderUpdated'));
        await loadOverview();
      }
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Could not change backup folder.');
    }
  };

  const handleOpenFolder = async () => {
    try {
      await doctorCareApi.openBackupFolder();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Could not open backup folder.');
    }
  };

  const handleRestoreConfirm = async () => {
    if (!restoreTarget) return;
    setRestoring(true);
    try {
      await doctorCareApi.restoreBackup(restoreTarget.id);
      addToast('success', t('backup.messages.restoreRestarting'));
      setRestoreTarget(null);
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Restore failed.');
      setRestoring(false);
    }
  };

  const handleRestoreFromFile = async () => {
    setRestoring(true);
    try {
      const res = await doctorCareApi.restoreBackupFromFile();
      if (!res.canceled && res.restored) {
        addToast('success', t('backup.messages.restoreRestarting'));
      } else {
        setRestoring(false);
      }
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Restore failed.');
      setRestoring(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await doctorCareApi.deleteBackup(deleteTarget.id);
      addToast('success', t('backup.messages.deleted'));
      setDeleteTarget(null);
      await loadOverview();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Could not delete backup.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading && !overview) {
    return <LoadingState label={t('common.loading')} />;
  }

  if (error || !overview) {
    return (
      <ErrorState
        message={error || 'Unable to load backup overview.'}
        onRetry={() => void loadOverview()}
        retryLabel={t('common.retry')}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('backup.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('backup.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleChooseFolder()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FolderCog className="h-4 w-4" />
            {t('backup.actions.changeFolder')}
          </button>
          <button
            type="button"
            onClick={() => void handleOpenFolder()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FolderOpen className="h-4 w-4" />
            {t('backup.actions.openFolder')}
          </button>
          <button
            type="button"
            disabled={restoring}
            onClick={() => void handleRestoreFromFile()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
          >
            <Upload className="h-4 w-4" />
            {t('backup.actions.restoreFromFile')}
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <DatabaseBackup className="h-4 w-4 text-brand-600" />
            {t('backup.stats.totalBackups')}
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {overview.totalBackups}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Clock className="h-4 w-4 text-teal-600" />
            {t('backup.stats.lastBackup')}
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {overview.lastBackupAt
              ? formatDateTime(overview.lastBackupAt, locale)
              : t('backup.stats.never')}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <HardDrive className="h-4 w-4 text-indigo-600" />
            {t('backup.stats.databaseSize')}
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {formatBytes(overview.dbSizeBytes)}
          </p>
        </div>
      </div>

      {/* Create Backup Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('backup.create.title')}
            </h2>
            <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
              {t('backup.create.folder')}:{' '}
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {overview.defaultBackupDir}
              </span>
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('backup.create.notesPlaceholder')}
            className="min-w-[240px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <button
            type="button"
            disabled={creating}
            onClick={() => void handleCreateBackup()}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
          >
            <DatabaseBackup className="h-4 w-4" />
            {creating ? t('common.loading') : t('backup.actions.createNow')}
          </button>
        </div>
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
          <span>{t('backup.safetyNotice')}</span>
        </div>
      </div>

      {/* History Table */}
      {overview.records.length === 0 ? (
        <EmptyState
          icon={DatabaseBackup}
          title={t('backup.empty.title')}
          description={t('backup.empty.description')}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-4 py-3">{t('backup.table.file')}</th>
                  <th className="px-4 py-3">{t('backup.table.date')}</th>
                  <th className="px-4 py-3">{t('backup.table.type')}</th>
                  <th className="px-4 py-3">{t('backup.table.size')}</th>
                  <th className="px-4 py-3">{t('backup.table.status')}</th>
                  <th className="px-4 py-3 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                        {rec.fileName}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                        SHA-256: {rec.checksumSha256.slice(0, 16)}…
                      </p>
                      {rec.notes && (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {rec.notes}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {formatDateTime(rec.createdAt, locale)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={rec.backupType === 'pre_restore' ? 'amber' : 'slate'}>
                        {rec.backupType === 'pre_restore'
                          ? t('backup.types.preRestore')
                          : rec.backupType === 'scheduled'
                            ? t('backup.types.scheduled')
                            : t('backup.types.manual')}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {formatBytes(rec.sizeBytes)}
                    </td>
                    <td className="px-4 py-3">
                      {!rec.fileExists ? (
                        <Badge variant="rose">
                          <AlertTriangle className="mr-1 inline h-3 w-3" />
                          {t('backup.status.missing')}
                        </Badge>
                      ) : rec.status === 'verified' ? (
                        <Badge variant="teal">
                          <CheckCircle2 className="mr-1 inline h-3 w-3" />
                          {t('backup.status.verified')}
                        </Badge>
                      ) : rec.status === 'failed' ? (
                        <Badge variant="rose">{t('backup.status.failed')}</Badge>
                      ) : (
                        <Badge variant="slate">{t('backup.status.completed')}</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          disabled={!rec.fileExists || verifyingId === rec.id}
                          onClick={() => void handleVerify(rec)}
                          title={t('backup.actions.verify')}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-teal-50 hover:text-teal-700 disabled:opacity-40 dark:hover:bg-teal-900/30 dark:hover:text-teal-300"
                        >
                          <ShieldCheck className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={!rec.fileExists}
                          onClick={() => void handleExportCopy(rec)}
                          title={t('backup.actions.exportCopy')}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-40 dark:hover:bg-brand-900/30 dark:hover:text-brand-300"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={!rec.fileExists || restoring}
                          onClick={() => setRestoreTarget(rec)}
                          title={t('backup.actions.restore')}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700 disabled:opacity-40 dark:hover:bg-amber-900/30 dark:hover:text-amber-300"
                        >
                          <RotateCcw className="h-4 w-4" />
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

      <ConfirmationDialog
        open={Boolean(restoreTarget)}
        onClose={() => setRestoreTarget(null)}
        onConfirm={() => void handleRestoreConfirm()}
        title={t('backup.restoreDialog.title')}
        description={
          restoreTarget
            ? t('backup.restoreDialog.description', { name: restoreTarget.fileName })
            : ''
        }
        confirmLabel={t('backup.actions.restore')}
        cancelLabel={t('common.cancel')}
        variant="danger"
        busy={restoring}
      />

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteConfirm()}
        title={t('backup.deleteDialog.title')}
        description={
          deleteTarget
            ? t('backup.deleteDialog.description', { name: deleteTarget.fileName })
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
