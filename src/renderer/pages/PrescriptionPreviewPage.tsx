import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Download, Pencil, Printer } from 'lucide-react';
import type { PrescriptionRecord } from '@shared/types';
import { doctorCareApi } from '../services/api';
import { useAppStore } from '../store/appStore';
import { PrescriptionDocument } from '../components/prescriptions/PrescriptionDocument';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { Badge } from '../components/ui/Badge';

export function PrescriptionPreviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { addToast } = useAppStore();

  const rxId = Number(id);
  const [rx, setRx] = useState<PrescriptionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    if (!Number.isFinite(rxId) || rxId <= 0) {
      setError('Invalid prescription ID.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const record = await doctorCareApi.getPrescription(rxId);
      setRx(record);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load prescription.');
    } finally {
      setLoading(false);
    }
  }, [rxId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleExportPdf = async () => {
    if (!rx) return;
    setBusy(true);
    try {
      const res = await doctorCareApi.exportPrescriptionPdf(rx.id);
      if (res.saved) {
        addToast('success', t('prescriptions.messages.pdfSaved'));
      }
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to export PDF.');
    } finally {
      setBusy(false);
    }
  };

  const handlePrint = async () => {
    if (!rx) return;
    setBusy(true);
    try {
      await doctorCareApi.printPrescription(rx.id);
    } catch {
      // Fallback to renderer window.print() if native dialog unavailable
      window.print();
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label={t('common.loading')} />;
  if (error || !rx) {
    return (
      <ErrorState
        message={error ?? 'Prescription not found.'}
        onRetry={() => void loadData()}
        retryLabel={t('common.retry')}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/prescriptions')}
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            title={t('common.back')}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {rx.prescriptionCode}
              </h1>
              <Badge variant={rx.status === 'finalized' ? 'teal' : 'amber'}>
                {t(`prescriptions.status.${rx.status}`)}
              </Badge>
              <Badge variant="slate">v{rx.revisionNumber}</Badge>
            </div>
            <p className="text-xs text-slate-500">
              {t('prescriptions.preview.hint')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(`/prescriptions/${rx.id}/edit`)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Pencil className="h-3.5 w-3.5" />
            {t('prescriptions.actions.returnToEditor')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-100 disabled:opacity-50 dark:hover:bg-brand-900/60"
          >
            <Download className="h-3.5 w-3.5" />
            {t('prescriptions.actions.savePdf')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePrint()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" />
            {t('prescriptions.actions.print')}
          </button>
        </div>
      </div>

      <PrescriptionDocument prescription={rx} />
    </div>
  );
}
