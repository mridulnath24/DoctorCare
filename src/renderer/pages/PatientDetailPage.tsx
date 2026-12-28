import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  AlertCircle,
  Pencil,
  Archive,
  RotateCcw,
  Stethoscope,
  FileText,
  Phone,
  MapPin,
} from 'lucide-react';
import type { ConsultationRecord, PatientRecord, PrescriptionRecord } from '@shared/types';
import type { CreatePatientInput } from '@shared/validation/patient';
import type { CreateConsultationInput } from '@shared/validation/consultation';
import { doctorCareApi } from '../services/api';
import { useAppStore } from '../store/appStore';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog';
import { PatientForm } from '../components/patients/PatientForm';
import { VisitHistory } from '../components/patients/VisitHistory';
import { QuickVisitModal } from '../components/patients/QuickVisitModal';
import { displayPatientAge, formatDate } from '../utils/format';

export function PatientDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'bn' ? 'bn' : 'en';
  const { addToast } = useAppStore();

  const patientId = Number(id);

  const [patient, setPatient] = useState<PatientRecord | null>(null);
  const [visits, setVisits] = useState<ConsultationRecord[]>([]);
  const [patientPrescriptions, setPatientPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [visitOpen, setVisitOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const loadData = useCallback(async () => {
    if (!Number.isFinite(patientId) || patientId <= 0) {
      setError('Invalid patient ID.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [patientData, visitData, rxData] = await Promise.all([
        doctorCareApi.getPatient(patientId),
        doctorCareApi.listConsultationsByPatient(patientId),
        doctorCareApi.listPrescriptionsByPatient(patientId),
      ]);
      setPatient(patientData);
      setVisits(visitData);
      setPatientPrescriptions(rxData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load patient profile.');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleUpdate = async (data: CreatePatientInput) => {
    if (!patient) return;
    setSaving(true);
    try {
      await doctorCareApi.updatePatient({ id: patient.id, ...data });
      addToast('success', t('patients.updateSuccess'));
      setEditOpen(false);
      await loadData();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Could not update patient.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddVisit = async (input: CreateConsultationInput) => {
    try {
      await doctorCareApi.createConsultation(input);
      addToast('success', t('visit.savedSuccess'));
      await loadData();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Could not save visit.');
      throw err;
    }
  };

  const handleArchiveToggle = async () => {
    if (!patient) return;
    setArchiving(true);
    try {
      if (patient.isArchived) {
        await doctorCareApi.restorePatient(patient.id);
        addToast('success', t('patients.restoreSuccess'));
      } else {
        await doctorCareApi.archivePatient(patient.id);
        addToast('success', t('patients.archiveSuccess'));
      }
      setArchiveConfirmOpen(false);
      await loadData();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setArchiving(false);
    }
  };

  if (loading) return <LoadingState label={t('common.loading')} />;
  if (error || !patient) {
    return (
      <ErrorState
        message={error ?? 'Patient not found.'}
        onRetry={() => void loadData()}
        retryLabel={t('common.retry')}
      />
    );
  }

  const age = displayPatientAge(patient.ageYears, patient.dateOfBirth);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/patients')}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label={t('common.back')}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                {patient.fullName}
              </h1>
              <Badge variant="brand">{patient.patientCode}</Badge>
              {patient.isArchived && <Badge variant="slate">{t('common.archived')}</Badge>}
            </div>
            {patient.banglaName && (
              <p className="text-sm text-slate-500 dark:text-slate-400">{patient.banglaName}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(`/consultations/new?patientId=${patient.id}`)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Stethoscope className="h-4 w-4" />
            {t('consultation.actions.startFull')}
          </button>
          <button
            type="button"
            onClick={() => setVisitOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3.5 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-900/30 dark:text-brand-300 dark:hover:bg-brand-900/60"
          >
            {t('patients.addVisitNote')}
          </button>
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Pencil className="h-4 w-4" />
            {t('common.edit')}
          </button>
          <button
            type="button"
            onClick={() => setArchiveConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-amber-50 hover:text-amber-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-amber-950/50"
          >
            {patient.isArchived ? (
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

      {(patient.knownAllergies || patient.chronicConditions) && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/60 dark:bg-rose-950/30">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-rose-900 dark:text-rose-200">
                {t('patients.medicalAlerts')}
              </p>
              {patient.knownAllergies && (
                <p className="text-rose-800 dark:text-rose-300">
                  <span className="font-medium">{t('patients.knownAllergies')}:</span>{' '}
                  {patient.knownAllergies}
                </p>
              )}
              {patient.chronicConditions && (
                <p className="text-rose-800 dark:text-rose-300">
                  <span className="font-medium">{t('patients.chronicConditions')}:</span>{' '}
                  {patient.chronicConditions}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('patients.personalInfo')}
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">{t('patients.ageYears')}</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {age !== null ? `${age} ${t('common.years')}` : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">{t('patients.gender')}</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {t(`common.${patient.gender}`)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">{t('patients.bloodGroup')}</dt>
                <dd>
                  {patient.bloodGroup ? (
                    <Badge variant="teal">{patient.bloodGroup}</Badge>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-2">
                <dt className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                  <Phone className="h-3.5 w-3.5" />
                  {t('patients.phone')}
                </dt>
                <dd className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                  {patient.phone}
                </dd>
              </div>
              {patient.altPhone && (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">{t('patients.altPhone')}</dt>
                  <dd className="font-mono text-xs text-slate-700 dark:text-slate-300">
                    {patient.altPhone}
                  </dd>
                </div>
              )}
              {patient.address && (
                <div className="flex items-start justify-between gap-2">
                  <dt className="inline-flex shrink-0 items-center gap-1 text-slate-500 dark:text-slate-400">
                    <MapPin className="h-3.5 w-3.5" />
                    {t('patients.address')}
                  </dt>
                  <dd className="text-right text-slate-700 dark:text-slate-300">
                    {patient.address}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">{t('patients.registeredAt')}</dt>
                <dd className="text-xs text-slate-600 dark:text-slate-400">
                  {formatDate(patient.registeredAt, locale)}
                </dd>
              </div>
            </dl>

            {patient.notes && (
              <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t('patients.notes')}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {patient.notes}
                </p>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <FileText className="h-4 w-4 text-teal-600" />
                {t('patients.prescriptionsTab')} ({patientPrescriptions.length})
              </div>
              <button
                type="button"
                onClick={() => navigate(`/prescriptions/new?patientId=${patient.id}`)}
                className="text-xs font-medium text-brand-600 hover:underline"
              >
                + {t('prescriptions.actions.new')}
              </button>
            </div>
            {patientPrescriptions.length === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {t('prescriptions.empty.title')}
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {patientPrescriptions.map((rx) => (
                  <li
                    key={rx.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700"
                  >
                    <div>
                      <p className="font-mono font-semibold text-brand-700 dark:text-brand-300">
                        {rx.prescriptionCode}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatDate(rx.prescriptionDate, locale)} · {rx.items.length} med
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/prescriptions/${rx.id}/preview`)}
                      className="font-medium text-brand-600 hover:underline"
                    >
                      {t('prescriptions.actions.preview')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t('patients.visitHistory')} ({visits.length})
            </h2>
          </div>
          <VisitHistory visits={visits} />
        </div>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={t('patients.editPatient')}
        maxWidth="2xl"
      >
        <PatientForm
          initialPatient={patient}
          onSubmit={handleUpdate}
          onCancel={() => setEditOpen(false)}
          submitting={saving}
        />
      </Modal>

      <QuickVisitModal
        open={visitOpen}
        onClose={() => setVisitOpen(false)}
        patientId={patient.id}
        patientName={`${patient.fullName} (${patient.patientCode})`}
        onSave={handleAddVisit}
      />

      <ConfirmationDialog
        open={archiveConfirmOpen}
        onClose={() => setArchiveConfirmOpen(false)}
        onConfirm={() => void handleArchiveToggle()}
        title={patient.isArchived ? t('common.restore') : t('patients.archiveTitle')}
        description={
          patient.isArchived
            ? `${patient.fullName} (${patient.patientCode})`
            : t('patients.archiveDescription', { name: patient.fullName })
        }
        confirmLabel={patient.isArchived ? t('common.restore') : t('common.archive')}
        cancelLabel={t('common.cancel')}
        variant={patient.isArchived ? 'primary' : 'danger'}
        busy={archiving}
      />
    </div>
  );
}
