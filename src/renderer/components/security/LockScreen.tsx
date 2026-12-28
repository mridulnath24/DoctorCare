import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock, HeartPulse, ShieldCheck } from 'lucide-react';
import { doctorCareApi } from '../../services/api';

interface LockScreenProps {
  onUnlocked: () => void;
}

export function LockScreen({ onUnlocked }: LockScreenProps) {
  const { t } = useTranslation();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,8}$/.test(pin.trim())) {
      setError(t('security.errors.pinFormat'));
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const res = await doctorCareApi.verifySecurityPin(pin.trim());
      if (res.valid) {
        setPin('');
        onUnlocked();
      } else {
        setError(t('security.errors.wrongPin'));
        setPin('');
      }
    } catch {
      setError(t('security.errors.wrongPin'));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-100/95 p-4 backdrop-blur-md dark:bg-slate-950/95">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-600/20 dark:text-brand-400">
          <HeartPulse className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
          DoctorCare
        </h1>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <Lock className="h-3.5 w-3.5" />
          {t('security.lockScreen.subtitle')}
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            maxLength={8}
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, ''));
              setError(null);
            }}
            placeholder={t('security.lockScreen.placeholder')}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-center font-mono text-xl tracking-[0.45em] text-slate-900 placeholder:text-xs placeholder:tracking-normal placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
          />

          {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={checking || pin.length < 4}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {checking ? t('common.loading') : t('security.lockScreen.unlock')}
          </button>
        </form>

        <p className="mt-5 text-[11px] text-slate-400 dark:text-slate-500">
          {t('security.lockScreen.footer')}
        </p>
      </div>
    </div>
  );
}
