import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createDatabase } from '../../src/main/db/client';
import { MedicineRepository } from '../../src/main/db/repositories/medicineRepository';
import { PatientRepository } from '../../src/main/db/repositories/patientRepository';
import { buildCsv } from '../../src/shared/utils/csv';

describe('MedicineRepository (Phase 4 SQLite integration)', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
    }
  });

  it('supports CRUD, search, facets, favorites, recently used, duplicate warnings, Bangla CSV import/export, partial error reporting, and offline persistence', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doctorcare-meds-'));
    tempDirs.push(dir);
    const dbPath = path.join(dir, 'chamber.sqlite');

    let ctx = createDatabase(dbPath);
    let medRepo = new MedicineRepository(ctx.db);
    const patientRepo = new PatientRepository(ctx.db);

    // Ensure Phase 2 patients still work cleanly alongside Phase 4
    const p = patientRepo.create({
      fullName: 'Regression Check Patient',
      banglaName: null,
      dateOfBirth: null,
      ageYears: 30,
      gender: 'male',
      phone: '01799000001',
      altPhone: null,
      address: null,
      bloodGroup: null,
      emergencyContact: null,
      knownAllergies: null,
      chronicConditions: null,
      notes: null,
    });
    expect(p.patientCode).toMatch(/^DC-\d{4}-00001$/);

    // Create custom medicines
    const m1 = medRepo.create({
      brandName: 'TestBrand Alpha',
      banglaBrandName: 'টেস্ট আলফা',
      genericName: 'Generic One',
      strength: '500 mg',
      dosageForm: 'Tablet',
      manufacturer: 'Pharma Test A',
      category: 'Analgesic',
      route: 'Oral',
      packSize: '10x10',
      source: 'custom',
      verificationStatus: 'doctor_verified',
    });

    // Duplicate detection (same brand + strength + form)
    const dups = medRepo.checkDuplicates({
      brandName: 'testbrand alpha',
      strength: '500 mg',
      dosageForm: 'Tablet',
    });
    expect(dups.length).toBe(1);
    expect(dups[0].id).toBe(m1.id);

    // Favorites & recently used
    medRepo.toggleFavorite(m1.id, true);
    expect(medRepo.list({ favoritesOnly: true }).total).toBe(1);
    medRepo.recordUsage(m1.id);
    expect(medRepo.listRecentlyUsed(5)[0].id).toBe(m1.id);

    // Facets
    const facets = medRepo.getFilterFacets();
    expect(facets.dosageForms).toContain('Tablet');
    expect(facets.manufacturers).toContain('Pharma Test A');
    expect(facets.categories).toContain('Analgesic');

    // CSV preview + partial import with Bangla + duplicate + invalid row
    const csv = buildCsv(
      ['brand_name', 'bangla_brand_name', 'generic_name', 'strength', 'dosage_form', 'manufacturer'],
      [
        ['TestBrand Alpha', 'টেস্ট আলফা', 'Generic One', '500 mg', 'Tablet', 'Pharma Test A'], // duplicate
        ['TestBrand Beta', 'টেস্ট বিটা', 'Generic Two', '200 mg', 'Capsule', 'Pharma Test B'], // valid
        ['', 'খালি নাম', 'Invalid Row', '10 mg', 'Syrup', 'Pharma Test C'], // invalid (missing brand_name)
      ]
    );

    const preview = medRepo.previewCsvImport(csv);
    expect(preview.totalRows).toBe(3);
    expect(preview.validCount).toBe(1);
    expect(preview.duplicateCount).toBe(1);
    expect(preview.errorCount).toBe(1);

    const imported = medRepo.importCsv({
      csvText: csv,
      sourceName: 'Synthetic Import List',
      skipDuplicates: true,
    });
    expect(imported.importedCount).toBe(1);
    expect(imported.skippedDuplicates).toBe(1);
    expect(imported.errorCount).toBe(1);

    // Search Bangla imported medicine and verify source labeling
    const foundBn = medRepo.list({ search: 'টেস্ট বিটা' });
    expect(foundBn.total).toBe(1);
    expect(foundBn.items[0].source).toBe('imported');
    expect(foundBn.items[0].sourceName).toBe('Synthetic Import List');
    expect(foundBn.items[0].verificationStatus).toBe('imported_unverified');

    // Export CSV scopes
    expect(medRepo.exportCsv('all')).toContain('TestBrand Beta');
    expect(medRepo.exportCsv('custom')).not.toContain('TestBrand Beta');
    expect(medRepo.exportCsv('favorites')).toContain('TestBrand Alpha');

    // Archive & restore
    medRepo.setArchived(m1.id, true);
    expect(medRepo.list({ includeArchived: false }).total).toBe(1);
    expect(medRepo.list({ includeArchived: true }).total).toBe(2);
    medRepo.setArchived(m1.id, false);
    expect(medRepo.list({ includeArchived: false }).total).toBe(2);

    // Offline close/reopen persistence
    ctx.close();
    ctx = createDatabase(dbPath);
    medRepo = new MedicineRepository(ctx.db);
    expect(medRepo.list({ includeArchived: false }).total).toBe(2);
    expect(medRepo.list({ favoritesOnly: true }).total).toBe(1);
    ctx.close();
  });
});
