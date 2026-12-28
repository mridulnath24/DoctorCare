import { useEffect, useState } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { useAppStore } from './store/appStore';
import { getBanglaFontCssStack } from '@shared/fonts';
import { doctorCareApi, isDesktopBridgeAvailable } from './services/api';
import { AppLayout } from './components/layout/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { PatientsPage } from './pages/PatientsPage';
import { PatientDetailPage } from './pages/PatientDetailPage';
import { SettingsPage } from './pages/SettingsPage';
import { ConsultationEditorPage } from './pages/ConsultationEditorPage';
import { ConsultationHistoryPage } from './pages/ConsultationHistoryPage';
import { ConsultationDetailPage } from './pages/ConsultationDetailPage';
import { MedicinesPage } from './pages/MedicinesPage';
import { PrescriptionsPage } from './pages/PrescriptionsPage';
import { PrescriptionEditorPage } from './pages/PrescriptionEditorPage';
import { PrescriptionPreviewPage } from './pages/PrescriptionPreviewPage';
import { BackupPage } from './pages/BackupPage';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { ReportsPage } from './pages/ReportsPage';
import { LockScreen } from './components/security/LockScreen';

export default function App() {
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const banglaFont = useAppStore((s) => s.banglaFont);
  const setBanglaFont = useAppStore((s) => s.setBanglaFont);
  const [locked, setLocked] = useState(false);
  const [lockEnabled, setLockEnabled] = useState(false);
  const [autoLockMinutes, setAutoLockMinutes] = useState(0);

  // Load persisted SQLite application settings on startup
  useEffect(() => {
    if (!isDesktopBridgeAvailable()) return;
    let active = true;
    doctorCareApi
      .getSettings()
      .then((bundle) => {
        if (!active) return;
        setLanguage(bundle.appSettings.language);
        const hour = new Date().getHours();
        const autoTheme = hour >= 18 || hour < 6 ? 'dark' : 'light';
        setTheme(autoTheme);
        if (bundle.appSettings.banglaFont) setBanglaFont(bundle.appSettings.banglaFont);
      })
      .catch(() => {
        // Keep defaults gracefully if settings cannot be loaded
      });
    doctorCareApi
      .getSecurityStatus()
      .then((sec) => {
        if (!active) return;
        setLockEnabled(sec.enabled);
        setAutoLockMinutes(sec.autoLockMinutes);
        if (sec.enabled) {
          setLocked(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [setLanguage, setTheme, setBanglaFont]);

  // Automatically switch light (06:00-17:59) / dark (18:00-05:59) by local PC time
  useEffect(() => {
    const syncByLocalTime = () => {
      const hour = new Date().getHours();
      const targetTheme = hour >= 18 || hour < 6 ? 'dark' : 'light';
      setTheme(targetTheme);
    };
    const interval = setInterval(syncByLocalTime, 60 * 1000);
    return () => clearInterval(interval);
  }, [setTheme]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.setProperty('--dc-font-family', getBanglaFontCssStack(banglaFont));
  }, [banglaFont]);

  // Idle auto-lock timer
  useEffect(() => {
    if (!lockEnabled || autoLockMinutes <= 0 || locked) return;
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setLocked(true), autoLockMinutes * 60 * 1000);
    };
    reset();
    const events: Array<keyof WindowEventMap> = ['mousemove', 'keydown', 'click'];
    events.forEach((ev) => window.addEventListener(ev, reset));
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [lockEnabled, autoLockMinutes, locked]);

  useEffect(() => {
    const onSecurityChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ enabled?: boolean; autoLockMinutes?: number; lockNow?: boolean }>).detail;
      if (!detail) return;
      if (typeof detail.enabled === 'boolean') setLockEnabled(detail.enabled);
      if (typeof detail.autoLockMinutes === 'number') setAutoLockMinutes(detail.autoLockMinutes);
      if (detail.lockNow) setLocked(true);
    };
    window.addEventListener('dc-security-change', onSecurityChange);
    return () => window.removeEventListener('dc-security-change', onSecurityChange);
  }, []);

  return (
    <HashRouter>
      {locked && <LockScreen onUnlocked={() => setLocked(false)} />}
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/patients" element={<PatientsPage />} />
          <Route path="/patients/:id" element={<PatientDetailPage />} />
          <Route path="/consultations" element={<ConsultationHistoryPage />} />
          <Route path="/consultations/new" element={<ConsultationEditorPage />} />
          <Route path="/consultations/:id" element={<ConsultationDetailPage />} />
          <Route path="/consultations/:id/edit" element={<ConsultationEditorPage />} />
          <Route path="/prescriptions" element={<PrescriptionsPage />} />
          <Route path="/prescriptions/new" element={<PrescriptionEditorPage />} />
          <Route path="/prescriptions/:id/edit" element={<PrescriptionEditorPage />} />
          <Route path="/prescriptions/:id/preview" element={<PrescriptionPreviewPage />} />
          <Route path="/medicines" element={<MedicinesPage />} />
          <Route path="/appointments" element={<AppointmentsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/backup" element={<BackupPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
