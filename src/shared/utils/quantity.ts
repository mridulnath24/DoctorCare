const BN_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const EN_TO_BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toAsciiDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => BN_DIGITS[d] ?? d);
}

export function toBanglaDigits(num: number | string): string {
  return String(num).replace(/\d/g, (d) => EN_TO_BN_DIGITS[Number(d)] ?? d);
}

/**
 * Estimates total units to buy from a dosage schedule (e.g. "1+0+1" x "7 days" -> 14).
 * Returns explicitQuantity if provided. Returns null if schedule cannot be parsed safely.
 */
export function computeTotalQuantity(
  frequency: string | null | undefined,
  duration: string | null | undefined,
  explicitQuantity: string | null | undefined
): string | null {
  const manual = explicitQuantity?.trim();
  if (manual) return manual;

  if (!frequency || !duration) return null;

  const freqAscii = toAsciiDigits(frequency);
  const plusMatch = freqAscii.match(/(\d+(?:\.\d+)?)\s*\+\s*(\d+(?:\.\d+)?)\s*\+\s*(\d+(?:\.\d+)?)/);
  if (!plusMatch) return null;

  const perDay = Number(plusMatch[1]) + Number(plusMatch[2]) + Number(plusMatch[3]);
  if (!Number.isFinite(perDay) || perDay <= 0) return null;

  const durAscii = toAsciiDigits(duration).toLowerCase();
  const numMatch = durAscii.match(/(\d+(?:\.\d+)?)/);
  if (!numMatch) return null;
  const count = Number(numMatch[1]);
  if (!Number.isFinite(count) || count <= 0) return null;

  let days = count;
  if (durAscii.includes('month') || durAscii.includes('মাস')) {
    days = count * 30;
  } else if (durAscii.includes('week') || durAscii.includes('সপ্তাহ')) {
    days = count * 7;
  } else if (!durAscii.includes('day') && !durAscii.includes('দিন')) {
    // Plain number like "15" assumes days
    days = count;
  }

  const total = Math.ceil(perDay * days);
  return total > 0 && total <= 1000 ? String(total) : null;
}

export function formatTotalQuantityLabel(
  qty: string | null,
  language: 'en' | 'bn'
): string | null {
  if (!qty) return null;
  if (language === 'bn') {
    const bnQty = toBanglaDigits(qty);
    return /টি|টা|পাতা|বোতল|ভায়াল/.test(bnQty) ? `মোট কিনবেন: ${bnQty}` : `মোট কিনবেন: ${bnQty}টি`;
  }
  return `Total Qty: ${qty}`;
}
