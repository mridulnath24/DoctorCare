import { describe, expect, it } from 'vitest';
import { buildCsv, getMedicineCsvTemplate, mapMedicineCsv, parseCsvRows } from '../../src/shared/utils/csv';
import { createMedicineSchema } from '../../src/shared/validation/medicine';

describe('CSV utility (UTF-8 / Bangla)', () => {
  it('parses quoted commas, escaped quotes, and Bangla text', () => {
    const csv = '\uFEFFbrand_name,bangla_brand_name,default_instructions\r\n"TestMed","টেস্টমেড","1 tab, ""after"" meal"\r\n';
    const rows = parseCsvRows(csv);
    expect(rows.length).toBe(2);
    expect(rows[1][1]).toBe('টেস্টমেড');
    expect(rows[1][2]).toBe('1 tab, "after" meal');
  });

  it('detects missing required brand_name column', () => {
    const res = mapMedicineCsv('generic_name,strength\nTestGeneric,500mg\n');
    expect(res.missingBrandColumn).toBe(true);
  });

  it('generates UTF-8 BOM CSV template and serialized rows', () => {
    const template = getMedicineCsvTemplate();
    expect(template.startsWith('\uFEFFbrand_name,')).toBe(true);

    const exported = buildCsv(['brand_name', 'bangla_brand_name'], [['MedA', 'মেড-এ']]);
    expect(exported.startsWith('\uFEFF')).toBe(true);
    expect(exported).toContain('মেড-এ');
  });
});

describe('createMedicineSchema', () => {
  it('rejects empty brand name', () => {
    expect(createMedicineSchema.safeParse({ brandName: '   ' }).success).toBe(false);
  });
});
