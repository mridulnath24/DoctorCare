import { and, desc, eq, like, or, sql } from 'drizzle-orm';
import {
  consultationRevisions,
  consultations,
  patients,
  syncQueue,
} from '../../../../database/schema';
import type {
  ChiefComplaintItem,
  ConsultationRecord,
  ConsultationRevisionRecord,
} from '../../../shared/types';
import {
  computeBmi,
  formatBloodPressure,
  formatChiefComplaintsSummary,
  type ListConsultationsInput,
  type ParsedConsultationInput,
  type UpdateConsultationInput,
} from '../../../shared/validation/consultation';
import type { DoctorCareDatabase } from '../client';
import { recordAuditEvent } from './auditRepository';

function parseComplaintItems(json: string | null): ChiefComplaintItem[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ChiefComplaintItem =>
        Boolean(item) && typeof item.complaint === 'string'
    );
  } catch {
    return [];
  }
}

function hydrateRecord(
  row: typeof consultations.$inferSelect,
  extra?: { patientName?: string; patientCode?: string; patientPhone?: string }
): ConsultationRecord {
  return {
    ...row,
    chiefComplaintsItems: parseComplaintItems(row.chiefComplaintsJson),
    patientName: extra?.patientName,
    patientCode: extra?.patientCode,
    patientPhone: extra?.patientPhone,
  };
}

function generateNextVisitCode(db: DoctorCareDatabase): string {
  const year = new Date().getFullYear();
  const prefix = `VST-${year}-`;
  const row = db
    .select({ maxCode: sql<string | null>`max(${consultations.visitCode})` })
    .from(consultations)
    .where(like(consultations.visitCode, `${prefix}%`))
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

export class ConsultationRepository {
  constructor(private readonly db: DoctorCareDatabase) {}

  list(input: Partial<ListConsultationsInput>): { items: ConsultationRecord[]; total: number } {
    const conditions = [];

    if (!input.includeArchived) {
      conditions.push(eq(consultations.isArchived, false));
    }

    if (input.patientId) {
      conditions.push(eq(consultations.patientId, input.patientId));
    }

    if (input.status && input.status !== 'all') {
      conditions.push(eq(consultations.status, input.status));
    }

    if (input.dateFrom) {
      conditions.push(sql`substr(${consultations.visitDate}, 1, 10) >= ${input.dateFrom}`);
    }

    if (input.dateTo) {
      conditions.push(sql`substr(${consultations.visitDate}, 1, 10) <= ${input.dateTo}`);
    }

    if (input.search) {
      const pattern = `%${input.search}%`;
      conditions.push(
        or(
          like(consultations.visitCode, pattern),
          like(patients.fullName, pattern),
          like(patients.banglaName, pattern),
          like(patients.patientCode, pattern),
          like(patients.phone, pattern)
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const totalRow = this.db
      .select({ count: sql<number>`count(*)` })
      .from(consultations)
      .innerJoin(patients, eq(consultations.patientId, patients.id))
      .where(whereClause)
      .get();

    const rows = this.db
      .select({
        consultation: consultations,
        patientName: patients.fullName,
        patientCode: patients.patientCode,
        patientPhone: patients.phone,
      })
      .from(consultations)
      .innerJoin(patients, eq(consultations.patientId, patients.id))
      .where(whereClause)
      .orderBy(desc(consultations.visitDate), desc(consultations.id))
      .limit(input.limit ?? 100)
      .offset(input.offset ?? 0)
      .all();

    return {
      items: rows.map((r) =>
        hydrateRecord(r.consultation, {
          patientName: r.patientName,
          patientCode: r.patientCode,
          patientPhone: r.patientPhone,
        })
      ),
      total: Number(totalRow?.count ?? 0),
    };
  }

  listByPatient(patientId: number, includeArchived = false): ConsultationRecord[] {
    const conditions = [eq(consultations.patientId, patientId)];
    if (!includeArchived) {
      conditions.push(eq(consultations.isArchived, false));
    }

    return this.db
      .select()
      .from(consultations)
      .where(and(...conditions))
      .orderBy(desc(consultations.visitDate), desc(consultations.id))
      .all()
      .map((row) => hydrateRecord(row));
  }

  getById(id: number): ConsultationRecord | null {
    const row = this.db
      .select({
        consultation: consultations,
        patientName: patients.fullName,
        patientCode: patients.patientCode,
        patientPhone: patients.phone,
      })
      .from(consultations)
      .innerJoin(patients, eq(consultations.patientId, patients.id))
      .where(eq(consultations.id, id))
      .get();

    if (!row) return null;
    return hydrateRecord(row.consultation, {
      patientName: row.patientName,
      patientCode: row.patientCode,
      patientPhone: row.patientPhone,
    });
  }

  listRevisions(consultationId: number): ConsultationRevisionRecord[] {
    return this.db
      .select()
      .from(consultationRevisions)
      .where(eq(consultationRevisions.consultationId, consultationId))
      .orderBy(desc(consultationRevisions.revisionNumber))
      .all();
  }

  create(input: ParsedConsultationInput): ConsultationRecord {
    const now = new Date().toISOString();
    const visitDate = input.visitDate ?? now;
    const bmi = computeBmi(input.weightKg, input.heightCm);
    const bloodPressure = formatBloodPressure(
      input.bpSystolic,
      input.bpDiastolic,
      input.bloodPressure
    );
    const complaintsSummary = formatChiefComplaintsSummary(
      input.chiefComplaintsItems,
      input.chiefComplaints
    );
    const complaintsJson =
      input.chiefComplaintsItems && input.chiefComplaintsItems.length > 0
        ? JSON.stringify(input.chiefComplaintsItems)
        : null;
    const status = input.status ?? 'finalized';

    return this.db.transaction((tx) => {
      const patient = tx
        .select({ id: patients.id, knownAllergies: patients.knownAllergies })
        .from(patients)
        .where(eq(patients.id, input.patientId))
        .get();

      if (!patient) {
        throw new Error('PATIENT_NOT_FOUND');
      }

      const visitCode = generateNextVisitCode(tx as unknown as DoctorCareDatabase);

      const inserted = tx
        .insert(consultations)
        .values({
          visitCode,
          patientId: input.patientId,
          visitDate,
          consultationType: input.consultationType ?? 'new_visit',
          status,
          chiefComplaints: complaintsSummary,
          chiefComplaintsJson: complaintsJson,
          presentIllnessHistory: input.presentIllnessHistory ?? null,
          relevantMedicalHistory: input.relevantMedicalHistory ?? null,
          previousDiseases: input.previousDiseases ?? null,
          currentMedications: input.currentMedications ?? null,
          knownAllergiesSnapshot: input.knownAllergiesSnapshot ?? patient.knownAllergies ?? null,
          familyHistory: input.familyHistory ?? null,
          personalHistory: input.personalHistory ?? null,
          bloodPressure,
          bpSystolic: input.bpSystolic ?? null,
          bpDiastolic: input.bpDiastolic ?? null,
          pulse: input.pulse ?? null,
          temperatureF: input.temperatureF ?? null,
          respiratoryRate: input.respiratoryRate ?? null,
          oxygenSaturation: input.oxygenSaturation ?? null,
          weightKg: input.weightKg ?? null,
          heightCm: input.heightCm ?? null,
          bmi,
          generalExamination: input.generalExamination ?? null,
          systemicExamination: input.systemicExamination ?? null,
          clinicalExamination: input.clinicalExamination ?? null,
          diagnosis: input.diagnosis ?? null,
          additionalDiagnosis: input.additionalDiagnosis ?? null,
          investigationAdvice: input.investigationAdvice ?? null,
          doctorNotes: input.doctorNotes ?? null,
          treatmentPlan: input.treatmentPlan ?? null,
          nonMedicationAdvice: input.nonMedicationAdvice ?? null,
          followUpDate: input.followUpDate ?? null,
          followUpInstructions: input.followUpInstructions ?? null,
          revisionNumber: 1,
          finalizedAt: status === 'finalized' ? now : null,
          isArchived: false,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
        })
        .returning()
        .get();

      tx.insert(syncQueue)
        .values({
          entityType: 'consultation',
          entityId: inserted.visitCode,
          operation: 'create',
          payloadVersion: 1,
          status: 'pending',
          attempts: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      recordAuditEvent(tx as unknown as DoctorCareDatabase, {
        action: 'consultation.create',
        entityType: 'consultation',
        entityId: inserted.id,
        metadata: { status, type: inserted.consultationType },
      });

      return hydrateRecord(inserted);
    });
  }

  update(input: UpdateConsultationInput & { editReason?: string | null }): ConsultationRecord | null {
    const now = new Date().toISOString();

    return this.db.transaction((tx) => {
      const existing = tx
        .select()
        .from(consultations)
        .where(eq(consultations.id, input.id))
        .get();

      if (!existing) return null;

      // Save snapshot of the previous version before updating
      tx.insert(consultationRevisions)
        .values({
          consultationId: existing.id,
          revisionNumber: existing.revisionNumber,
          snapshotJson: JSON.stringify(existing),
          editReason: input.editReason ?? null,
          createdAt: now,
        })
        .run();

      const nextStatus = input.status ?? existing.status;
      const bmi = computeBmi(
        input.weightKg !== undefined ? input.weightKg : existing.weightKg,
        input.heightCm !== undefined ? input.heightCm : existing.heightCm
      );
      const bpSystolic =
        input.bpSystolic !== undefined ? input.bpSystolic : existing.bpSystolic;
      const bpDiastolic =
        input.bpDiastolic !== undefined ? input.bpDiastolic : existing.bpDiastolic;
      const bloodPressure = formatBloodPressure(
        bpSystolic,
        bpDiastolic,
        input.bloodPressure !== undefined ? input.bloodPressure : existing.bloodPressure
      );
      const complaintsItems: ChiefComplaintItem[] =
        input.chiefComplaintsItems !== undefined
          ? input.chiefComplaintsItems.map((c) => ({
              complaint: c.complaint,
              duration: c.duration ?? '',
            }))
          : parseComplaintItems(existing.chiefComplaintsJson);
      const complaintsSummary = formatChiefComplaintsSummary(
        complaintsItems,
        input.chiefComplaints !== undefined ? input.chiefComplaints : existing.chiefComplaints
      );
      const complaintsJson =
        complaintsItems && complaintsItems.length > 0
          ? JSON.stringify(complaintsItems)
          : null;

      const updated = tx
        .update(consultations)
        .set({
          visitDate: input.visitDate ?? existing.visitDate,
          consultationType: input.consultationType ?? existing.consultationType,
          status: nextStatus,
          chiefComplaints: complaintsSummary,
          chiefComplaintsJson: complaintsJson,
          presentIllnessHistory:
            input.presentIllnessHistory !== undefined
              ? input.presentIllnessHistory
              : existing.presentIllnessHistory,
          relevantMedicalHistory:
            input.relevantMedicalHistory !== undefined
              ? input.relevantMedicalHistory
              : existing.relevantMedicalHistory,
          previousDiseases:
            input.previousDiseases !== undefined
              ? input.previousDiseases
              : existing.previousDiseases,
          currentMedications:
            input.currentMedications !== undefined
              ? input.currentMedications
              : existing.currentMedications,
          knownAllergiesSnapshot:
            input.knownAllergiesSnapshot !== undefined
              ? input.knownAllergiesSnapshot
              : existing.knownAllergiesSnapshot,
          familyHistory:
            input.familyHistory !== undefined ? input.familyHistory : existing.familyHistory,
          personalHistory:
            input.personalHistory !== undefined
              ? input.personalHistory
              : existing.personalHistory,
          bloodPressure,
          bpSystolic,
          bpDiastolic,
          pulse: input.pulse !== undefined ? input.pulse : existing.pulse,
          temperatureF:
            input.temperatureF !== undefined ? input.temperatureF : existing.temperatureF,
          respiratoryRate:
            input.respiratoryRate !== undefined
              ? input.respiratoryRate
              : existing.respiratoryRate,
          oxygenSaturation:
            input.oxygenSaturation !== undefined
              ? input.oxygenSaturation
              : existing.oxygenSaturation,
          weightKg: input.weightKg !== undefined ? input.weightKg : existing.weightKg,
          heightCm: input.heightCm !== undefined ? input.heightCm : existing.heightCm,
          bmi,
          generalExamination:
            input.generalExamination !== undefined
              ? input.generalExamination
              : existing.generalExamination,
          systemicExamination:
            input.systemicExamination !== undefined
              ? input.systemicExamination
              : existing.systemicExamination,
          clinicalExamination:
            input.clinicalExamination !== undefined
              ? input.clinicalExamination
              : existing.clinicalExamination,
          diagnosis: input.diagnosis !== undefined ? input.diagnosis : existing.diagnosis,
          additionalDiagnosis:
            input.additionalDiagnosis !== undefined
              ? input.additionalDiagnosis
              : existing.additionalDiagnosis,
          investigationAdvice:
            input.investigationAdvice !== undefined
              ? input.investigationAdvice
              : existing.investigationAdvice,
          doctorNotes:
            input.doctorNotes !== undefined ? input.doctorNotes : existing.doctorNotes,
          treatmentPlan:
            input.treatmentPlan !== undefined ? input.treatmentPlan : existing.treatmentPlan,
          nonMedicationAdvice:
            input.nonMedicationAdvice !== undefined
              ? input.nonMedicationAdvice
              : existing.nonMedicationAdvice,
          followUpDate:
            input.followUpDate !== undefined ? input.followUpDate : existing.followUpDate,
          followUpInstructions:
            input.followUpInstructions !== undefined
              ? input.followUpInstructions
              : existing.followUpInstructions,
          revisionNumber: existing.revisionNumber + 1,
          finalizedAt:
            nextStatus === 'finalized' ? existing.finalizedAt ?? now : null,
          updatedAt: now,
        })
        .where(eq(consultations.id, input.id))
        .returning()
        .get();

      tx.insert(syncQueue)
        .values({
          entityType: 'consultation',
          entityId: updated.visitCode,
          operation: 'update',
          payloadVersion: updated.revisionNumber,
          status: 'pending',
          attempts: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      recordAuditEvent(tx as unknown as DoctorCareDatabase, {
        action: 'consultation.update',
        entityType: 'consultation',
        entityId: updated.id,
        metadata: { revisionNumber: updated.revisionNumber, status: updated.status },
      });

      return hydrateRecord(updated);
    });
  }

  setArchived(id: number, archived: boolean): ConsultationRecord | null {
    const now = new Date().toISOString();

    return this.db.transaction((tx) => {
      const existing = tx
        .select()
        .from(consultations)
        .where(eq(consultations.id, id))
        .get();
      if (!existing) return null;

      const updated = tx
        .update(consultations)
        .set({
          isArchived: archived,
          archivedAt: archived ? now : null,
          updatedAt: now,
        })
        .where(eq(consultations.id, id))
        .returning()
        .get();

      tx.insert(syncQueue)
        .values({
          entityType: 'consultation',
          entityId: updated.visitCode,
          operation: archived ? 'archive' : 'update',
          payloadVersion: updated.revisionNumber,
          status: 'pending',
          attempts: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      recordAuditEvent(tx as unknown as DoctorCareDatabase, {
        action: archived ? 'consultation.archive' : 'consultation.restore',
        entityType: 'consultation',
        entityId: updated.id,
      });

      return hydrateRecord(updated);
    });
  }
}
