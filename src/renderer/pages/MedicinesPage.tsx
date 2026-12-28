import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Plus,
  Star,
  Download,
  Upload,
  FileDown,
  Eye,
  Pencil,
  Archive,
  RotateCcw,
  Pill,
  Info,
} from 'lucide-react';
import type { MedicineFilterFacets, MedicineRecord } from '@shared/types';
import type { CreateMedicineInput } from '@shared/validation/medicine';
import { doctorCareApi } from '../services/api';
import { useAppStore } from '../store/appStore';
import { SearchBar } from '../components/ui/SearchBar';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog';
import { MedicineForm } from '../components/medicines/MedicineForm';
import { MedicineCsvImportModal } from '../components/medicines/MedicineCsvImportModal';

function triggerCsvDownload(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function MedicinesPage() {
  const { t } = useTranslation();
  const { addToast } = useAppStore();

  const [items, setItems] = useState<MedicineRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [facets, setFacets] = useState<MedicineFilterFacets>({
    dosageForms: [],
    manufacturers: [],
    categories: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [dosageForm, setDosageForm] = useState('all');
  const [manufacturer, setManufacturer] = useState('all');
  const [category, setCategory] = useState('all');
  const [source, setSource] = useState<'all' | 'custom' | 'imported' | 'starter'>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [includeArchived, setIncludeArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MedicineRecord | null>(null);
  const [viewing, setViewing] = useState<MedicineRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<MedicineRecord | null>(null);
  const [archiving, setArchiving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, facetData] = await Promise.all([
        doctorCareApi.listMedicines({
          search,
          dosageForm,
          manufacturer,
          category,
          source,
          favoritesOnly,
          includeArchived,
          limit: 200,
          offset: 0,
        }),
        doctorCareApi.getMedicineFacets(),
      ]);
      setItems(res.items);
      setTotal(res.total);
      setFacets(facetData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load medicines.');
    } finally {
      setLoading(false);
    }
  }, [search, dosageForm, manufacturer, category, source, favoritesOnly, includeArchived]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleSave = async (input: CreateMedicineInput) => {
    setSaving(true);
    try {
      if (editing) {
        await doctorCareApi.updateMedicine({ id: editing.id, ...input });
        addToast('success', t('medicines.messages.updated'));
      } else {
        await doctorCareApi.createMedicine(input);
        addToast('success', t('medicines.messages.created'));
      }
      setFormOpen(false);
      setEditing(null);
      await loadData();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Could not save medicine.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFavorite = async (med: MedicineRecord) => {
    try {
      await doctorCareApi.toggleMedicineFavorite(med.id, !med.isFavorite);
      await loadData();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to update favorite.');
    }
  };

  const handleArchiveConfirm = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      if (archiveTarget.isArchived) {
        await doctorCareApi.restoreMedicine(archiveTarget.id);
        addToast('success', t('medicines.messages.restored'));
      } else {
        await doctorCareApi.archiveMedicine(archiveTarget.id);
        addToast('success', t('medicines.messages.archived'));
      }
      setArchiveTarget(null);
      await loadData();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setArchiving(false);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const csv = await doctorCareApi.getMedicineCsvTemplate();
      triggerCsvDownload('doctorcare-medicines-template.csv', csv);
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to generate template.');
    }
  };

  const handleExport = async (scope: 'all' | 'custom' | 'favorites') => {
    try {
      const csv = await doctorCareApi.exportMedicineCsv(scope);
      triggerCsvDownload(`doctorcare-medicines-${scope}.csv`, csv);
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Export failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('medicines.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t('medicines.subtitle')} · {total}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleDownloadTemplate()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FileDown className="h-3.5 w-3.5" />
            {t('medicines.csv.template')}
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-xs font-medium text-brand-700 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-900/30 dark:text-brand-300 dark:hover:bg-brand-900/60"
          >
            <Upload className="h-3.5 w-3.5" />
            {t('medicines.csv.import')}
          </button>
          <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => void handleExport('all')}
              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              title={t('medicines.csv.exportAll')}
            >
              <Download className="h-3.5 w-3.5" />
              All
            </button>
            <button
              type="button"
              onClick={() => void handleExport('custom')}
              className="border-l border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              title={t('medicines.csv.exportCustom')}
            >
              Custom
            </button>
            <button
              type="button"
              onClick={() => void handleExport('favorites')}
              className="border-l border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              title={t('medicines.csv.exportFavorites')}
            >
              Favs
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            {t('medicines.addNew')}
          </button>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
        <span>{t('medicines.unverifiedNotice')}</span>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder={t('medicines.searchPlaceholder')}
          className="min-w-[220px] flex-1"
        />
        <select
          value={dosageForm}
          onChange={(e) => setDosageForm(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">{t('medicines.filters.allForms')}</option>
          {facets.dosageForms.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
        <select
          value={manufacturer}
          onChange={(e) => setManufacturer(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">{t('medicines.filters.allManufacturers')}</option>
          {facets.manufacturers.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">{t('medicines.filters.allCategories')}</option>
          {facets.categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={source}
          onChange={(e) => setSource(e.target.value as typeof source)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">{t('medicines.sources.all')}</option>
          <option value="custom">{t('medicines.sources.custom')}</option>
          <option value="imported">{t('medicines.sources.imported')}</option>
          <option value="starter">{t('medicines.sources.starter')}</option>
        </select>
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={favoritesOnly}
            onChange={(e) => setFavoritesOnly(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-amber-500"
          />
          {t('medicines.favoritesOnly')}
        </label>
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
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
          onRetry={() => void loadData()}
          retryLabel={t('common.retry')}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Pill}
          title={t('medicines.emptyTitle')}
          description={t('medicines.emptyDescription')}
          action={
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" />
              {t('medicines.addNew')}
            </button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="w-10 px-3 py-3"></th>
                  <th className="px-4 py-3">{t('medicines.fields.brandName')}</th>
                  <th className="px-4 py-3">{t('medicines.fields.genericName')}</th>
                  <th className="px-4 py-3">{t('medicines.fields.strength')} / Form</th>
                  <th className="px-4 py-3">{t('medicines.fields.manufacturer')}</th>
                  <th className="px-4 py-3">{t('medicines.fields.source')}</th>
                  <th className="px-4 py-3 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((med) => (
                  <tr key={med.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleFavorite(med)}
                        aria-label="Toggle favorite"
                        className="rounded p-1 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            med.isFavorite
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300 hover:text-amber-400'
                          }`}
                        />
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {med.brandName}
                      </p>
                      {med.banglaBrandName && (
                        <p className="text-xs text-slate-500">{med.banglaBrandName}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                      {med.genericName || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {med.strength || '—'} {med.dosageForm ? `· ${med.dosageForm}` : ''}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {med.manufacturer || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <Badge
                          variant={
                            med.verificationStatus === 'doctor_verified'
                              ? 'teal'
                              : med.verificationStatus === 'imported_unverified'
                                ? 'amber'
                                : 'slate'
                          }
                        >
                          {t(`medicines.verification.${med.verificationStatus}`)}
                        </Badge>
                        {med.isArchived && <Badge variant="rose">{t('common.archived')}</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setViewing(med)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-950/60 dark:hover:text-brand-300"
                          title={t('common.view')}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(med);
                            setFormOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                          title={t('common.edit')}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setArchiveTarget(med)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-amber-950/50 dark:hover:text-amber-300"
                          title={med.isArchived ? t('common.restore') : t('common.archive')}
                        >
                          {med.isArchived ? (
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

      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        title={editing ? t('medicines.editTitle') : t('medicines.addNew')}
        maxWidth="2xl"
      >
        <MedicineForm
          initialMedicine={editing}
          onSubmit={handleSave}
          onCancel={() => {
            setFormOpen(false);
            setEditing(null);
          }}
          submitting={saving}
        />
      </Modal>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing ? viewing.brandName : t('medicines.viewTitle')}
        subtitle={viewing?.banglaBrandName ?? undefined}
        maxWidth="lg"
      >
        {viewing && (
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">{t('medicines.fields.genericName')}</dt>
              <dd className="font-medium">{viewing.genericName || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t('medicines.fields.strength')}</dt>
              <dd>{viewing.strength || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t('medicines.fields.dosageForm')}</dt>
              <dd>{viewing.dosageForm || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t('medicines.fields.route')}</dt>
              <dd>{viewing.route || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t('medicines.fields.manufacturer')}</dt>
              <dd>{viewing.manufacturer || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t('medicines.fields.category')}</dt>
              <dd>{viewing.category || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t('medicines.fields.packSize')}</dt>
              <dd>{viewing.packSize || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t('medicines.fields.source')}</dt>
              <dd>
                {t(`medicines.sources.${viewing.source}`)}
                {viewing.sourceName ? ` (${viewing.sourceName})` : ''}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-slate-500">{t('medicines.fields.defaultInstructions')}</dt>
              <dd className="mt-0.5 text-slate-700 dark:text-slate-300">
                {viewing.defaultInstructions || '—'}
              </dd>
            </div>
          </dl>
        )}
      </Modal>

      <MedicineCsvImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={loadData}
        onNotify={addToast}
      />

      <ConfirmationDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => void handleArchiveConfirm()}
        title={archiveTarget?.isArchived ? t('common.restore') : t('medicines.archive.title')}
        description={
          archiveTarget
            ? archiveTarget.isArchived
              ? archiveTarget.brandName
              : t('medicines.archive.description', { name: archiveTarget.brandName })
            : ''
        }
        confirmLabel={archiveTarget?.isArchived ? t('common.restore') : t('common.archive')}
        cancelLabel={t('common.cancel')}
        variant={archiveTarget?.isArchived ? 'primary' : 'danger'}
        busy={archiving}
      />
    </div>
  );
}
