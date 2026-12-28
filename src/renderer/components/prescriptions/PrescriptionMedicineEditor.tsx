import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { MedicineRecord } from '@shared/types';
import {
  FREQUENCY_TEMPLATES,
  ROUTE_TEMPLATES,
  TIMING_TEMPLATES,
  type PrescriptionItemInput,
} from '@shared/validation/prescription';
import { MedicineSelector } from '../medicines/MedicineSelector';
import { Badge } from '../ui/Badge';
import { useAppStore } from '../../store/appStore';

interface PrescriptionMedicineEditorProps {
  items: PrescriptionItemInput[];
  onChange: (next: PrescriptionItemInput[]) => void;
}

export function PrescriptionMedicineEditor({
  items,
  onChange,
}: PrescriptionMedicineEditorProps) {
  const { t, i18n } = useTranslation();
  const { addToast } = useAppStore();
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customGeneric, setCustomGeneric] = useState('');
  const [customStrength, setCustomStrength] = useState('');
  const [customForm, setCustomForm] = useState('');

  const normKey = (name: string | null | undefined, strength?: string | null) =>
    `${(name ?? '').trim().toLowerCase()}|${(strength ?? '').trim().toLowerCase()}`;

  const addFromCatalog = (med: MedicineRecord) => {
    const targetKey = normKey(med.brandName, med.strength);
    const alreadyExists = items.some(
      (item) =>
        (item.medicineId && item.medicineId === med.id) ||
        normKey(item.medicineName, item.strength) === targetKey
    );
    if (alreadyExists) {
      addToast(
        'info',
        i18n.language === 'bn'
          ? `${med.brandName} ইতিমধ্যেই প্রেসক্রিপশনে যোগ করা আছে।`
          : `${med.brandName} is already added to this prescription.`
      );
      return;
    }
    const newItem: PrescriptionItemInput = {
      medicineId: med.id,
      sortOrder: items.length,
      medicineName: med.brandName,
      banglaBrandName: med.banglaBrandName,
      genericName: med.genericName,
      strength: med.strength,
      dosageForm: med.dosageForm,
      manufacturer: med.manufacturer,
      dosage: '',
      route: med.route ?? '',
      frequency: '',
      timing: '',
      duration: '',
      quantity: '',
      instructions: med.defaultInstructions ?? '',
      isCustomInstruction: false,
      isCustomMedicine: false,
    };
    onChange([...items, newItem]);
  };

  const addCustomMedicine = () => {
    const trimmed = customName.trim();
    if (!trimmed) return;
    const targetKey = normKey(trimmed, customStrength);
    if (items.some((item) => normKey(item.medicineName, item.strength) === targetKey)) {
      addToast(
        'info',
        i18n.language === 'bn'
          ? `${trimmed} ইতিমধ্যেই প্রেসক্রিপশনে যোগ করা আছে।`
          : `${trimmed} is already added to this prescription.`
      );
      return;
    }
    const newItem: PrescriptionItemInput = {
      medicineId: null,
      sortOrder: items.length,
      medicineName: trimmed,
      banglaBrandName: null,
      genericName: customGeneric.trim() || null,
      strength: customStrength.trim() || null,
      dosageForm: customForm.trim() || null,
      manufacturer: null,
      dosage: '',
      route: '',
      frequency: '',
      timing: '',
      duration: '',
      quantity: '',
      instructions: '',
      isCustomInstruction: true,
      isCustomMedicine: true,
    };
    onChange([...items, newItem]);
    setCustomName('');
    setCustomGeneric('');
    setCustomStrength('');
    setCustomForm('');
    setShowCustomForm(false);
  };

  const updateRow = (index: number, patch: Partial<PrescriptionItemInput>) => {
    const next = items.map((item, i) => (i === index ? { ...item, ...patch } : item));
    onChange(next);
  };

  const removeRow = (index: number) => {
    const next = items
      .filter((_, i) => i !== index)
      .map((item, idx) => ({ ...item, sortOrder: idx }));
    onChange(next);
  };

  const moveRow = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChange(copy.map((item, idx) => ({ ...item, sortOrder: idx })));
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t('prescriptions.editor.addMedicine')}
          </h3>
          <button
            type="button"
            onClick={() => setShowCustomForm((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <Plus className="h-3.5 w-3.5" />
            {t('prescriptions.editor.addCustom')}
          </button>
        </div>

        <MedicineSelector onSelect={addFromCatalog} />

        {showCustomForm && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-white p-3 dark:border-amber-800 dark:bg-slate-900">
            <p className="mb-2 text-xs font-medium text-amber-800 dark:text-amber-200">
              {t('prescriptions.editor.customEntryNote')}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={t('prescriptions.editor.brandNamePlaceholder')}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                value={customGeneric}
                onChange={(e) => setCustomGeneric(e.target.value)}
                placeholder={t('medicines.fields.genericName')}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                value={customStrength}
                onChange={(e) => setCustomStrength(e.target.value)}
                placeholder={t('medicines.fields.strength')}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                value={customForm}
                onChange={(e) => setCustomForm(e.target.value)}
                placeholder={t('medicines.fields.dosageForm')}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="mt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCustomForm(false)}
                className="rounded-lg px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={addCustomMedicine}
                disabled={!customName.trim()}
                className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {t('prescriptions.editor.addCustomRow')}
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        {t('prescriptions.editor.safetyNote')}
      </p>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
          {t('prescriptions.editor.emptyMedicines')}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <div
              key={`${item.medicineId ?? 'custom'}-${idx}`}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-brand-700 dark:text-brand-300">
                      #{idx + 1}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {item.medicineName}
                    </span>
                    {item.strength && (
                      <span className="text-xs text-slate-600 dark:text-slate-300">
                        {item.strength}
                      </span>
                    )}
                    {item.dosageForm && (
                      <Badge variant="slate">{item.dosageForm}</Badge>
                    )}
                    {item.isCustomMedicine ? (
                      <Badge variant="amber">{t('prescriptions.badges.custom')}</Badge>
                    ) : (
                      <Badge variant="teal">{t('prescriptions.badges.catalog')}</Badge>
                    )}
                  </div>
                  {item.genericName && (
                    <p className="mt-0.5 text-[11px] text-slate-500">{item.genericName}</p>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveRow(idx, -1)}
                    disabled={idx === 0}
                    className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                    title={t('prescriptions.editor.moveUp')}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveRow(idx, 1)}
                    disabled={idx === items.length - 1}
                    className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                    title={t('prescriptions.editor.moveDown')}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeRow(idx)}
                    className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    title={t('common.delete')}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                <label className="text-[11px]">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    {t('prescriptions.fields.dose')}
                  </span>
                  <input
                    type="text"
                    value={item.dosage ?? ''}
                    onChange={(e) => updateRow(idx, { dosage: e.target.value })}
                    placeholder="e.g. 1 tab"
                    className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </label>

                <label className="text-[11px]">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    {t('prescriptions.fields.route')}
                  </span>
                  <input
                    list={`route-list-${idx}`}
                    value={item.route ?? ''}
                    onChange={(e) => updateRow(idx, { route: e.target.value })}
                    placeholder={t('prescriptions.templates.custom')}
                    className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <datalist id={`route-list-${idx}`}>
                    {ROUTE_TEMPLATES.map((opt) => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>
                </label>

                <label className="text-[11px]">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    {t('prescriptions.fields.frequency')}
                  </span>
                  <input
                    list={`freq-list-${idx}`}
                    value={item.frequency ?? ''}
                    onChange={(e) => updateRow(idx, { frequency: e.target.value })}
                    placeholder="1+0+1 / Twice daily"
                    className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <datalist id={`freq-list-${idx}`}>
                    {FREQUENCY_TEMPLATES.map((opt) => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>
                </label>

                <label className="text-[11px]">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    {t('prescriptions.fields.timing')}
                  </span>
                  <input
                    list={`timing-list-${idx}`}
                    value={item.timing ?? ''}
                    onChange={(e) => updateRow(idx, { timing: e.target.value })}
                    placeholder={t('prescriptions.templates.custom')}
                    className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <datalist id={`timing-list-${idx}`}>
                    {TIMING_TEMPLATES.map((opt) => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>
                </label>

                <label className="text-[11px]">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    {t('prescriptions.fields.duration')}
                  </span>
                  <input
                    type="text"
                    value={item.duration ?? ''}
                    onChange={(e) => updateRow(idx, { duration: e.target.value })}
                    placeholder="e.g. 7 days"
                    className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </label>

                <label className="text-[11px]">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    {t('prescriptions.fields.quantity')}
                  </span>
                  <input
                    type="text"
                    value={item.quantity ?? ''}
                    onChange={(e) => updateRow(idx, { quantity: e.target.value })}
                    placeholder="e.g. 14 pcs"
                    className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </label>
              </div>

              <label className="mt-2.5 block text-[11px]">
                <span className="font-medium text-slate-600 dark:text-slate-400">
                  {t('prescriptions.fields.instructions')}
                </span>
                <input
                  type="text"
                  value={item.instructions ?? ''}
                  onChange={(e) =>
                    updateRow(idx, { instructions: e.target.value, isCustomInstruction: true })
                  }
                  placeholder={t('prescriptions.editor.instructionsPlaceholder')}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
