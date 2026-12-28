export type BanglaFontFamily =
  | 'noto-sans'
  | 'hind-siliguri'
  | 'kalpurush'
  | 'noto-serif';

export interface BanglaFontOption {
  value: BanglaFontFamily;
  label: string;
  labelBn: string;
  cssStack: string;
}

export const BANGLA_FONT_OPTIONS: BanglaFontOption[] = [
  {
    value: 'noto-sans',
    label: 'Noto Sans Bengali (Default)',
    labelBn: 'Noto Sans Bengali (ডিফল্ট)',
    cssStack: "'Noto Sans Bengali', Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
  },
  {
    value: 'hind-siliguri',
    label: 'Hind Siliguri (Modern UI)',
    labelBn: 'Hind Siliguri (আধুনিক UI)',
    cssStack: "'Hind Siliguri', 'Noto Sans Bengali', Inter, system-ui, sans-serif",
  },
  {
    value: 'kalpurush',
    label: 'Kalpurush / SolaimanLipi (Classic Print)',
    labelBn: 'Kalpurush / SolaimanLipi (ক্লাসিক প্রিন্ট)',
    cssStack: "'Kalpurush', 'SolaimanLipi', 'Noto Sans Bengali', Inter, system-ui, sans-serif",
  },
  {
    value: 'noto-serif',
    label: 'Noto Serif Bengali (Traditional Print)',
    labelBn: 'Noto Serif Bengali (ট্র্যাডিশনাল প্রিন্ট)',
    cssStack: "'Noto Serif Bengali', 'Noto Sans Bengali', Georgia, serif",
  },
];

export function normalizeBanglaFont(value: string | null | undefined): BanglaFontFamily {
  if (
    value === 'hind-siliguri' ||
    value === 'kalpurush' ||
    value === 'noto-serif' ||
    value === 'noto-sans'
  ) {
    return value;
  }
  return 'noto-sans';
}

export function getBanglaFontCssStack(font: string | null | undefined): string {
  const key = normalizeBanglaFont(font);
  return (
    BANGLA_FONT_OPTIONS.find((opt) => opt.value === key)?.cssStack ??
    BANGLA_FONT_OPTIONS[0].cssStack
  );
}
