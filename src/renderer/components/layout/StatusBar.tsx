import { Database, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { APP_META, getAppVersion } from '@shared/appMeta';
import { isDesktopBridgeAvailable } from '../../services/api';

export function StatusBar() {
  const { t } = useTranslation();
  const connected = isDesktopBridgeAvailable();
  const version = getAppVersion();

  return (
    <footer className="flex h-8 shrink-0 items-center justify-between border-t border-slate-200 bg-white px-6 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
      <div className="flex items-center gap-4">
        <span className="inline-flex items-center gap-1.5">
          <Database className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          {connected ? t('app.dbConnected') : t('app.dbUnavailable')}
        </span>
        <span className="hidden items-center gap-1 text-slate-400 sm:inline-flex">
          <ShieldCheck className="h-3 w-3" />
          © {APP_META.copyrightYear} {APP_META.developer}
        </span>
      </div>
      <span className="font-medium text-slate-600 dark:text-slate-300">
        {APP_META.name} v{version}
      </span>
    </footer>
  );
}
