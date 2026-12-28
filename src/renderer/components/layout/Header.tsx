import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, Languages, Moon, Sun, UserRound } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { SearchBar } from '../ui/SearchBar';

export function Header() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { language, setLanguage, theme, toggleTheme, globalSearch, setGlobalSearch } =
    useAppStore();
  const [notifOpen, setNotifOpen] = useState(false);

  const handleGlobalSearch = () => {
    navigate('/patients');
  };

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="w-full max-w-md">
        <SearchBar
          value={globalSearch}
          onChange={setGlobalSearch}
          onSubmit={handleGlobalSearch}
          placeholder={t('header.searchPlaceholder')}
        />
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          title="Switch language"
        >
          <Languages className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
          <span>{language === 'en' ? 'বাংলা' : 'English'}</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          title={theme === 'light' ? t('header.themeDark') : t('header.themeLight')}
          aria-label="Toggle theme"
        >
          {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            aria-label={t('header.notifications')}
          >
            <Bell className="h-4 w-4" />
          </button>
          {notifOpen && (
            <div className="absolute right-0 top-11 z-40 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-700 dark:bg-slate-900">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t('header.notifications')}
              </p>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {t('header.noNotifications')}
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate('/settings')}
          className="ml-1 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-100 text-teal-700 dark:bg-teal-900/50 dark:text-teal-300">
            <UserRound className="h-3.5 w-3.5" />
          </div>
          <span className="hidden text-xs sm:inline">{t('header.doctorAccount')}</span>
        </button>
      </div>
    </header>
  );
}
