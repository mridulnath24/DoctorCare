import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { StatusBar } from './StatusBar';
import { ToastNotification } from '../ui/ToastNotification';

export function AppLayout() {
  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900 print:h-auto print:overflow-visible print:bg-white dark:bg-slate-950 dark:text-slate-100">
      <div className="no-print flex">
        <Sidebar />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="no-print">
          <Header />
        </div>
        <main className="flex-1 overflow-y-auto px-6 py-6 print:overflow-visible print:p-0">
          <div className="mx-auto max-w-6xl print:max-w-none">
            <Outlet />
          </div>
        </main>
        <div className="no-print">
          <StatusBar />
        </div>
      </div>
      <div className="no-print">
        <ToastNotification />
      </div>
    </div>
  );
}
