import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Wrench } from 'lucide-react';
import { Badge } from '../components/ui/Badge';

interface ModulePlaceholderPageProps {
  titleKey: string;
  phase: number;
}

export function ModulePlaceholderPage({ titleKey, phase }: ModulePlaceholderPageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-2xl py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-900/30 dark:text-brand-300">
          <Wrench className="h-6 w-6" />
        </div>
        <div className="mt-4 flex justify-center">
          <Badge variant="brand">{t('planned.phaseBadge', { phase })}</Badge>
        </div>
        <h1 className="mt-3 text-xl font-semibold text-slate-900 dark:text-slate-100">
          {t(titleKey)}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          {t('planned.description')}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/patients')}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            {t('planned.goToPatients')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {t('planned.goToDashboard')}
          </button>
        </div>
      </div>
    </div>
  );
}
