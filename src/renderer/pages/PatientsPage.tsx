import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UserPlus, Users } from 'lucide-react';
import type { PatientRecord } from '@shared/types';
import type { CreatePatientInput } from '@shared/validation/patient';
import { doctorCareApi } from '../services/api';
import { useAppStore } from '../store/appStore';
import { SearchBar } from '../components/ui/SearchBar';
import { Modal } from '../components/ui/Modal';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { PatientTable } from '../components/patients/PatientTable';
import { PatientForm } from '../components/patients/PatientForm';

export function PatientsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { globalSearch, setGlobalSearch, addToast } = useAppStore();

  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female' | 'other'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'code'>('recent');
  const [includeArchived, setIncludeArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<PatientRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<PatientRecord | null>(null);
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingPatient(null);
      setFormOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await doctorCareApi.listPatients({
        search: globalSearch,
        gender: genderFilter,
        includeArchived,
        sortBy,
        sortDir: sortBy === 'name' ? 'asc' : 'desc',
        limit: 100,
        offset: 0,
      });
      setPatients(result.items);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load patients.');
    } finally {
      setLoading(false);
    }
  }, [globalSearch, genderFilter, includeArchived, sortBy]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPatients();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadPatients]);

  const handleSavePatient = async (data: CreatePatientInput) => {
    setSaving(true);
    try {
      if (editingPatient) {
        await doctorCareApi.updatePatient({ id: editingPatient.id, ...data });
        addToast('success', t('patients.updateSuccess'));
      } else {
        await doctorCareApi.createPatient(data);
        addToast('success', t('patients.createSuccess'));
      }
      setFormOpen(false);
      setEditingPatient(null);
      await loadPatients();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Could not save patient.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveConfirm = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      if (archiveTarget.isArchived) {
        await doctorCareApi.restorePatient(archiveTarget.id);
        addToast('success', t('patients.restoreSuccess'));
      } else {
        await doctorCareApi.archivePatient(archiveTarget.id);
        addToast('success', t('patients.archiveSuccess'));
      }
      setArchiveTarget(null);
      await loadPatients();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('patients.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t('patients.subtitle')} · {t('patients.totalCount', { count: total })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingPatient(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
        >
          <UserPlus className="h-4 w-4" />
          {t('patients.registerNew')}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <SearchBar
          value={globalSearch}
          onChange={setGlobalSearch}
          placeholder={t('patients.searchPlaceholder')}
          className="min-w-[240px] flex-1"
        />

        <select
          value={genderFilter}
          onChange={(e) => setGenderFilter(e.target.value as typeof genderFilter)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          aria-label={t('patients.filterGender')}
        >
          <option value="all">{t('common.all')}</option>
          <option value="male">{t('common.male')}</option>
          <option value="female">{t('common.female')}</option>
          <option value="other">{t('common.other')}</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          aria-label={t('patients.sortBy')}
        >
          <option value="recent">{t('patients.sortRecent')}</option>
          <option value="name">{t('patients.sortName')}</option>
          <option value="code">{t('patients.sortCode')}</option>
        </select>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          {t('patients.showArchived')}
        </label>
      </div>

      {loading ? (
        <LoadingState label={t('common.loading')} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => void loadPatients()}
          retryLabel={t('common.retry')}
        />
      ) : patients.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t('patients.emptyTitle')}
          description={t('patients.emptyDescription')}
          action={
            <button
              type="button"
              onClick={() => {
                setEditingPatient(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              <UserPlus className="h-4 w-4" />
              {t('patients.registerNew')}
            </button>
          }
        />
      ) : (
        <PatientTable
          patients={patients}
          onView={(p) => navigate(`/patients/${p.id}`)}
          onEdit={(p) => {
            setEditingPatient(p);
            setFormOpen(true);
          }}
          onArchiveToggle={(p) => setArchiveTarget(p)}
        />
      )}

      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingPatient(null);
        }}
        title={editingPatient ? t('patients.editPatient') : t('patients.registerNew')}
        maxWidth="2xl"
      >
        <PatientForm
          initialPatient={editingPatient}
          onSubmit={handleSavePatient}
          onCancel={() => {
            setFormOpen(false);
            setEditingPatient(null);
          }}
          onOpenExisting={(existingId) => {
            setFormOpen(false);
            setEditingPatient(null);
            navigate(`/patients/${existingId}`);
          }}
          submitting={saving}
        />
      </Modal>

      <ConfirmationDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => void handleArchiveConfirm()}
        title={
          archiveTarget?.isArchived ? t('common.restore') : t('patients.archiveTitle')
        }
        description={
          archiveTarget
            ? archiveTarget.isArchived
              ? `${archiveTarget.fullName} (${archiveTarget.patientCode})`
              : t('patients.archiveDescription', { name: archiveTarget.fullName })
            : ''
        }
        confirmLabel={
          archiveTarget?.isArchived ? t('common.restore') : t('common.archive')
        }
        cancelLabel={t('common.cancel')}
        variant={archiveTarget?.isArchived ? 'primary' : 'danger'}
        busy={archiving}
      />
    </div>
  );
}
