export const MEDICINE_CSV_HEADERS = [
  'brand_name',
  'bangla_brand_name',
  'generic_name',
  'strength',
  'dosage_form',
  'manufacturer',
  'category',
  'route',
  'pack_size',
  'default_instructions',
] as const;

export type MedicineCsvHeader = (typeof MEDICINE_CSV_HEADERS)[number];

const HEADER_ALIASES: Record<string, MedicineCsvHeader> = {
  brand_name: 'brand_name',
  'brand name': 'brand_name',
  brand: 'brand_name',
  bangla_brand_name: 'bangla_brand_name',
  'bangla brand name': 'bangla_brand_name',
  'bangla name': 'bangla_brand_name',
  generic_name: 'generic_name',
  'generic name': 'generic_name',
  generic: 'generic_name',
  strength: 'strength',
  dosage_form: 'dosage_form',
  'dosage form': 'dosage_form',
  form: 'dosage_form',
  manufacturer: 'manufacturer',
  company: 'manufacturer',
  category: 'category',
  'therapeutic category': 'category',
  route: 'route',
  pack_size: 'pack_size',
  'pack size': 'pack_size',
  default_instructions: 'default_instructions',
  'default instructions': 'default_instructions',
  instructions: 'default_instructions',
};

function normalizeHeader(raw: string): MedicineCsvHeader | null {
  const key = raw.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/\s+/g, ' ');
  return HEADER_ALIASES[key] ?? null;
}

/**
 * RFC-4180 compliant CSV parser supporting UTF-8/Bangla, quoted fields, and escaped quotes.
 */
export function parseCsvRows(csvText: string): string[][] {
  const input = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

export function mapMedicineCsv(csvText: string): {
  missingBrandColumn: boolean;
  records: { rowNumber: number; data: Record<string, string> }[];
} {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) {
    return { missingBrandColumn: true, records: [] };
  }

  const headerRow = rows[0];
  const columnMap = headerRow.map((h) => normalizeHeader(h));
  if (!columnMap.includes('brand_name')) {
    return { missingBrandColumn: true, records: [] };
  }

  const records: { rowNumber: number; data: Record<string, string> }[] = [];
  for (let r = 1; r < rows.length; r++) {
    const rawRow = rows[r];
    const data: Record<string, string> = {};
    for (let c = 0; c < columnMap.length; c++) {
      const key = columnMap[c];
      if (key) {
        data[key] = (rawRow[c] ?? '').trim();
      }
    }
    records.push({ rowNumber: r + 1, data });
  }

  return { missingBrandColumn: false, records };
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates a UTF-8 BOM CSV string so Excel on Windows renders Bangla characters cleanly.
 */
export function buildCsv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return '\uFEFF' + [headerLine, ...dataLines].join('\r\n') + '\r\n';
}

export function getMedicineCsvTemplate(): string {
  return buildCsv([...MEDICINE_CSV_HEADERS], []);
}
