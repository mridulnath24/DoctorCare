import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, Lock, KeyRound } from 'lucide-react';
import type { SecurityStatus } from '@shared/types';
import { doctorCareApi } from '../../services/api';
import { useAppStore } from '../../store/appStore';

interface SecuritySettingsCardProps {
  onStatusChanged?: (status: SecurityStatus) => void;
  onLockNow?: () => void;
}

export function SecuritySettingsCard({ onStatusChanged, onLockNow }: SecuritySettingsCardProps) {
  const { t } = useTranslation();
  const { addToast } = useAppStore();

  const [status, setStatus] = useState<SecurityStatus>({
    enabled: false,
    hasPin: false,
    autoLockMinutes: 0,
  });
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [disablePinInput, setDisablePinInput] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await doctorCareApi.getSecurityStatus();
      setStatus(s);
      onStatusChanged?.(s);
    } catch {
      // ignore
    }
  }, [onStatusChanged]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSetPin = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,8}$/.test(newPin)) {
      addToast('error', t('security.errors.pinFormat'));
      return;
    }
    if (newPin !== confirmPin) {
      addToast('error', t('security.errors.pinMismatch'));
      return;
    }
    setBusy(true);
    try {
      const updated = await doctorCareApi.setSecurityPin(newPin, status.enabled ? currentPin : null);
      setStatus(updated);
      onStatusChanged?.(updated);
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      addToast('success', t('security.messages.pinSaved'));
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('security.errors.wrongPin'));
    } finally {
      setBusy(false);
    }
  };

  const handleDisablePin = async () => {
    if (!/^\d{4,8}$/.test(disablePinInput)) {
      addToast('error', t('security.errors.pinFormat'));
      return;
    }
    setBusy(true);
    try {
      const updated = await doctorCareApi.disableSecurityPin(disablePinInput);
      setStatus(updated);
      onStatusChanged?.(updated);
      setDisablePinInput('');
      addToast('success', t('security.messages.pinDisabled'));
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('security.errors.wrongPin'));
    } finally {
      setBusy(false);
    }
  };

  const handleAutoLockChange = async (mins: number) => {
    try {
      const updated = await doctorCareApi.setSecurityAutoLock(mins);
      setStatus(updated);
      onStatusChanged?.(updated);
      addToast('success', t('security.messages.autoLockSaved'));
    } catch {
      addToast('error', 'Failed to update auto-lock timeout.');
    }
  };

  const inputClass =
    'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <ShieldCheck className="h-4 w-4 text-brand-600" />
            {t('security.settings.title')}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {t('security.settings.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              status.enabled
                ? 'bg-teal-50 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            {status.enabled ? t('security.settings.enabled') : t('security.settings.disabled')}
          </span>
          {status.enabled && onLockNow && (
            <button
              type="button"
              onClick={onLockNow}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Lock className="h-3.5 w-3.5" />
              {t('security.settings.lockNow')}
            </button>
          )}
        </div>
      </div>

      <form onSubmit={(e) => void handleSetPin(e)} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {status.enabled && (
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('security.settings.currentPin')}
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              className={inputClass}
              required
            />
          </div>
        )}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            {status.enabled ? t('security.settings.newPin') : t('security.settings.setPin')}
          </label>
          <input
            type="password"
            inputMode="numeric"
            maxLength={8}
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
            placeholder="4–8 digits"
            className={inputClass}
            required
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            {t('security.settings.confirmPin')}
          </label>
          <input
            type="password"
            inputMode="numeric"
            maxLength={8}
            value={confirmPin}
            onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
            placeholder="4–8 digits"
            className={inputClass}
            required
          />
        </div>
        <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>{t('security.settings.autoLock')}:</span>
            <select
              value={status.autoLockMinutes}
              onChange={(e) => void handleAutoLockChange(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value={0}>{t('security.settings.never')}</option>
              <option value={5}>5 min</option>
              <option value={15}>15 min</option>
              <option value={30}>30 min</option>
              <option value={60}>60 min</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {status.enabled ? t('security.settings.changePinBtn') : t('security.settings.enableBtn')}
          </button>
        </div>
      </form>

      {status.enabled && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          <input
            type="password"
            inputMode="numeric"
            maxLength={8}
            value={disablePinInput}
            onChange={(e) => setDisablePinInput(e.target.value.replace(/\D/g, ''))}
            placeholder={t('security.settings.currentPin')}
            className="w-40 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="button"
            disabled={busy || disablePinInput.length < 4}
            onClick={() => void handleDisablePin()}
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
          >
            {t('security.settings.disableBtn')}
          </button>
        </div>
      )}

      <p className="mt-3 text-[11px] text-slate-400">
        {t('security.settings.encryptionNote')}
      </p>
    </div>
  );
}
