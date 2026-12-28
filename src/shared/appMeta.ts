export const APP_META = {
  name: 'DoctorCare',
  developer: 'Mridul Debnath',
  email: 'mridulnath794@gmail.com',
  phone: '01784907848',
  copyrightYear: 2026,
} as const;

export function getAppVersion(): string {
  const g = globalThis as { __APP_VERSION__?: string };
  return typeof g.__APP_VERSION__ === 'string' && g.__APP_VERSION__.length > 0
    ? g.__APP_VERSION__
    : '1.0.0';
}
