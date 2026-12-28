import { and, asc, desc, eq, like, ne, or, sql } from 'drizzle-orm';
import { consultations, patients, syncQueue } from '../../../../database/schema';
import type { DuplicatePatientMatch, PatientRecord } from '../../../shared/types';
import type {
  CheckDuplicatesInput,
  CreatePatientInput,
  ListPatientsInput,
  UpdatePatientInput,
} from '../../../shared/validation/patient';
import type { DoctorCareDatabase } from '../client';
import { recordAuditEvent } from './auditRepository';

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

function generateNextPatientCode(db: DoctorCareDatabase): string {
  const year = new Date().getFullYear();
  const prefix = `DC-${year}-`;
  const row = db
    .select({ maxCode: sql<string | null>`max(${patients.patientCode})` })
    .from(patients)
    .where(like(patients.patientCode, `${prefix}%`))
    .get();

  let nextSeq = 1;
  if (row?.maxCode) {
    const suffix = row.maxCode.slice(prefix.length);
    const parsed = Number.parseInt(suffix, 10);
    if (Number.isFinite(parsed) && parsed >= 1) {
      nextSeq = parsed + 1;
    }
  }

  return `${prefix}${String(nextSeq).padStart(5, '0')}`;
}

export class PatientRepository {
  constructor(private readonly db: DoctorCareDatabase) {}

  list(input: ListPatientsInput): { items: PatientRecord[]; total: number } {
    const conditions = [];

    if (!input.includeArchived) {
      conditions.push(eq(patients.isArchived, false));
    }

    if (input.gender !== 'all') {
      conditions.push(eq(patients.gender, input.gender));
    }

    if (input.search) {
      const pattern = `%${input.search}%`;
      conditions.push(
        or(
          like(patients.fullName, pattern),
          like(patients.banglaName, pattern),
          like(patients.patientCode, pattern),
          like(patients.phone, pattern),
          like(patients.altPhone, pattern)
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const totalRow = this.db
      .select({ count: sql<number>`count(*)` })
      .from(patients)
      .where(whereClause)
      .get();

    const dir = input.sortDir === 'asc' ? asc : desc;
    const orderBy =
      input.sortBy === 'name'
        ? dir(patients.fullName)
        : input.sortBy === 'code'
          ? dir(patients.patientCode)
          : dir(patients.createdAt);

    const rows = this.db
      .select({
        patient: patients,
        visitCount: sql<number>`(SELECT count(*) FROM consultations c WHERE c.patient_id = ${patients.id})`,
        lastVisitDate: sql<string | null>`(SELECT max(c.visit_date) FROM consultations c WHERE c.patient_id = ${patients.id})`,
      })
      .from(patients)
      .where(whereClause)
      .orderBy(orderBy)
      .limit(input.limit)
      .offset(input.offset)
      .all();

    return {
      items: rows.map((r) => ({
        ...r.patient,
        visitCount: Number(r.visitCount ?? 0),
        lastVisitDate: r.lastVisitDate ?? null,
      })),
      total: Number(totalRow?.count ?? 0),
    };
  }

  getById(id: number): PatientRecord | null {
    const row = this.db
      .select({
        patient: patients,
        visitCount: sql<number>`(SELECT count(*) FROM consultations c WHERE c.patient_id = ${patients.id})`,
        lastVisitDate: sql<string | null>`(SELECT max(c.visit_date) FROM consultations c WHERE c.patient_id = ${patients.id})`,
      })
      .from(patients)
      .where(eq(patients.id, id))
      .get();

    if (!row) return null;
    return {
      ...row.patient,
      visitCount: Number(row.visitCount ?? 0),
      lastVisitDate: row.lastVisitDate ?? null,
    };
  }

  checkDuplicates(input: CheckDuplicatesInput): DuplicatePatientMatch[] {
    const nameQuery = input.fullName.trim().toLowerCase();
    const phoneDigits = normalizePhone(input.phone);

    if (nameQuery.length < 2 && phoneDigits.length < 6) {
      return [];
    }

    const candidates = this.db
      .select()
      .from(patients)
      .where(input.excludeId ? ne(patients.id, input.excludeId) : undefined)
      .all();

    const matches: DuplicatePatientMatch[] = [];
    for (const p of candidates) {
      const pName = p.fullName.trim().toLowerCase();
      const pPhoneDigits = normalizePhone(p.phone);
      const pAltDigits = p.altPhone ? normalizePhone(p.altPhone) : '';

      const phoneMatch =
        phoneDigits.length >= 6 &&
        (pPhoneDigits === phoneDigits || pAltDigits === phoneDigits);
      const nameMatch = nameQuery.length >= 2 && pName === nameQuery;

      if (phoneMatch || nameMatch) {
        matches.push({
          id: p.id,
          patientCode: p.patientCode,
          fullName: p.fullName,
          banglaName: p.banglaName,
          phone: p.phone,
          gender: p.gender,
          ageYears: p.ageYears,
          reason: phoneMatch && nameMatch ? 'both' : phoneMatch ? 'phone' : 'name',
        });
      }
    }

    return matches.slice(0, 5);
  }

  create(input: CreatePatientInput): PatientRecord {
    const now = new Date().toISOString();

    return this.db.transaction((tx) => {
      const patientCode = generateNextPatientCode(tx as unknown as DoctorCareDatabase);
      const inserted = tx
        .insert(patients)
        .values({
          patientCode,
          fullName: input.fullName,
          banglaName: input.banglaName ?? null,
          dateOfBirth: input.dateOfBirth ?? null,
          ageYears: input.ageYears ?? null,
          gender: input.gender,
          phone: input.phone,
          altPhone: input.altPhone ?? null,
          address: input.address ?? null,
          bloodGroup: input.bloodGroup ?? null,
          emergencyContact: input.emergencyContact ?? null,
          knownAllergies: input.knownAllergies ?? null,
          chronicConditions: input.chronicConditions ?? null,
          notes: input.notes ?? null,
          isArchived: false,
          archivedAt: null,
          registeredAt: now,
          createdAt: now,
          updatedAt: now,
        })
        .returning()
        .get();

      tx.insert(syncQueue)
        .values({
          entityType: 'patient',
          entityId: inserted.patientCode,
          operation: 'create',
          payloadVersion: 1,
          status: 'pending',
          attempts: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      recordAuditEvent(tx as unknown as DoctorCareDatabase, {
        action: 'patient.create',
        entityType: 'patient',
        entityId: inserted.id,
        metadata: { hasAllergies: Boolean(inserted.knownAllergies) },
      });

      return { ...inserted, visitCount: 0, lastVisitDate: null };
    });
  }

  update(input: UpdatePatientInput): PatientRecord | null {
    const now = new Date().toISOString();

    return this.db.transaction((tx) => {
      const existing = tx.select().from(patients).where(eq(patients.id, input.id)).get();
      if (!existing) return null;

      const updated = tx
        .update(patients)
        .set({
          fullName: input.fullName,
          banglaName: input.banglaName ?? null,
          dateOfBirth: input.dateOfBirth ?? null,
          ageYears: input.ageYears ?? null,
          gender: input.gender,
          phone: input.phone,
          altPhone: input.altPhone ?? null,
          address: input.address ?? null,
          bloodGroup: input.bloodGroup ?? null,
          emergencyContact: input.emergencyContact ?? null,
          knownAllergies: input.knownAllergies ?? null,
          chronicConditions: input.chronicConditions ?? null,
          notes: input.notes ?? null,
          updatedAt: now,
        })
        .where(eq(patients.id, input.id))
        .returning()
        .get();

      tx.insert(syncQueue)
        .values({
          entityType: 'patient',
          entityId: updated.patientCode,
          operation: 'update',
          payloadVersion: 1,
          status: 'pending',
          attempts: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      recordAuditEvent(tx as unknown as DoctorCareDatabase, {
        action: 'patient.update',
        entityType: 'patient',
        entityId: updated.id,
      });

      const visitCountRow = tx
        .select({ count: sql<number>`count(*)` })
        .from(consultations)
        .where(eq(consultations.patientId, updated.id))
        .get();

      return { ...updated, visitCount: Number(visitCountRow?.count ?? 0) };
    });
  }

  setArchived(id: number, archived: boolean): PatientRecord | null {
    const now = new Date().toISOString();

    return this.db.transaction((tx) => {
      const existing = tx.select().from(patients).where(eq(patients.id, id)).get();
      if (!existing) return null;

      const updated = tx
        .update(patients)
        .set({
          isArchived: archived,
          archivedAt: archived ? now : null,
          updatedAt: now,
        })
        .where(eq(patients.id, id))
        .returning()
        .get();

      tx.insert(syncQueue)
        .values({
          entityType: 'patient',
          entityId: updated.patientCode,
          operation: archived ? 'archive' : 'update',
          payloadVersion: 1,
          status: 'pending',
          attempts: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      recordAuditEvent(tx as unknown as DoctorCareDatabase, {
        action: archived ? 'patient.archive' : 'patient.restore',
        entityType: 'patient',
        entityId: updated.id,
      });

      return updated;
    });
  }
}
