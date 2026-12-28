import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  History,
  Save,
} from 'lucide-react';
import type {
  AppLanguage,
  ConsultationRecord,
  PatientRecord,
  PrescriptionRecord,
  PrescriptionRevisionRecord,
} from '@shared/types';
import type { PrescriptionItemInput } from '@shared/validation/prescription';
import { doctorCareApi } from '../services/api';
import { useAppStore } from '../store/appStore';
import { PrescriptionMedicineEditor } from '../components/prescriptions/PrescriptionMedicineEditor';
import { Badge } from '../components/ui/Badge';
import { LoadingState } from '../components/ui/LoadingState';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog';
import { SearchBar } from '../components/ui/SearchBar';
import { formatDateTime } from '../utils/format';

export function PrescriptionEditorPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'bn' ? 'bn' : 'en';
  const { addToast } = useAppStore();

  const editingId = id ? Number(id) : null;
  const queryPatientId = searchParams.get('patientId')
    ? Number(searchParams.get('patientId'))
    : null;
  const queryConsultationId = searchParams.get('consultationId')
    ? Number(searchParams.get('consultationId'))
    : null;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmFinalizeOpen, setConfirmFinalizeOpen] = useState(false);

  const [existingRx, setExistingRx] = useState<PrescriptionRecord | null>(null);
  const [revisions, setRevisions] = useState<PrescriptionRevisionRecord[]>([]);

  const [patientSearch, setPatientSearch] = useState('');
  const [patientResults, setPatientResults] = useState<PatientRecord[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PatientRecord | null>(null);
  const [patientConsultations, setPatientConsultations] = useState<ConsultationRecord[]>([]);
  const [selectedConsultationId, setSelectedConsultationId] = useState<number | null>(
    queryConsultationId
  );

  // Editable fields
  const [prescriptionDate, setPrescriptionDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [language, setLanguage] = useState<AppLanguage>('en');
  const [diagnosis, setDiagnosis] = useState('');
  const [clinicalNotesSnapshot, setClinicalNotesSnapshot] = useState('');
  const [showClinicalNotes, setShowClinicalNotes] = useState(false);
  const [advice, setAdvice] = useState('');
  const [investigations, setInvestigations] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpInstructions, setFollowUpInstructions] = useState('');
  const [footerText, setFooterText] = useState('');
  const [editReason, setEditReason] = useState('');
  const [items, setItems] = useState<PrescriptionItemInput[]>([]);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    try {
      const settings = await doctorCareApi.getSettings();
      if (!editingId) {
        setLanguage(settings.prescriptionPreferences.defaultLanguage);
        setFooterText(
          settings.prescriptionPreferences.footerText ||
            settings.chamberProfile.prescriptionFooter ||
            ''
        );
      }

      if (editingId) {
        const [rx, revs] = await Promise.all([
          doctorCareApi.getPrescription(editingId),
          doctorCareApi.getPrescriptionRevisions(editingId),
        ]);
        setExistingRx(rx);
        setRevisions(revs);
        const pat = await doctorCareApi.getPatient(rx.patientId);
        setSelectedPatient(pat);
        const consults = await doctorCareApi.listConsultationsByPatient(rx.patientId);
        setPatientConsultations(consults);

        setSelectedConsultationId(rx.consultationId);
        setPrescriptionDate((rx.prescriptionDate || rx.createdAt).slice(0, 10));
        setLanguage(rx.language);
        setDiagnosis(rx.diagnosis ?? '');
        setClinicalNotesSnapshot(rx.clinicalNotesSnapshot ?? '');
        setShowClinicalNotes(rx.showClinicalNotes);
        setAdvice(rx.advice ?? '');
        setInvestigations(rx.investigations ?? '');
        setFollowUpDate(rx.followUpDate ?? '');
        setFollowUpInstructions(rx.followUpInstructions ?? '');
        setFooterText(rx.footerText ?? '');
        setItems(
          rx.items.map((item, idx) => ({
            medicineId: item.medicineId,
            sortOrder: idx,
            medicineName: item.medicineName,
            banglaBrandName: item.banglaBrandName,
            genericName: item.genericName,
            strength: item.strength,
            dosageForm: item.dosageForm,
            manufacturer: item.manufacturer,
            dosage: item.dosage ?? '',
            route: item.route ?? '',
            frequency: item.frequency ?? '',
            timing: item.timing ?? '',
            duration: item.duration ?? '',
            quantity: item.quantity ?? '',
            instructions: item.instructions ?? '',
            isCustomInstruction: item.isCustomInstruction,
            isCustomMedicine: item.isCustomMedicine,
          }))
        );
      } else if (queryConsultationId) {
        const consult = await doctorCareApi.getConsultation(queryConsultationId);
        const pat = await doctorCareApi.getPatient(consult.patientId);
        setSelectedPatient(pat);
        const consults = await doctorCareApi.listConsultationsByPatient(consult.patientId);
        setPatientConsultations(consults);
        setSelectedConsultationId(consult.id);
        setDiagnosis(consult.diagnosis ?? '');
        setClinicalNotesSnapshot(consult.doctorNotes ?? '');
        setInvestigations(consult.investigationAdvice ?? '');
        setAdvice(consult.nonMedicationAdvice ?? '');
        setFollowUpDate(consult.followUpDate ?? '');
        setFollowUpInstructions(consult.followUpInstructions ?? '');
      } else if (queryPatientId) {
        const pat = await doctorCareApi.getPatient(queryPatientId);
        setSelectedPatient(pat);
        const consults = await doctorCareApi.listConsultationsByPatient(pat.id);
        setPatientConsultations(consults);
      }
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to load prescription data.');
    } finally {
      setLoading(false);
    }
  }, [editingId, queryConsultationId, queryPatientId, addToast]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (selectedPatient || editingId) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await doctorCareApi.listPatients({
          search: patientSearch,
          limit: 12,
        });
        if (active) setPatientResults(res.items);
      } catch {
        if (active) setPatientResults([]);
      }
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [patientSearch, selectedPatient, editingId]);

  const handleSelectPatient = async (pat: PatientRecord) => {
    setSelectedPatient(pat);
    try {
      const consults = await doctorCareApi.listConsultationsByPatient(pat.id);
      setPatientConsultations(consults);
    } catch {
      setPatientConsultations([]);
    }
  };

  const handleApplyConsultation = (consultIdStr: string) => {
    if (!consultIdStr) {
      setSelectedConsultationId(null);
      return;
    }
    const cid = Number(consultIdStr);
    setSelectedConsultationId(cid);
    const found = patientConsultations.find((c) => c.id === cid);
    if (found && !editingId) {
      if (!diagnosis && found.diagnosis) setDiagnosis(found.diagnosis);
      if (!clinicalNotesSnapshot && found.doctorNotes) setClinicalNotesSnapshot(found.doctorNotes);
      if (!investigations && found.investigationAdvice) setInvestigations(found.investigationAdvice);
      if (!advice && found.nonMedicationAdvice) setAdvice(found.nonMedicationAdvice);
      if (!followUpDate && found.followUpDate) setFollowUpDate(found.followUpDate);
      if (!followUpInstructions && found.followUpInstructions) {
        setFollowUpInstructions(found.followUpInstructions);
      }
    }
  };

  const savePrescription = async (finalize: boolean, goToPreview = false) => {
    if (!selectedPatient) {
      addToast('error', t('prescriptions.messages.patientRequired'));
      return;
    }
    setSaving(true);
    try {
      let saved: PrescriptionRecord;
      if (editingId && existingRx) {
        saved = await doctorCareApi.updatePrescription({
          id: existingRx.id,
          consultationId: selectedConsultationId,
          prescriptionDate,
          language,
          diagnosis,
          clinicalNotesSnapshot,
          showClinicalNotes,
          advice,
          investigations,
          followUpDate: followUpDate || null,
          followUpInstructions,
          footerText,
          finalize,
          editReason: existingRx.status === 'finalized' ? editReason : null,
          items,
        });
      } else {
        saved = await doctorCareApi.createPrescription({
          patientId: selectedPatient.id,
          consultationId: selectedConsultationId,
          prescriptionDate,
          language,
          diagnosis,
          clinicalNotesSnapshot,
          showClinicalNotes,
          advice,
          investigations,
          followUpDate: followUpDate || null,
          followUpInstructions,
          footerText,
          finalize,
          items,
        });
      }

      setConfirmFinalizeOpen(false);
      addToast(
        'success',
        finalize
          ? t('prescriptions.messages.finalized')
          : t('prescriptions.messages.draftSaved')
      );

      if (goToPreview) {
        navigate(`/prescriptions/${saved.id}/preview`);
      } else if (!editingId) {
        navigate(`/prescriptions/${saved.id}/edit`, { replace: true });
      } else {
        setExistingRx(saved);
        const revs = await doctorCareApi.getPrescriptionRevisions(saved.id);
        setRevisions(revs);
        setEditReason('');
      }
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to save prescription.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label={t('common.loading')} />;

  return (
    <div className="space-y-5 pb-24">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/prescriptions')}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                {existingRx ? existingRx.prescriptionCode : t('prescriptions.editor.newTitle')}
              </h1>
              {existingRx && (
                <>
                  <Badge variant={existingRx.status === 'finalized' ? 'teal' : 'amber'}>
                    {t(`prescriptions.status.${existingRx.status}`)}
                  </Badge>
                  <Badge variant="slate">v{existingRx.revisionNumber}</Badge>
                </>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('prescriptions.editor.subtitle')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as AppLanguage)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="en">English Rx</option>
            <option value="bn">বাংলা প্রেসক্রিপশন</option>
          </select>
          <input
            type="date"
            value={prescriptionDate}
            onChange={(e) => setPrescriptionDate(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      </div>

      {/* Patient Selection & Allergy Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
        {!selectedPatient ? (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('prescriptions.editor.selectPatient')}
            </h2>
            <SearchBar
              value={patientSearch}
              onChange={setPatientSearch}
              placeholder={t('patients.searchPlaceholder')}
            />
            <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700">
              {patientResults.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => void handleSelectPatient(p)}
                  className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs last:border-b-0 hover:bg-brand-50 dark:border-slate-800 dark:hover:bg-slate-800"
                >
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {p.fullName}
                    </span>{' '}
                    <span className="text-slate-500">({p.patientCode})</span>
                  </div>
                  <span className="text-slate-500">{p.phone}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {selectedPatient.fullName}{' '}
                <span className="font-mono text-xs font-normal text-slate-500">
                  ({selectedPatient.patientCode})
                </span>
              </p>
              <p className="text-xs text-slate-500">
                {selectedPatient.ageYears ?? '—'} yrs · {selectedPatient.gender} ·{' '}
                {selectedPatient.phone}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs">
                <span className="mr-2 text-slate-500">
                  {t('prescriptions.editor.linkedConsultation')}
                </span>
                <select
                  value={selectedConsultationId ?? ''}
                  onChange={(e) => handleApplyConsultation(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">{t('prescriptions.editor.noConsultation')}</option>
                  {patientConsultations.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.visitCode} ({c.visitDate.slice(0, 10)})
                    </option>
                  ))}
                </select>
              </label>
              {!editingId && !queryConsultationId && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPatient(null);
                    setSelectedConsultationId(null);
                  }}
                  className="text-xs font-medium text-brand-600 hover:underline"
                >
                  {t('common.change')}
                </button>
              )}
            </div>
          </div>
        )}

        {selectedPatient?.knownAllergies && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {t('patients.fields.knownAllergies')}: {selectedPatient.knownAllergies}
            </span>
          </div>
        )}
      </section>

      {/* Finalized Revision Notice */}
      {existingRx?.status === 'finalized' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <p className="font-semibold">{t('prescriptions.editor.revisionNotice')}</p>
          <input
            type="text"
            value={editReason}
            onChange={(e) => setEditReason(e.target.value)}
            placeholder={t('prescriptions.editor.editReasonPlaceholder')}
            className="mt-2 w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-amber-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      )}

      {/* Clinical Summary Fields */}
      <section className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 md:grid-cols-2">
        <label className="text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {t('prescriptions.fields.diagnosis')}
          </span>
          <textarea
            rows={2}
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <label className="text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {t('prescriptions.fields.investigations')}
          </span>
          <textarea
            rows={2}
            value={investigations}
            onChange={(e) => setInvestigations(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <div className="md:col-span-2">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={showClinicalNotes}
              onChange={(e) => setShowClinicalNotes(e.target.checked)}
              className="rounded border-slate-300"
            />
            {t('prescriptions.fields.showClinicalNotes')}
          </label>
          {showClinicalNotes && (
            <textarea
              rows={2}
              value={clinicalNotesSnapshot}
              onChange={(e) => setClinicalNotesSnapshot(e.target.value)}
              placeholder={t('prescriptions.fields.clinicalNotes')}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          )}
        </div>
      </section>

      {/* Medicine Editor */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <PrescriptionMedicineEditor items={items} onChange={setItems} />
      </section>

      {/* Advice, Follow-up & Footer */}
      <section className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 md:grid-cols-2">
        <label className="text-xs md:col-span-2">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {t('prescriptions.fields.advice')}
          </span>
          <textarea
            rows={2}
            value={advice}
            onChange={(e) => setAdvice(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <label className="text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {t('prescriptions.fields.followUpDate')}
          </span>
          <input
            type="date"
            value={followUpDate}
            onChange={(e) => setFollowUpDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <label className="text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {t('prescriptions.fields.followUpInstructions')}
          </span>
          <input
            type="text"
            value={followUpInstructions}
            onChange={(e) => setFollowUpInstructions(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <label className="text-xs md:col-span-2">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {t('prescriptions.fields.footerText')}
          </span>
          <input
            type="text"
            value={footerText}
            onChange={(e) => setFooterText(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
      </section>

      {/* Revisions */}
      {revisions.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <History className="h-4 w-4 text-slate-500" />
            {t('prescriptions.revisions.title')} ({revisions.length})
          </h2>
          <ul className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
            {revisions.map((rev) => (
              <li key={rev.id} className="flex flex-wrap items-center justify-between py-2">
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  v{rev.revisionNumber} {rev.editReason ? `— ${rev.editReason}` : ''}
                </span>
                <span className="text-slate-500">{formatDateTime(rev.createdAt, locale)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Sticky Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-slate-200 bg-white/95 px-6 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/prescriptions')}
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {t('common.cancel')}
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving || !selectedPatient}
              onClick={() => void savePrescription(existingRx?.status === 'finalized', false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3.5 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100 disabled:opacity-50 dark:border-brand-800 dark:bg-brand-950/40 dark:text-brand-200 dark:hover:bg-brand-900/60"
            >
              <Save className="h-4 w-4" />
              {existingRx?.status === 'finalized'
                ? t('prescriptions.actions.saveRevision')
                : t('prescriptions.actions.saveDraft')}
            </button>
            <button
              type="button"
              disabled={saving || !selectedPatient}
              onClick={() => void savePrescription(existingRx?.status === 'finalized', true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Eye className="h-4 w-4" />
              {t('prescriptions.actions.saveAndPreview')}
            </button>
            {existingRx?.status !== 'finalized' && (
              <button
                type="button"
                disabled={saving || !selectedPatient}
                onClick={() => setConfirmFinalizeOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {t('prescriptions.actions.finalize')}
              </button>
            )}
          </div>
        </div>
      </div>

      <ConfirmationDialog
        open={confirmFinalizeOpen}
        title={t('prescriptions.confirm.finalizeTitle')}
        description={t('prescriptions.confirm.finalizeBody')}
        confirmLabel={t('prescriptions.actions.finalize')}
        cancelLabel={t('common.cancel')}
        variant="primary"
        busy={saving}
        onConfirm={() => void savePrescription(true, true)}
        onClose={() => setConfirmFinalizeOpen(false)}
      />
    </div>
  );
}
