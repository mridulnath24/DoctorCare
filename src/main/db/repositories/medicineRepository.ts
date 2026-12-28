import { and, asc, desc, eq, isNotNull, like, ne, or, sql } from 'drizzle-orm';
import { medicines, syncQueue } from '../../../../database/schema';
import type {
  DuplicateMedicineMatch,
  MedicineCsvImportResult,
  MedicineCsvPreviewResult,
  MedicineCsvPreviewRow,
  MedicineFilterFacets,
  MedicineRecord,
} from '../../../shared/types';
import {
  buildCsv,
  getMedicineCsvTemplate,
  mapMedicineCsv,
  MEDICINE_CSV_HEADERS,
} from '../../../shared/utils/csv';
import {
  createMedicineSchema,
  type CheckMedicineDuplicatesInput,
  type CreateMedicineInput,
  type CsvImportInput,
  type ListMedicinesInput,
  type UpdateMedicineInput,
} from '../../../shared/validation/medicine';
import type { DoctorCareDatabase } from '../client';
import { recordAuditEvent } from './auditRepository';

function norm(value?: string | null): string {
  return (value ?? '').trim().toLowerCase();
}

export class MedicineRepository {
  constructor(private readonly db: DoctorCareDatabase) {}

  list(input: Partial<ListMedicinesInput>): { items: MedicineRecord[]; total: number } {
    const conditions = [];

    if (!input.includeArchived) {
      conditions.push(eq(medicines.isArchived, false));
    }

    if (input.favoritesOnly) {
      conditions.push(eq(medicines.isFavorite, true));
    }

    if (input.source && input.source !== 'all') {
      conditions.push(eq(medicines.source, input.source));
    }

    if (input.dosageForm && input.dosageForm !== 'all') {
      conditions.push(eq(medicines.dosageForm, input.dosageForm));
    }

    if (input.manufacturer && input.manufacturer !== 'all') {
      conditions.push(eq(medicines.manufacturer, input.manufacturer));
    }

    if (input.category && input.category !== 'all') {
      conditions.push(eq(medicines.category, input.category));
    }

    if (input.search) {
      const pattern = `%${input.search}%`;
      conditions.push(
        or(
          like(medicines.brandName, pattern),
          like(medicines.banglaBrandName, pattern),
          like(medicines.genericName, pattern),
          like(medicines.strength, pattern),
          like(medicines.manufacturer, pattern)
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const totalRow = this.db
      .select({ count: sql<number>`count(*)` })
      .from(medicines)
      .where(whereClause)
      .get();

    const orderBy =
      input.sortBy === 'recent_used'
        ? [desc(medicines.lastUsedAt), desc(medicines.usageCount), asc(medicines.brandName)]
        : input.sortBy === 'favorite'
          ? [desc(medicines.isFavorite), asc(medicines.brandName)]
          : input.sortBy === 'updated'
            ? [desc(medicines.updatedAt)]
            : [asc(medicines.brandName)];

    const items = this.db
      .select()
      .from(medicines)
      .where(whereClause)
      .orderBy(...orderBy)
      .limit(input.limit ?? 200)
      .offset(input.offset ?? 0)
      .all();

    return { items, total: Number(totalRow?.count ?? 0) };
  }

  getById(id: number): MedicineRecord | null {
    return this.db.select().from(medicines).where(eq(medicines.id, id)).get() ?? null;
  }

  getFilterFacets(): MedicineFilterFacets {
    const rows = this.db
      .select({
        dosageForm: medicines.dosageForm,
        manufacturer: medicines.manufacturer,
        category: medicines.category,
      })
      .from(medicines)
      .where(eq(medicines.isArchived, false))
      .all();

    const dosageForms = new Set<string>();
    const manufacturers = new Set<string>();
    const categories = new Set<string>();

    for (const r of rows) {
      if (r.dosageForm) dosageForms.add(r.dosageForm);
      if (r.manufacturer) manufacturers.add(r.manufacturer);
      if (r.category) categories.add(r.category);
    }

    return {
      dosageForms: Array.from(dosageForms).sort((a, b) => a.localeCompare(b)),
      manufacturers: Array.from(manufacturers).sort((a, b) => a.localeCompare(b)),
      categories: Array.from(categories).sort((a, b) => a.localeCompare(b)),
    };
  }

  listRecentlyUsed(limit = 10): MedicineRecord[] {
    return this.db
      .select()
      .from(medicines)
      .where(and(eq(medicines.isArchived, false), isNotNull(medicines.lastUsedAt)))
      .orderBy(desc(medicines.lastUsedAt), desc(medicines.usageCount))
      .limit(limit)
      .all();
  }

  /** Hook prepared for Phase 5 Prescription Builder to track recently used medicines. */
  recordUsage(id: number): void {
    const now = new Date().toISOString();
    this.db
      .update(medicines)
      .set({
        usageCount: sql`${medicines.usageCount} + 1`,
        lastUsedAt: now,
        updatedAt: now,
      })
      .where(eq(medicines.id, id))
      .run();
  }

  checkDuplicates(input: CheckMedicineDuplicatesInput): DuplicateMedicineMatch[] {
    const targetBrand = norm(input.brandName);
    if (!targetBrand) return [];

    const targetStrength = norm(input.strength);
    const targetForm = norm(input.dosageForm);

    const rows = this.db
      .select()
      .from(medicines)
      .where(input.excludeId ? ne(medicines.id, input.excludeId) : undefined)
      .all();

    const matches: DuplicateMedicineMatch[] = [];
    for (const r of rows) {
      const sameBrand = norm(r.brandName) === targetBrand;
      if (!sameBrand) continue;

      const sameStrength = !targetStrength || !r.strength || norm(r.strength) === targetStrength;
      const sameForm = !targetForm || !r.dosageForm || norm(r.dosageForm) === targetForm;

      if (sameStrength && sameForm) {
        matches.push({
          id: r.id,
          brandName: r.brandName,
          banglaBrandName: r.banglaBrandName,
          genericName: r.genericName,
          strength: r.strength,
          dosageForm: r.dosageForm,
          manufacturer: r.manufacturer,
          isArchived: r.isArchived,
        });
      }
    }

    return matches.slice(0, 5);
  }

  create(input: CreateMedicineInput): MedicineRecord {
    const now = new Date().toISOString();
    const parsed = createMedicineSchema.parse(input);

    return this.db.transaction((tx) => {
      const inserted = tx
        .insert(medicines)
        .values({
          brandName: parsed.brandName,
          banglaBrandName: parsed.banglaBrandName ?? null,
          genericName: parsed.genericName ?? null,
          strength: parsed.strength ?? null,
          dosageForm: parsed.dosageForm ?? null,
          manufacturer: parsed.manufacturer ?? null,
          category: parsed.category ?? null,
          route: parsed.route ?? null,
          packSize: parsed.packSize ?? null,
          defaultInstructions: parsed.defaultInstructions ?? null,
          source: parsed.source,
          sourceName: parsed.sourceName ?? null,
          verificationStatus: parsed.verificationStatus,
          isFavorite: parsed.isFavorite,
          usageCount: 0,
          lastUsedAt: null,
          isArchived: false,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
        })
        .returning()
        .get();

      tx.insert(syncQueue)
        .values({
          entityType: 'medicine',
          entityId: String(inserted.id),
          operation: 'create',
          payloadVersion: 1,
          status: 'pending',
          attempts: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      recordAuditEvent(tx as unknown as DoctorCareDatabase, {
        action: 'medicine.create',
        entityType: 'medicine',
        entityId: inserted.id,
        metadata: { source: inserted.source, verificationStatus: inserted.verificationStatus },
      });

      return inserted;
    });
  }

  update(input: UpdateMedicineInput): MedicineRecord | null {
    const now = new Date().toISOString();

    return this.db.transaction((tx) => {
      const existing = tx.select().from(medicines).where(eq(medicines.id, input.id)).get();
      if (!existing) return null;

      const updated = tx
        .update(medicines)
        .set({
          brandName: input.brandName.trim(),
          banglaBrandName:
            input.banglaBrandName !== undefined
              ? input.banglaBrandName || null
              : existing.banglaBrandName,
          genericName:
            input.genericName !== undefined ? input.genericName || null : existing.genericName,
          strength: input.strength !== undefined ? input.strength || null : existing.strength,
          dosageForm:
            input.dosageForm !== undefined ? input.dosageForm || null : existing.dosageForm,
          manufacturer:
            input.manufacturer !== undefined ? input.manufacturer || null : existing.manufacturer,
          category: input.category !== undefined ? input.category || null : existing.category,
          route: input.route !== undefined ? input.route || null : existing.route,
          packSize: input.packSize !== undefined ? input.packSize || null : existing.packSize,
          defaultInstructions:
            input.defaultInstructions !== undefined
              ? input.defaultInstructions || null
              : existing.defaultInstructions,
          source: input.source ?? existing.source,
          sourceName:
            input.sourceName !== undefined ? input.sourceName || null : existing.sourceName,
          verificationStatus: input.verificationStatus ?? existing.verificationStatus,
          isFavorite: input.isFavorite ?? existing.isFavorite,
          updatedAt: now,
        })
        .where(eq(medicines.id, input.id))
        .returning()
        .get();

      tx.insert(syncQueue)
        .values({
          entityType: 'medicine',
          entityId: String(updated.id),
          operation: 'update',
          payloadVersion: 1,
          status: 'pending',
          attempts: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      recordAuditEvent(tx as unknown as DoctorCareDatabase, {
        action: 'medicine.update',
        entityType: 'medicine',
        entityId: updated.id,
      });

      return updated;
    });
  }

  toggleFavorite(id: number, isFavorite: boolean): MedicineRecord | null {
    const now = new Date().toISOString();
    const updated = this.db
      .update(medicines)
      .set({ isFavorite, updatedAt: now })
      .where(eq(medicines.id, id))
      .returning()
      .get();

    if (!updated) return null;

    recordAuditEvent(this.db, {
      action: isFavorite ? 'medicine.favorite.add' : 'medicine.favorite.remove',
      entityType: 'medicine',
      entityId: updated.id,
    });

    return updated;
  }

  setArchived(id: number, archived: boolean): MedicineRecord | null {
    const now = new Date().toISOString();

    return this.db.transaction((tx) => {
      const existing = tx.select().from(medicines).where(eq(medicines.id, id)).get();
      if (!existing) return null;

      const updated = tx
        .update(medicines)
        .set({
          isArchived: archived,
          archivedAt: archived ? now : null,
          updatedAt: now,
        })
        .where(eq(medicines.id, id))
        .returning()
        .get();

      tx.insert(syncQueue)
        .values({
          entityType: 'medicine',
          entityId: String(updated.id),
          operation: archived ? 'archive' : 'update',
          payloadVersion: 1,
          status: 'pending',
          attempts: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      recordAuditEvent(tx as unknown as DoctorCareDatabase, {
        action: archived ? 'medicine.archive' : 'medicine.restore',
        entityType: 'medicine',
        entityId: updated.id,
      });

      return updated;
    });
  }

  previewCsvImport(csvText: string): MedicineCsvPreviewResult {
    const mapped = mapMedicineCsv(csvText);
    if (mapped.missingBrandColumn) {
      return {
        missingBrandColumn: true,
        totalRows: 0,
        validCount: 0,
        duplicateCount: 0,
        errorCount: 1,
        rows: [],
      };
    }

    const existingRows = this.db.select().from(medicines).all();
    const seenKeys = new Set<string>();
    for (const r of existingRows) {
      seenKeys.add(`${norm(r.brandName)}|${norm(r.strength)}|${norm(r.dosageForm)}`);
    }

    const previewRows: MedicineCsvPreviewRow[] = [];
    let validCount = 0;
    let duplicateCount = 0;
    let errorCount = 0;

    for (const rec of mapped.records) {
      const candidate = {
        brandName: rec.data.brand_name ?? '',
        banglaBrandName: rec.data.bangla_brand_name || null,
        genericName: rec.data.generic_name || null,
        strength: rec.data.strength || null,
        dosageForm: rec.data.dosage_form || null,
        manufacturer: rec.data.manufacturer || null,
        category: rec.data.category || null,
        route: rec.data.route || null,
        packSize: rec.data.pack_size || null,
        defaultInstructions: rec.data.default_instructions || null,
        source: 'imported' as const,
        verificationStatus: 'imported_unverified' as const,
      };

      const parsed = createMedicineSchema.safeParse(candidate);
      if (!parsed.success) {
        errorCount++;
        previewRows.push({
          rowNumber: rec.rowNumber,
          ...candidate,
          status: 'error',
          errors: parsed.error.issues.map((i) => `${i.path.join('.') || 'row'}: ${i.message}`),
        });
        continue;
      }

      const key = `${norm(parsed.data.brandName)}|${norm(parsed.data.strength)}|${norm(parsed.data.dosageForm)}`;
      if (seenKeys.has(key)) {
        duplicateCount++;
        previewRows.push({
          rowNumber: rec.rowNumber,
          brandName: parsed.data.brandName,
          banglaBrandName: parsed.data.banglaBrandName ?? null,
          genericName: parsed.data.genericName ?? null,
          strength: parsed.data.strength ?? null,
          dosageForm: parsed.data.dosageForm ?? null,
          manufacturer: parsed.data.manufacturer ?? null,
          category: parsed.data.category ?? null,
          route: parsed.data.route ?? null,
          packSize: parsed.data.packSize ?? null,
          defaultInstructions: parsed.data.defaultInstructions ?? null,
          status: 'duplicate',
          errors: [],
          duplicateInfo: 'Matches existing medicine (brand + strength + form)',
        });
      } else {
        seenKeys.add(key);
        validCount++;
        previewRows.push({
          rowNumber: rec.rowNumber,
          brandName: parsed.data.brandName,
          banglaBrandName: parsed.data.banglaBrandName ?? null,
          genericName: parsed.data.genericName ?? null,
          strength: parsed.data.strength ?? null,
          dosageForm: parsed.data.dosageForm ?? null,
          manufacturer: parsed.data.manufacturer ?? null,
          category: parsed.data.category ?? null,
          route: parsed.data.route ?? null,
          packSize: parsed.data.packSize ?? null,
          defaultInstructions: parsed.data.defaultInstructions ?? null,
          status: 'valid',
          errors: [],
        });
      }
    }

    return {
      missingBrandColumn: false,
      totalRows: previewRows.length,
      validCount,
      duplicateCount,
      errorCount,
      rows: previewRows,
    };
  }

  importCsv(input: CsvImportInput): MedicineCsvImportResult {
    const preview = this.previewCsvImport(input.csvText);
    if (preview.missingBrandColumn) {
      return {
        importedCount: 0,
        skippedDuplicates: 0,
        errorCount: 1,
        errors: [{ rowNumber: 1, message: 'Missing required column: brand_name' }],
      };
    }

    const skipDuplicates = input.skipDuplicates ?? true;
    const updateDuplicates = input.updateDuplicates ?? false;
    const now = new Date().toISOString();

    return this.db.transaction((tx) => {
      let importedCount = 0;
      let skippedDuplicates = 0;
      let errorCount = 0;
      const errors: { rowNumber: number; message: string }[] = [];

      // Build lookup maps for in-place merge when updateDuplicates is enabled
      const allExisting = updateDuplicates ? tx.select().from(medicines).all() : [];
      const exactMap = new Map<string, MedicineRecord>();
      const blankFormMap = new Map<string, MedicineRecord>();
      if (updateDuplicates) {
        for (const ex of allExisting) {
          exactMap.set(`${norm(ex.brandName)}|${norm(ex.strength)}|${norm(ex.dosageForm)}`, ex);
          if (!ex.dosageForm) {
            blankFormMap.set(`${norm(ex.brandName)}|${norm(ex.strength)}`, ex);
          }
        }
      }

      for (const row of preview.rows) {
        if (row.status === 'error') {
          errorCount++;
          errors.push({ rowNumber: row.rowNumber, message: row.errors.join('; ') });
          continue;
        }

        if (updateDuplicates) {
          const exactKey = `${norm(row.brandName)}|${norm(row.strength)}|${norm(row.dosageForm)}`;
          const fallbackKey = `${norm(row.brandName)}|${norm(row.strength)}`;
          const existing = exactMap.get(exactKey) ?? (row.dosageForm ? blankFormMap.get(fallbackKey) : undefined);
          if (existing) {
            const updates: Partial<typeof medicines.$inferInsert> = {};
            if (!existing.banglaBrandName && row.banglaBrandName) updates.banglaBrandName = row.banglaBrandName;
            if (!existing.genericName && row.genericName) updates.genericName = row.genericName;
            if (!existing.strength && row.strength) updates.strength = row.strength;
            if (!existing.dosageForm && row.dosageForm) updates.dosageForm = row.dosageForm;
            if (!existing.manufacturer && row.manufacturer) updates.manufacturer = row.manufacturer;
            if (!existing.category && row.category) updates.category = row.category;
            if (!existing.route && row.route) updates.route = row.route;
            if (!existing.packSize && row.packSize) updates.packSize = row.packSize;
            if (!existing.defaultInstructions && row.defaultInstructions) {
              updates.defaultInstructions = row.defaultInstructions;
            }
            if (Object.keys(updates).length > 0) {
              updates.updatedAt = now;
              tx.update(medicines).set(updates).where(eq(medicines.id, existing.id)).run();
              importedCount++;
            } else {
              skippedDuplicates++;
            }
            continue;
          }
        }

        if (row.status === 'duplicate' && skipDuplicates) {
          skippedDuplicates++;
          continue;
        }

        const inserted = tx
          .insert(medicines)
          .values({
            brandName: row.brandName,
            banglaBrandName: row.banglaBrandName,
            genericName: row.genericName,
            strength: row.strength,
            dosageForm: row.dosageForm,
            manufacturer: row.manufacturer,
            category: row.category,
            route: row.route,
            packSize: row.packSize,
            defaultInstructions: row.defaultInstructions,
            source: 'imported',
            sourceName: input.sourceName,
            verificationStatus: 'imported_unverified',
            isFavorite: false,
            usageCount: 0,
            lastUsedAt: null,
            isArchived: false,
            archivedAt: null,
            createdAt: now,
            updatedAt: now,
          })
          .returning()
          .get();

        tx.insert(syncQueue)
          .values({
            entityType: 'medicine',
            entityId: String(inserted.id),
            operation: 'create',
            payloadVersion: 1,
            status: 'pending',
            attempts: 0,
            createdAt: now,
            updatedAt: now,
          })
          .run();

        importedCount++;
      }

      recordAuditEvent(tx as unknown as DoctorCareDatabase, {
        action: 'medicine.csv.import',
        entityType: 'medicine',
        metadata: { importedCount, skippedDuplicates, errorCount },
      });

      return { importedCount, skippedDuplicates, errorCount, errors };
    });
  }

  exportCsv(scope: 'all' | 'custom' | 'favorites'): string {
    const conditions = [eq(medicines.isArchived, false)];
    if (scope === 'custom') {
      conditions.push(eq(medicines.source, 'custom'));
    } else if (scope === 'favorites') {
      conditions.push(eq(medicines.isFavorite, true));
    }

    const rows = this.db
      .select()
      .from(medicines)
      .where(and(...conditions))
      .orderBy(asc(medicines.brandName))
      .all();

    return buildCsv(
      [...MEDICINE_CSV_HEADERS, 'source', 'source_name', 'verification_status', 'is_favorite'],
      rows.map((r) => [
        r.brandName,
        r.banglaBrandName,
        r.genericName,
        r.strength,
        r.dosageForm,
        r.manufacturer,
        r.category,
        r.route,
        r.packSize,
        r.defaultInstructions,
        r.source,
        r.sourceName,
        r.verificationStatus,
        r.isFavorite ? 'yes' : 'no',
      ])
    );
  }

  getCsvTemplate(): string {
    return getMedicineCsvTemplate();
  }
}
