import { useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Upload, AlertTriangle } from 'lucide-react';
import type { MedicineCsvPreviewResult } from '@shared/types';
import { doctorCareApi } from '../../services/api';
import { Modal } from '../ui/Modal';
import { Badge } from '../ui/Badge';

interface MedicineCsvImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function MedicineCsvImportModal({
  open,
  onClose,
  onImported,
  onNotify,
}: MedicineCsvImportModalProps) {
  const { t } = useTranslation();
  const [csvText, setCsvText] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [updateDuplicates, setUpdateDuplicates] = useState(false);
  const [preview, setPreview] = useState<MedicineCsvPreviewResult | null>(null);
  const [busy, setBusy] = useState(false);

  const resetAndClose = () => {
    setCsvText('');
    setSourceName('');
    setPreview(null);
    setSkipDuplicates(true);
    setUpdateDuplicates(false);
    onClose();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setCsvText(text);
      if (!sourceName.trim()) {
        setSourceName(file.name.replace(/\.csv$/i, ''));
      }
      setBusy(true);
      const res = await doctorCareApi.previewMedicineCsv(text);
      setPreview(res);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to preview CSV.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleImport = async () => {
    if (!csvText || !preview || preview.missingBrandColumn) return;
    setBusy(true);
    try {
      const res = await doctorCareApi.importMedicineCsv({
        csvText,
        sourceName: sourceName.trim() || 'CSV Import',
        skipDuplicates,
        updateDuplicates,
      });
      onNotify(
        res.errorCount > 0 ? 'info' : 'success',
        t('medicines.csv.importDone', {
          imported: res.importedCount,
          skipped: res.skippedDuplicates,
          errors: res.errorCount,
        })
      );
      await onImported();
      resetAndClose();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'CSV import failed.');
    } finally {
      setBusy(false);
    }
  };

  const importableCount = preview
    ? preview.validCount + (updateDuplicates || !skipDuplicates ? preview.duplicateCount : 0)
    : 0;

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title={t('medicines.csv.importTitle')}
      maxWidth="2xl"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('medicines.csv.sourceNameLabel')}
            </label>
            <input
              type="text"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder={t('medicines.csv.sourceNamePlaceholder')}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex flex-col justify-end">
            <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-brand-300 bg-brand-50 px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100 dark:border-brand-700 dark:bg-brand-900/30 dark:text-brand-300 dark:hover:bg-brand-900/60">
              <Upload className="h-4 w-4" />
              {t('medicines.csv.chooseFile')}
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => void handleFileChange(e)}
              />
            </label>
          </div>
        </div>

        <div className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={updateDuplicates}
              onChange={(e) => setUpdateDuplicates(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600"
            />
            Update blank fields on existing medicines (Merge — recommended for Form/Category updates)
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={skipDuplicates}
              disabled={updateDuplicates}
              onChange={(e) => setSkipDuplicates(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 disabled:opacity-50"
            />
            {t('medicines.csv.skipDuplicates')}
          </label>
        </div>

        {preview?.missingBrandColumn && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {t('medicines.csv.missingBrandColumn')}
          </div>
        )}

        {preview && !preview.missingBrandColumn && (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {t('medicines.csv.previewSummary', {
                total: preview.totalRows,
                valid: preview.validCount,
                duplicates: preview.duplicateCount,
                errors: preview.errorCount,
              })}
            </p>
            <div className="max-h-72 overflow-auto rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">{t('medicines.fields.brandName')}</th>
                    <th className="px-3 py-2">{t('medicines.fields.genericName')}</th>
                    <th className="px-3 py-2">{t('medicines.fields.strength')}</th>
                    <th className="px-3 py-2">{t('common.status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {preview.rows.slice(0, 100).map((row) => (
                    <tr key={row.rowNumber}>
                      <td className="px-3 py-2 text-slate-400">{row.rowNumber}</td>
                      <td className="px-3 py-2">
                        <span className="font-medium">{row.brandName || '—'}</span>
                        {row.banglaBrandName && (
                          <span className="ml-1 text-slate-500">({row.banglaBrandName})</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                        {row.genericName || '—'}
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                        {row.strength || '—'}
                      </td>
                      <td className="px-3 py-2">
                        {row.status === 'valid' && <Badge variant="teal">Valid</Badge>}
                        {row.status === 'duplicate' && <Badge variant="amber">Duplicate</Badge>}
                        {row.status === 'error' && (
                          <Badge variant="rose">{row.errors[0] || 'Invalid'}</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={busy || importableCount === 0}
            onClick={() => void handleImport()}
            className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {t('medicines.csv.confirmImport', { count: importableCount })}
          </button>
        </div>
      </div>
    </Modal>
  );
}
