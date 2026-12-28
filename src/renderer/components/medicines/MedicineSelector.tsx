import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Star, Clock } from 'lucide-react';
import type { MedicineRecord } from '@shared/types';
import { doctorCareApi } from '../../services/api';
import { SearchBar } from '../ui/SearchBar';
import { Badge } from '../ui/Badge';

interface MedicineSelectorProps {
  onSelect: (medicine: MedicineRecord) => void;
  className?: string;
}

/**
 * Reusable MedicineSelector designed for Phase 5 Prescription Builder.
 * Supports live search (brand, Bangla name, generic, strength, manufacturer),
 * favorites quick filter, and recently used medicines.
 */
export function MedicineSelector({ onSelect, className }: MedicineSelectorProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'favorites' | 'recent'>('all');
  const [items, setItems] = useState<MedicineRecord[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        if (tab === 'recent' && !query.trim()) {
          const recent = await doctorCareApi.listRecentlyUsedMedicines(20);
          if (active) setItems(recent);
        } else {
          const res = await doctorCareApi.listMedicines({
            search: query,
            favoritesOnly: tab === 'favorites',
            includeArchived: false,
            limit: 30,
          });
          if (active) setItems(res.items);
        }
      } catch {
        if (active) setItems([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, tab]);

  return (
    <div className={className}>
      <SearchBar
        value={query}
        onChange={setQuery}
        placeholder={t('medicines.selector.placeholder')}
      />
      <div className="mt-2 flex gap-1.5">
        <button
          type="button"
          onClick={() => setTab('all')}
          className={`rounded-md px-2.5 py-1 text-xs font-medium ${
            tab === 'all'
              ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          {t('common.all')}
        </button>
        <button
          type="button"
          onClick={() => setTab('favorites')}
          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
            tab === 'favorites'
              ? 'bg-amber-50 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <Star className="h-3 w-3" />
          {t('medicines.selector.favorites')}
        </button>
        <button
          type="button"
          onClick={() => setTab('recent')}
          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
            tab === 'recent'
              ? 'bg-teal-50 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <Clock className="h-3 w-3" />
          {t('medicines.selector.recentlyUsed')}
        </button>
      </div>

      <div className="mt-2 max-h-60 overflow-y-auto rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
        {loading ? (
          <p className="p-3 text-xs text-slate-500">{t('common.loading')}</p>
        ) : items.length === 0 ? (
          <p className="p-3 text-xs text-slate-500">{t('medicines.selector.noMatches')}</p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((med) => (
              <li key={med.id}>
                <button
                  type="button"
                  onClick={() => onSelect(med)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-brand-50 dark:hover:bg-slate-800"
                >
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      {med.brandName} {med.strength ?? ''}
                      {med.banglaBrandName && (
                        <span className="ml-1.5 text-slate-500">({med.banglaBrandName})</span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {med.genericName || '—'} {med.dosageForm ? `· ${med.dosageForm}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {med.isFavorite && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />}
                    {med.verificationStatus === 'imported_unverified' && (
                      <Badge variant="amber">Imported</Badge>
                    )}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
