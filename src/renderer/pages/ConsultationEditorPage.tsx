import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  ArrowLeft,
  Info,
} from 'lucide-react';
import type {
  ChiefComplaintItem,
  ConsultationRecord,
  ConsultationStatus,
  ConsultationType,
  PatientRecord,
} from '@shared/types';
import { computeBmi } from '@shared/validation/consultation';
import { doctorCareApi } from '../services/api';
import { useAppStore } from '../store/appStore';
import { SearchBar } from '../components/ui/SearchBar';
import { Badge } from '../components/ui/Badge';
import { LoadingState } from '../components/ui/LoadingState';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog';
import { PreviousVisitsPanel } from '../components/consultations/PreviousVisitsPanel';
import { displayPatientAge } from '../utils/format';

export function ConsultationEditorPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { addToast } = useAppStore();

  const editId = id ? Number(id) : null;
  const isEditMode = Boolean(editId && Number.isFinite(editId));
  const preselectedPatientId = searchParams.get('patientId')
    ? Number(searchParams.get('patientId'))
    : null;

  const [loading, setLoading] = useState(isEditMode || Boolean(preselectedPatientId));
  const [saving, setSaving] = useState(false);
  const [confirmFinalizeOpen, setConfirmFinalizeOpen] = useState(false);

  // Patient selection state
  const [patientQuery, setPatientQuery] = useState('');
  const [patientResults, setPatientResults] = useState<PatientRecord[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PatientRecord | null>(null);
  const [previousVisits, setPreviousVisits] = useState<ConsultationRecord[]>([]);

  // Section A: Visit Info
  const [visitCode, setVisitCode] = useState<string | null>(null);
  const [visitDate, setVisitDate] = useState(() => new Date().toISOString().slice(0, 16));
  const [consultationType, setConsultationType] = useState<ConsultationType>('new_visit');
  const [editReason, setEditReason] = useState('');

  // Section B: Chief Complaints
  const [complaints, setComplaints] = useState<ChiefComplaintItem[]>([
    { complaint: '', duration: '' },
  ]);

  // Section C: History
  const [presentIllnessHistory, setPresentIllnessHistory] = useState('');
  const [relevantMedicalHistory, setRelevantMedicalHistory] = useState('');
  const [previousDiseases, setPreviousDiseases] = useState('');
  const [currentMedications, setCurrentMedications] = useState('');
  const [knownAllergiesSnapshot, setKnownAllergiesSnapshot] = useState('');
  const [familyHistory, setFamilyHistory] = useState('');
  const [personalHistory, setPersonalHistory] = useState('');

  // Section D: Vitals
  const [bpSystolic, setBpSystolic] = useState('');
  const [bpDiastolic, setBpDiastolic] = useState('');
  const [pulse, setPulse] = useState('');
  const [temperatureF, setTemperatureF] = useState('');
  const [respiratoryRate, setRespiratoryRate] = useState('');
  const [oxygenSaturation, setOxygenSaturation] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');

  // Section E: Clinical Exam
  const [generalExamination, setGeneralExamination] = useState('');
  const [systemicExamination, setSystemicExamination] = useState('');
  const [clinicalExamination, setClinicalExamination] = useState('');

  // Section F: Assessment
  const [diagnosis, setDiagnosis] = useState('');
  const [additionalDiagnosis, setAdditionalDiagnosis] = useState('');
  const [investigationAdvice, setInvestigationAdvice] = useState('');
  const [doctorNotes, setDoctorNotes] = useState('');

  // Section G: Plan
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [nonMedicationAdvice, setNonMedicationAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpInstructions, setFollowUpInstructions] = useState('');

  const bmiPreview = computeBmi(
    weightKg.trim() ? Number(weightKg) : null,
    heightCm.trim() ? Number(heightCm) : null
  );

  const loadPatientContext = useCallback(async (patientId: number) => {
    const [p, visits] = await Promise.all([
      doctorCareApi.getPatient(patientId),
      doctorCareApi.listConsultationsByPatient(patientId),
    ]);
    setSelectedPatient(p);
    setPreviousVisits(visits);
    setKnownAllergiesSnapshot((prev) => prev || p.knownAllergies || '');
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        if (isEditMode && editId) {
          const rec = await doctorCareApi.getConsultation(editId);
          if (!active) return;
          setVisitCode(rec.visitCode);
          setVisitDate(rec.visitDate.slice(0, 16));
          setConsultationType(rec.consultationType);
          setComplaints(
            rec.chiefComplaintsItems && rec.chiefComplaintsItems.length > 0
              ? rec.chiefComplaintsItems
              : rec.chiefComplaints
                ? [{ complaint: rec.chiefComplaints, duration: '' }]
                : [{ complaint: '', duration: '' }]
          );
          setPresentIllnessHistory(rec.presentIllnessHistory ?? '');
          setRelevantMedicalHistory(rec.relevantMedicalHistory ?? '');
          setPreviousDiseases(rec.previousDiseases ?? '');
          setCurrentMedications(rec.currentMedications ?? '');
          setKnownAllergiesSnapshot(rec.knownAllergiesSnapshot ?? '');
          setFamilyHistory(rec.familyHistory ?? '');
          setPersonalHistory(rec.personalHistory ?? '');
          setBpSystolic(rec.bpSystolic ? String(rec.bpSystolic) : '');
          setBpDiastolic(rec.bpDiastolic ? String(rec.bpDiastolic) : '');
          setPulse(rec.pulse ? String(rec.pulse) : '');
          setTemperatureF(rec.temperatureF ? String(rec.temperatureF) : '');
          setRespiratoryRate(rec.respiratoryRate ? String(rec.respiratoryRate) : '');
          setOxygenSaturation(rec.oxygenSaturation ? String(rec.oxygenSaturation) : '');
          setWeightKg(rec.weightKg ? String(rec.weightKg) : '');
          setHeightCm(rec.heightCm ? String(rec.heightCm) : '');
          setGeneralExamination(rec.generalExamination ?? '');
          setSystemicExamination(rec.systemicExamination ?? '');
          setClinicalExamination(rec.clinicalExamination ?? '');
          setDiagnosis(rec.diagnosis ?? '');
          setAdditionalDiagnosis(rec.additionalDiagnosis ?? '');
          setInvestigationAdvice(rec.investigationAdvice ?? '');
          setDoctorNotes(rec.doctorNotes ?? '');
          setTreatmentPlan(rec.treatmentPlan ?? '');
          setNonMedicationAdvice(rec.nonMedicationAdvice ?? '');
          setFollowUpDate(rec.followUpDate ?? '');
          setFollowUpInstructions(rec.followUpInstructions ?? '');
          await loadPatientContext(rec.patientId);
        } else if (preselectedPatientId && Number.isFinite(preselectedPatientId)) {
          await loadPatientContext(preselectedPatientId);
        }
      } catch (err) {
        addToast('error', err instanceof Error ? err.message : 'Failed to load consultation.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [isEditMode, editId, preselectedPatientId, loadPatientContext, addToast]);

  useEffect(() => {
    if (selectedPatient) return;
    const timer = setTimeout(() => {
      doctorCareApi
        .listPatients({ search: patientQuery, includeArchived: false, limit: 8 })
        .then((res) => setPatientResults(res.items))
        .catch(() => setPatientResults([]));
    }, 150);
    return () => clearTimeout(timer);
  }, [patientQuery, selectedPatient]);

  const toNumberOrNull = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  };

  const handlePersist = async (status: ConsultationStatus) => {
    if (!selectedPatient) return;
    setSaving(true);
    try {
      const cleanedComplaints = complaints.filter((c) => c.complaint.trim().length > 0);
      const isoVisitDate = visitDate ? new Date(visitDate).toISOString() : new Date().toISOString();

      const payload = {
        visitDate: isoVisitDate,
        consultationType,
        status,
        chiefComplaintsItems: cleanedComplaints,
        presentIllnessHistory: presentIllnessHistory || null,
        relevantMedicalHistory: relevantMedicalHistory || null,
        previousDiseases: previousDiseases || null,
        currentMedications: currentMedications || null,
        knownAllergiesSnapshot: knownAllergiesSnapshot || null,
        familyHistory: familyHistory || null,
        personalHistory: personalHistory || null,
        bpSystolic: toNumberOrNull(bpSystolic),
        bpDiastolic: toNumberOrNull(bpDiastolic),
        pulse: toNumberOrNull(pulse),
        temperatureF: toNumberOrNull(temperatureF),
        respiratoryRate: toNumberOrNull(respiratoryRate),
        oxygenSaturation: toNumberOrNull(oxygenSaturation),
        weightKg: toNumberOrNull(weightKg),
        heightCm: toNumberOrNull(heightCm),
        generalExamination: generalExamination || null,
        systemicExamination: systemicExamination || null,
        clinicalExamination: clinicalExamination || null,
        diagnosis: diagnosis || null,
        additionalDiagnosis: additionalDiagnosis || null,
        investigationAdvice: investigationAdvice || null,
        doctorNotes: doctorNotes || null,
        treatmentPlan: treatmentPlan || null,
        nonMedicationAdvice: nonMedicationAdvice || null,
        followUpDate: followUpDate || null,
        followUpInstructions: followUpInstructions || null,
      };

      if (isEditMode && editId) {
        const updated = await doctorCareApi.updateConsultation({
          id: editId,
          editReason: editReason || null,
          ...payload,
        });
        addToast('success', t('consultation.messages.updated'));
        navigate(`/consultations/${updated.id}`);
      } else {
        const created = await doctorCareApi.createConsultation({
          patientId: selectedPatient.id,
          ...payload,
        });
        addToast(
          'success',
          status === 'draft'
            ? t('consultation.messages.createdDraft')
            : t('consultation.messages.createdFinalized')
        );
        navigate(`/consultations/${created.id}`);
      }
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to save consultation.');
    } finally {
      setSaving(false);
      setConfirmFinalizeOpen(false);
    }
  };

  if (loading) return <LoadingState label={t('common.loading')} />;

  const inputClass =
    'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';
  const labelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-300';
  const cardClass =
    'rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-4';

  return (
    <div className="space-y-5 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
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
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {isEditMode ? t('consultation.editTitle') : t('consultation.newTitle')}
              {visitCode && <span className="ml-2 font-mono text-base text-brand-600">{visitCode}</span>}
            </h1>
            <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Info className="h-3.5 w-3.5" />
              {t('consultation.clinicalSafetyNotice')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/consultations')}
          className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {t('consultation.actions.viewHistory')}
        </button>
      </div>

      {!selectedPatient ? (
        <div className={cardClass}>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t('consultation.selectPatient')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('consultation.noPatientSelected')}
          </p>
          <SearchBar
            value={patientQuery}
            onChange={setPatientQuery}
            placeholder={t('consultation.selectPatientPlaceholder')}
          />
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
            {patientResults.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => void loadPatientContext(p.id)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-brand-50 dark:hover:bg-slate-800"
                >
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      {p.fullName}{' '}
                      <span className="font-mono text-xs text-brand-600">{p.patientCode}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {displayPatientAge(p.ageYears, p.dateOfBirth) ?? '—'} {t('common.years')} ·{' '}
                      {t(`common.${p.gender}`)} · {p.phone}
                    </p>
                  </div>
                  {p.knownAllergies && (
                    <Badge variant="rose">Allergy: {p.knownAllergies}</Badge>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Panel: Patient Summary + Previous Visits */}
          <aside className="space-y-4 lg:col-span-4">
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {selectedPatient.fullName}
                  </h2>
                  <p className="font-mono text-xs text-brand-700 dark:text-brand-300">
                    {selectedPatient.patientCode}
                  </p>
                </div>
                {!isEditMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPatient(null);
                      setPreviousVisits([]);
                    }}
                    className="text-xs font-medium text-brand-600 hover:underline"
                  >
                    {t('consultation.changePatient')}
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                {displayPatientAge(selectedPatient.ageYears, selectedPatient.dateOfBirth) ?? '—'}{' '}
                {t('common.years')} · {t(`common.${selectedPatient.gender}`)} ·{' '}
                {selectedPatient.phone}
              </p>
              {selectedPatient.bloodGroup && (
                <div className="mt-2">
                  <Badge variant="teal">{selectedPatient.bloodGroup}</Badge>
                </div>
              )}

              {(selectedPatient.knownAllergies || selectedPatient.chronicConditions) && (
                <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {t('patients.medicalAlerts')}
                  </div>
                  {selectedPatient.knownAllergies && (
                    <p className="mt-1">
                      <strong>{t('patients.knownAllergies')}:</strong>{' '}
                      {selectedPatient.knownAllergies}
                    </p>
                  )}
                  {selectedPatient.chronicConditions && (
                    <p className="mt-0.5">
                      <strong>{t('patients.chronicConditions')}:</strong>{' '}
                      {selectedPatient.chronicConditions}
                    </p>
                  )}
                </div>
              )}
            </section>

            <PreviousVisitsPanel visits={previousVisits} excludeId={editId ?? undefined} />
          </aside>

          {/* Main Area: Consultation Form Sections A-G */}
          <div className="space-y-5 lg:col-span-8">
            {/* A. Visit Information */}
            <section className={cardClass}>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                A. {t('consultation.sections.visit')}
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>{t('consultation.fields.visitDate')}</label>
                  <input
                    type="datetime-local"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.consultationType')}</label>
                  <select
                    value={consultationType}
                    onChange={(e) => setConsultationType(e.target.value as ConsultationType)}
                    className={inputClass}
                  >
                    <option value="new_visit">{t('consultation.types.new_visit')}</option>
                    <option value="follow_up">{t('consultation.types.follow_up')}</option>
                    <option value="review">{t('consultation.types.review')}</option>
                    <option value="emergency">{t('consultation.types.emergency')}</option>
                  </select>
                </div>
                {isEditMode && (
                  <div className="sm:col-span-2">
                    <label className={labelClass}>{t('consultation.fields.editReason')}</label>
                    <input
                      type="text"
                      value={editReason}
                      onChange={(e) => setEditReason(e.target.value)}
                      className={inputClass}
                      placeholder="e.g. Updated blood pressure reading"
                    />
                  </div>
                )}
              </div>
            </section>

            {/* B. Chief Complaints */}
            <section className={cardClass}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  B. {t('consultation.sections.complaints')}
                </h3>
                <button
                  type="button"
                  onClick={() => setComplaints((prev) => [...prev, { complaint: '', duration: '' }])}
                  className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-900/30 dark:text-brand-300 dark:hover:bg-brand-900/60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('consultation.fields.addComplaint')}
                </button>
              </div>
              <div className="space-y-2.5">
                {complaints.map((row, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <input
                      type="text"
                      placeholder={t('consultation.fields.complaint')}
                      value={row.complaint}
                      onChange={(e) =>
                        setComplaints((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, complaint: e.target.value } : c))
                        )
                      }
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                    <input
                      type="text"
                      placeholder={t('consultation.fields.duration')}
                      value={row.duration}
                      onChange={(e) =>
                        setComplaints((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, duration: e.target.value } : c))
                        )
                      }
                      className="w-36 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                    {complaints.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setComplaints((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
                        aria-label="Remove complaint"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* C. History */}
            <section className={cardClass}>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                C. {t('consultation.sections.history')}
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={labelClass}>{t('consultation.fields.presentIllnessHistory')}</label>
                  <textarea
                    rows={2}
                    value={presentIllnessHistory}
                    onChange={(e) => setPresentIllnessHistory(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.relevantMedicalHistory')}</label>
                  <textarea
                    rows={2}
                    value={relevantMedicalHistory}
                    onChange={(e) => setRelevantMedicalHistory(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.previousDiseases')}</label>
                  <textarea
                    rows={2}
                    value={previousDiseases}
                    onChange={(e) => setPreviousDiseases(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.currentMedications')}</label>
                  <textarea
                    rows={2}
                    value={currentMedications}
                    onChange={(e) => setCurrentMedications(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.knownAllergies')}</label>
                  <textarea
                    rows={2}
                    value={knownAllergiesSnapshot}
                    onChange={(e) => setKnownAllergiesSnapshot(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.familyHistory')}</label>
                  <textarea
                    rows={2}
                    value={familyHistory}
                    onChange={(e) => setFamilyHistory(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.personalHistory')}</label>
                  <textarea
                    rows={2}
                    value={personalHistory}
                    onChange={(e) => setPersonalHistory(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            {/* D. Vital Signs */}
            <section className={cardClass}>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                D. {t('consultation.sections.vitals')}
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className={labelClass}>{t('consultation.fields.bpSystolic')}</label>
                  <input type="number" value={bpSystolic} onChange={(e) => setBpSystolic(e.target.value)} className={inputClass} placeholder="120" />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.bpDiastolic')}</label>
                  <input type="number" value={bpDiastolic} onChange={(e) => setBpDiastolic(e.target.value)} className={inputClass} placeholder="80" />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.pulse')}</label>
                  <input type="number" value={pulse} onChange={(e) => setPulse(e.target.value)} className={inputClass} placeholder="76" />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.temperatureF')}</label>
                  <input type="number" step="0.1" value={temperatureF} onChange={(e) => setTemperatureF(e.target.value)} className={inputClass} placeholder="98.6" />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.respiratoryRate')}</label>
                  <input type="number" value={respiratoryRate} onChange={(e) => setRespiratoryRate(e.target.value)} className={inputClass} placeholder="16" />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.oxygenSaturation')}</label>
                  <input type="number" value={oxygenSaturation} onChange={(e) => setOxygenSaturation(e.target.value)} className={inputClass} placeholder="98" />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.weightKg')}</label>
                  <input type="number" step="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.heightCm')}</label>
                  <input type="number" step="0.1" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} className={inputClass} />
                </div>
              </div>
              <div className="inline-flex items-center gap-2 rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 dark:bg-teal-900/30 dark:text-teal-200">
                {t('consultation.fields.bmi')}: <strong>{bmiPreview ?? '—'}</strong>
              </div>
            </section>

            {/* E. Clinical Examination */}
            <section className={cardClass}>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                E. {t('consultation.sections.exam')}
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>{t('consultation.fields.generalExamination')}</label>
                  <textarea rows={2} value={generalExamination} onChange={(e) => setGeneralExamination(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.systemicExamination')}</label>
                  <textarea rows={2} value={systemicExamination} onChange={(e) => setSystemicExamination(e.target.value)} className={inputClass} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>{t('consultation.fields.clinicalExamination')}</label>
                  <textarea rows={2} value={clinicalExamination} onChange={(e) => setClinicalExamination(e.target.value)} className={inputClass} />
                </div>
              </div>
            </section>

            {/* F. Assessment */}
            <section className={cardClass}>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                F. {t('consultation.sections.assessment')}
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>{t('consultation.fields.diagnosis')}</label>
                  <input type="text" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.additionalDiagnosis')}</label>
                  <input type="text" value={additionalDiagnosis} onChange={(e) => setAdditionalDiagnosis(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.investigationAdvice')}</label>
                  <textarea rows={2} value={investigationAdvice} onChange={(e) => setInvestigationAdvice(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.doctorNotes')}</label>
                  <textarea rows={2} value={doctorNotes} onChange={(e) => setDoctorNotes(e.target.value)} className={inputClass} />
                </div>
              </div>
            </section>

            {/* G. Plan */}
            <section className={cardClass}>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                G. {t('consultation.sections.plan')}
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>{t('consultation.fields.treatmentPlan')}</label>
                  <textarea rows={2} value={treatmentPlan} onChange={(e) => setTreatmentPlan(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.nonMedicationAdvice')}</label>
                  <textarea rows={2} value={nonMedicationAdvice} onChange={(e) => setNonMedicationAdvice(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.followUpDate')}</label>
                  <input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>{t('consultation.fields.followUpInstructions')}</label>
                  <input type="text" value={followUpInstructions} onChange={(e) => setFollowUpInstructions(e.target.value)} className={inputClass} />
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {selectedPatient && (
        <div className="sticky bottom-0 z-30 flex flex-wrap items-center justify-end gap-2 rounded-xl border border-slate-200 bg-white/95 px-5 py-3 shadow-soft backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
          <button
            type="button"
            onClick={() => navigate(-1)}
            disabled={saving}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={() => void handlePersist('draft')}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-300 bg-brand-50 px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100 disabled:opacity-50 dark:border-brand-700 dark:bg-brand-900/40 dark:text-brand-200 dark:hover:bg-brand-900/60"
          >
            <Save className="h-4 w-4" />
            {t('consultation.actions.saveDraft')}
          </button>
          <button
            type="button"
            onClick={() => setConfirmFinalizeOpen(true)}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {isEditMode
              ? t('consultation.actions.updateConsultation')
              : t('consultation.actions.finalize')}
          </button>
        </div>
      )}

      <ConfirmationDialog
        open={confirmFinalizeOpen}
        onClose={() => setConfirmFinalizeOpen(false)}
        onConfirm={() => void handlePersist('finalized')}
        title={t('consultation.confirmFinalize.title')}
        description={t('consultation.confirmFinalize.description')}
        confirmLabel={t('consultation.confirmFinalize.confirm')}
        cancelLabel={t('common.cancel')}
        variant="primary"
        busy={saving}
      />
    </div>
  );
}
