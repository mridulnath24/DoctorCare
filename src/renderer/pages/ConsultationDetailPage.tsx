import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Pencil, Archive, RotateCcw, History, FilePlus2, Eye } from 'lucide-react';
import type { ConsultationRecord, ConsultationRevisionRecord, PrescriptionRecord } from '@shared/types';
import { doctorCareApi } from '../services/api';
import { useAppStore } from '../store/appStore';
import { Badge } from '../components/ui/Badge';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog';
import { formatDate, formatDateTime } from '../utils/format';

export function ConsultationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'bn' ? 'bn' : 'en';
  const { addToast } = useAppStore();

  const consultationId = Number(id);
  const [record, setRecord] = useState<ConsultationRecord | null>(null);
  const [revisions, setRevisions] = useState<ConsultationRevisionRecord[]>([]);
  const [linkedPrescriptions, setLinkedPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    if (!Number.isFinite(consultationId) || consultationId <= 0) {
      setError('Invalid consultation ID.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [rec, revs, rxs] = await Promise.all([
        doctorCareApi.getConsultation(consultationId),
        doctorCareApi.getConsultationRevisions(consultationId),
        doctorCareApi.listPrescriptionsByConsultation(consultationId),
      ]);
      setRecord(rec);
      setRevisions(revs);
      setLinkedPrescriptions(rxs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load consultation.');
    } finally {
      setLoading(false);
    }
  }, [consultationId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleArchiveToggle = async () => {
    if (!record) return;
    setBusy(true);
    try {
      if (record.isArchived) {
        await doctorCareApi.restoreConsultation(record.id);
        addToast('success', t('consultation.messages.restored'));
      } else {
        await doctorCareApi.archiveConsultation(record.id);
        addToast('success', t('consultation.messages.archived'));
      }
      setArchiveOpen(false);
      await loadData();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label={t('common.loading')} />;
  if (error || !record) {
    return (
      <ErrorState
        message={error ?? 'Consultation not found.'}
        onRetry={() => void loadData()}
        retryLabel={t('common.retry')}
      />
    );
  }

  const Field = ({ label, value }: { label: string; value?: string | number | null }) =>
    value !== null && value !== undefined && value !== '' ? (
      <div>
        <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</dt>
        <dd className="mt-0.5 whitespace-pre-wrap text-sm text-slate-900 dark:text-slate-100">
          {value}
        </dd>
      </div>
    ) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/consultations')}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label={t('common.back')}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                {record.visitCode}
              </h1>
              <Badge variant={record.status === 'finalized' ? 'teal' : 'amber'}>
                {t(`consultation.status.${record.status}`)}
              </Badge>
              <Badge variant="brand">{t(`consultation.types.${record.consultationType}`)}</Badge>
              <Badge variant="slate">v{record.revisionNumber}</Badge>
              {record.isArchived && <Badge variant="rose">{t('common.archived')}</Badge>}
            </div>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => navigate(`/patients/${record.patientId}`)}
                className="font-medium text-brand-700 hover:underline dark:text-brand-300"
              >
                {record.patientName} ({record.patientCode})
              </button>{' '}
              · {formatDateTime(record.visitDate, locale)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              navigate(`/prescriptions/new?patientId=${record.patientId}&consultationId=${record.id}`)
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-700"
          >
            <FilePlus2 className="h-4 w-4" />
            {t('prescriptions.actions.new')}
          </button>
          <button
            type="button"
            onClick={() => navigate(`/consultations/${record.id}/edit`)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Pencil className="h-4 w-4" />
            {t('common.edit')}
          </button>
          <button
            type="button"
            onClick={() => setArchiveOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-amber-50 hover:text-amber-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-amber-950/50"
          >
            {record.isArchived ? (
              <>
                <RotateCcw className="h-4 w-4" />
                {t('common.restore')}
              </>
            ) : (
              <>
                <Archive className="h-4 w-4" />
                {t('common.archive')}
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('consultation.sections.vitals')}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
                BP: <strong>{record.bloodPressure ?? '—'}</strong>
              </span>
              <span className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
                Pulse: <strong>{record.pulse ?? '—'}</strong> bpm
              </span>
              <span className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
                Temp: <strong>{record.temperatureF ?? '—'}</strong> °F
              </span>
              <span className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
                RR: <strong>{record.respiratoryRate ?? '—'}</strong> /min
              </span>
              <span className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
                SpO2: <strong>{record.oxygenSaturation ?? '—'}</strong>%
              </span>
              <span className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
                Weight: <strong>{record.weightKg ?? '—'}</strong> kg
              </span>
              <span className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
                Height: <strong>{record.heightCm ?? '—'}</strong> cm
              </span>
              <span className="rounded-lg bg-teal-50 px-3 py-1.5 text-teal-800 dark:bg-teal-900/30 dark:text-teal-200">
                BMI: <strong>{record.bmi ?? '—'}</strong>
              </span>
            </div>
          </section>

          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('consultation.sections.complaints')} & {t('consultation.sections.history')}
            </h2>
            <dl className="grid grid-cols-1 gap-4">
              <Field label={t('consultation.sections.complaints')} value={record.chiefComplaints} />
              <Field
                label={t('consultation.fields.presentIllnessHistory')}
                value={record.presentIllnessHistory}
              />
              <Field
                label={t('consultation.fields.relevantMedicalHistory')}
                value={record.relevantMedicalHistory}
              />
              <Field
                label={t('consultation.fields.previousDiseases')}
                value={record.previousDiseases}
              />
              <Field
                label={t('consultation.fields.currentMedications')}
                value={record.currentMedications}
              />
              <Field
                label={t('consultation.fields.knownAllergies')}
                value={record.knownAllergiesSnapshot}
              />
              <Field label={t('consultation.fields.familyHistory')} value={record.familyHistory} />
              <Field
                label={t('consultation.fields.personalHistory')}
                value={record.personalHistory}
              />
            </dl>
          </section>

          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('consultation.sections.exam')}, {t('consultation.sections.assessment')} &{' '}
              {t('consultation.sections.plan')}
            </h2>
            <dl className="grid grid-cols-1 gap-4">
              <Field
                label={t('consultation.fields.generalExamination')}
                value={record.generalExamination}
              />
              <Field
                label={t('consultation.fields.systemicExamination')}
                value={record.systemicExamination}
              />
              <Field
                label={t('consultation.fields.clinicalExamination')}
                value={record.clinicalExamination}
              />
              <Field label={t('consultation.fields.diagnosis')} value={record.diagnosis} />
              <Field
                label={t('consultation.fields.additionalDiagnosis')}
                value={record.additionalDiagnosis}
              />
              <Field
                label={t('consultation.fields.investigationAdvice')}
                value={record.investigationAdvice}
              />
              <Field label={t('consultation.fields.treatmentPlan')} value={record.treatmentPlan} />
              <Field
                label={t('consultation.fields.nonMedicationAdvice')}
                value={record.nonMedicationAdvice}
              />
              <Field label={t('consultation.fields.doctorNotes')} value={record.doctorNotes} />
              <Field
                label={t('consultation.fields.followUpDate')}
                value={record.followUpDate ? formatDate(record.followUpDate, locale) : null}
              />
              <Field
                label={t('consultation.fields.followUpInstructions')}
                value={record.followUpInstructions}
              />
            </dl>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <History className="h-4 w-4 text-slate-500" />
              {t('consultation.revisions.title')}
            </div>
            <p className="mt-2 text-xs font-medium text-teal-700 dark:text-teal-400">
              {t('consultation.revisions.current', { version: record.revisionNumber })} ·{' '}
              {formatDateTime(record.updatedAt, locale)}
            </p>
            {revisions.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                {t('consultation.revisions.empty')}
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {revisions.map((rev) => {
                  let prevDiagnosis = '';
                  try {
                    const snap = JSON.parse(rev.snapshotJson) as { diagnosis?: string | null };
                    prevDiagnosis = snap.diagnosis ?? '';
                  } catch {
                    // ignore malformed snapshot
                  }
                  return (
                    <li
                      key={rev.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/60"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {t('consultation.revisions.previous', { version: rev.revisionNumber })}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {formatDateTime(rev.createdAt, locale)}
                        </span>
                      </div>
                      {rev.editReason && (
                        <p className="mt-1 text-slate-600 dark:text-slate-300">{rev.editReason}</p>
                      )}
                      {prevDiagnosis && (
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          Diagnosis: {prevDiagnosis}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t('prescriptions.title')}
              </h2>
              <Badge variant="brand">{linkedPrescriptions.length}</Badge>
            </div>
            {linkedPrescriptions.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">{t('prescriptions.empty.title')}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {linkedPrescriptions.map((rx) => (
                  <li
                    key={rx.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700"
                  >
                    <div>
                      <p className="font-mono font-semibold text-brand-700 dark:text-brand-300">
                        {rx.prescriptionCode}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {rx.items.length} medicines · v{rx.revisionNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/prescriptions/${rx.id}/preview`)}
                      className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {t('prescriptions.actions.preview')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      <ConfirmationDialog
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        onConfirm={() => void handleArchiveToggle()}
        title={record.isArchived ? t('common.restore') : t('consultation.archive.title')}
        description={
          record.isArchived
            ? record.visitCode
            : t('consultation.archive.description', { visitCode: record.visitCode })
        }
        confirmLabel={record.isArchived ? t('common.restore') : t('common.archive')}
        cancelLabel={t('common.cancel')}
        variant={record.isArchived ? 'primary' : 'danger'}
        busy={busy}
      />
    </div>
  );
}
