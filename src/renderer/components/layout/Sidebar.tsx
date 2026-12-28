import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Users,
  Stethoscope,
  FileText,
  Pill,
  CalendarDays,
  BarChart3,
  DatabaseBackup,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  HeartPulse,
  ClipboardList,
} from 'lucide-react';
import clsx from 'clsx';
import { useAppStore } from '../../store/appStore';

const NAV_ITEMS = [
  { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, end: true },
  { to: '/patients', labelKey: 'nav.patients', icon: Users },
  { to: '/consultations/new', labelKey: 'nav.newConsultation', icon: Stethoscope },
  { to: '/consultations', labelKey: 'nav.consultationHistory', icon: ClipboardList, end: true },
  { to: '/prescriptions', labelKey: 'nav.prescriptions', icon: FileText },
  { to: '/medicines', labelKey: 'nav.medicines', icon: Pill },
  { to: '/appointments', labelKey: 'nav.appointments', icon: CalendarDays },
  { to: '/reports', labelKey: 'nav.reports', icon: BarChart3 },
  { to: '/backup', labelKey: 'nav.backup', icon: DatabaseBackup },
  { to: '/settings', labelKey: 'nav.settings', icon: Settings },
];

export function Sidebar() {
  const { t } = useTranslation();
  const { sidebarCollapsed, toggleSidebar } = useAppStore();

  return (
    <aside
      className={clsx(
        'flex h-full shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 dark:border-slate-800 dark:bg-slate-900',
        sidebarCollapsed ? 'w-[72px]' : 'w-60'
      )}
    >
      <div
        className={clsx(
          'flex h-16 items-center border-b border-slate-200 dark:border-slate-800',
          sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        {sidebarCollapsed ? (
          <button
            type="button"
            onClick={toggleSidebar}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="group flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm transition-colors hover:bg-brand-700"
          >
            <HeartPulse className="h-5 w-5 group-hover:hidden" />
            <PanelLeftOpen className="hidden h-4 w-4 group-hover:block" />
          </button>
        ) : (
          <>
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
                <HeartPulse className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                  {t('app.name')}
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {t('app.subtitle')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleSidebar}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map(({ to, labelKey, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={sidebarCollapsed ? t(labelKey) : undefined}
            className={({ isActive }) =>
              clsx(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100',
                sidebarCollapsed && 'justify-center px-2'
              )
            }
          >
            <Icon className="h-[18px] w-[18px] shrink-0" />
            {!sidebarCollapsed && <span className="truncate">{t(labelKey)}</span>}
          </NavLink>
        ))}
      </nav>

      {!sidebarCollapsed && (
        <div className="border-t border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs text-teal-700 dark:text-teal-400">
            <span className="h-2 w-2 rounded-full bg-teal-500" />
            <span>{t('app.offlineReady')}</span>
          </div>
        </div>
      )}
    </aside>
  );
}
