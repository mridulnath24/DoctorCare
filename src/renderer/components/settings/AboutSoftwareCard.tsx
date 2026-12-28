import { Code2, Info, Mail, Phone, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { APP_META, getAppVersion } from '@shared/appMeta';
import { Badge } from '../ui/Badge';

export function AboutSoftwareCard() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const version = getAppVersion();

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400">
            <Info className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {isBn ? 'সফটওয়্যার ও মালিকানা তথ্য' : 'About & Software Ownership'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isBn
                ? 'অফলাইন-ফার্স্ট চেম্বার ম্যানেজমেন্ট ও প্রেসক্রিপশন ডেস্কটপ সফটওয়্যার'
                : 'Offline-first chamber management & prescription desktop software'}
            </p>
          </div>
        </div>
        <Badge variant="brand">v{version}</Badge>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700/80 dark:bg-slate-800/50">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Code2 className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
            {isBn ? 'ডেভেলপার ও স্বত্বাধিকারী' : 'Developer & Owner'}
          </div>
          <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
            {APP_META.developer}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700/80 dark:bg-slate-800/50">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            {isBn ? 'সফটওয়্যার সংস্করণ' : 'Software Version'}
          </div>
          <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
            {APP_META.name} v{version}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700/80 dark:bg-slate-800/50">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Mail className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
            {isBn ? 'ইমেইল' : 'Email'}
          </div>
          <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
            {APP_META.email}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700/80 dark:bg-slate-800/50">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Phone className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            {isBn ? 'ফোন' : 'Phone'}
          </div>
          <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
            {APP_META.phone}
          </p>
        </div>
      </div>

      <p className="mt-4 text-[11px] text-slate-500 dark:text-slate-400">
        © {APP_META.copyrightYear} {APP_META.developer}.{' '}
        {isBn ? 'সর্বস্বত্ব সংরক্ষিত।' : 'All rights reserved.'}
      </p>
    </section>
  );
}
