import { and, asc, desc, eq, like, or, sql } from 'drizzle-orm';
import {
  chamberProfile,
  consultations,
  doctorProfile,
  medicines,
  patients,
  prescriptionItems,
  prescriptionRevisions,
  prescriptions,
  syncQueue,
} from '../../../../database/schema';
import type {
  PrescriptionChamberSnapshot,
  PrescriptionDoctorSnapshot,
  PrescriptionItemRecord,
  PrescriptionPatientSnapshot,
  PrescriptionRecord,
  PrescriptionRevisionRecord,
} from '../../../shared/types';
import {
  createPrescriptionSchema,
  updatePrescriptionSchema,
  type CreatePrescriptionInput,
  type ListPrescriptionsInput,
  type PrescriptionItemInput,
  type UpdatePrescriptionInput,
} from '../../../shared/validation/prescription';
import type { DoctorCareDatabase } from '../client';
import { recordAuditEvent } from './auditRepository';
import { SettingsRepository } from './settingsRepository';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export class PrescriptionRepository {
  private readonly settingsRepo: SettingsRepository;

  constructor(private readonly db: DoctorCareDatabase) {
    this.settingsRepo = new SettingsRepository(db);
  }

  private generatePrescriptionCode(tx: DoctorCareDatabase): string {
    const year = new Date().getFullYear();
    const prefix = `RX-${year}-`;
    const lastRow = tx
      .select({ code: prescriptions.prescriptionCode })
      .from(prescriptions)
      .where(like(prescriptions.prescriptionCode, `${prefix}%`))
      .orderBy(desc(prescriptions.prescriptionCode))
      .limit(1)
      .get();

    let nextSeq = 1;
    if (lastRow?.code) {
      const numericPart = Number.parseInt(lastRow.code.replace(prefix, ''), 10);
      if (Number.isFinite(numericPart) && numericPart > 0) {
        nextSeq = numericPart + 1;
      }
    }
    return `${prefix}${String(nextSeq).padStart(5, '0')}`;
  }

  private buildPatientSnapshot(
    tx: DoctorCareDatabase,
    patientId: number,
    consultationId: number | null
  ): PrescriptionPatientSnapshot {
    const patient = tx.select().from(patients).where(eq(patients.id, patientId)).get();
    if (!patient) {
      throw new Error('PATIENT_NOT_FOUND');
    }

    let visitCode: string | null = null;
    let weightKg: number | null = null;
    let bloodPressure: string | null = null;
    let pulse: number | null = null;
    let temperatureF: number | null = null;
    let oxygenSaturation: number | null = null;
    let chiefComplaints: string | null = null;
    const historyParts: string[] = [];
    const findingParts: string[] = [];
    let knownAllergies = patient.knownAllergies ?? null;

    if (patient.chronicConditions?.trim()) {
      historyParts.push(patient.chronicConditions.trim());
    }

    if (consultationId) {
      const consult = tx
        .select()
        .from(consultations)
        .where(eq(consultations.id, consultationId))
        .get();
      if (!consult || consult.patientId !== patientId) {
        throw new Error('CONSULTATION_NOT_FOUND');
      }
      visitCode = consult.visitCode;
      weightKg = consult.weightKg ?? null;
      bloodPressure = consult.bloodPressure ?? null;
      pulse = consult.pulse ?? null;
      temperatureF = consult.temperatureF ?? null;
      oxygenSaturation = consult.oxygenSaturation ?? null;
      chiefComplaints = consult.chiefComplaints ?? null;
      if (consult.relevantMedicalHistory?.trim()) historyParts.push(consult.relevantMedicalHistory.trim());
      if (consult.previousDiseases?.trim()) historyParts.push(consult.previousDiseases.trim());
      if (consult.currentMedications?.trim()) historyParts.push(`D/H: ${consult.currentMedications.trim()}`);
      if (consult.generalExamination?.trim()) findingParts.push(consult.generalExamination.trim());
      if (consult.systemicExamination?.trim()) findingParts.push(consult.systemicExamination.trim());
      if (consult.clinicalExamination?.trim()) findingParts.push(consult.clinicalExamination.trim());
      if (!knownAllergies && consult.knownAllergiesSnapshot) {
        knownAllergies = consult.knownAllergiesSnapshot;
      }
    }

    const history = historyParts.length > 0 ? Array.from(new Set(historyParts)).join('\n') : null;
    const clinicalFindings = findingParts.length > 0 ? findingParts.join('\n') : null;

    return {
      id: patient.id,
      patientCode: patient.patientCode,
      fullName: patient.fullName,
      banglaName: patient.banglaName ?? null,
      ageYears: patient.ageYears ?? null,
      gender: patient.gender,
      phone: patient.phone,
      address: patient.address ?? null,
      bloodGroup: patient.bloodGroup ?? null,
      knownAllergies,
      visitCode,
      weightKg,
      bloodPressure,
      pulse,
      temperatureF,
      oxygenSaturation,
      chiefComplaints,
      history,
      clinicalFindings,
    };
  }

  private buildDoctorAndChamberSnapshots(tx: DoctorCareDatabase): {
    doctor: PrescriptionDoctorSnapshot;
    chamber: PrescriptionChamberSnapshot;
    defaultFooter: string;
  } {
    const doc = tx.select().from(doctorProfile).where(eq(doctorProfile.id, 1)).get();
    const chm = tx.select().from(chamberProfile).where(eq(chamberProfile.id, 1)).get();
    const settings = this.settingsRepo.getAll();
    const prefs = settings.prescriptionPreferences;

    return {
      doctor: {
        fullName: doc?.fullName ?? '',
        banglaName: doc?.banglaName ?? null,
        qualifications: doc?.qualifications ?? null,
        specialty: doc?.specialty ?? null,
        designation: doc?.designation ?? null,
        bmdcRegNo: doc?.bmdcRegNo ?? null,
        phone: doc?.phone ?? null,
        signatureLabel: doc?.signatureLabel ?? prefs.signatureAreaText ?? null,
        profilePhoto: doc?.profilePhoto ?? null,
        showDoctorPhoto: prefs.showDoctorPhoto,
        showBmdcRegNo: prefs.showBmdcRegNo,
        signatureImage: prefs.signatureImage ?? null,
        showSignatureImage: prefs.showSignatureImage,
        banglaFont: settings.appSettings.banglaFont,
        warningSigns: prefs.warningSigns || null,
        banglaQualifications: settings.doctorProfile.banglaQualifications ?? null,
        banglaSpecialty: settings.doctorProfile.banglaSpecialty ?? null,
        banglaDesignation: settings.doctorProfile.banglaDesignation ?? null,
      },
      chamber: {
        chamberName: chm?.chamberName ?? '',
        banglaChamberName: chm?.banglaChamberName ?? null,
        address: chm?.address ?? null,
        banglaAddress: chm?.banglaAddress ?? null,
        phone: chm?.phone ?? null,
        altPhone: chm?.altPhone ?? null,
        visitingHours: chm?.visitingHours ?? null,
        logoPath: chm?.logoPath ?? null,
        prescriptionFooter: chm?.prescriptionFooter ?? prefs.footerText ?? null,
        showChamberLogo: prefs.showChamberLogo,
      },
      defaultFooter: prefs.footerText || chm?.prescriptionFooter || '',
    };
  }

  private normalizeItems(
    tx: DoctorCareDatabase,
    items: PrescriptionItemInput[]
  ): Omit<PrescriptionItemRecord, 'id' | 'prescriptionId'>[] {
    return items.map((raw, idx) => {
      const medId = raw.medicineId ?? null;
      let isCustom = Boolean(raw.isCustomMedicine);
      let brandName = raw.medicineName.trim();
      let banglaBrandName = raw.banglaBrandName ?? null;
      let genericName = raw.genericName ?? null;
      let strength = raw.strength ?? null;
      let dosageForm = raw.dosageForm ?? null;
      let manufacturer = raw.manufacturer ?? null;

      if (medId) {
        // Snapshot from the authoritative library row at write time
        const med = tx.select().from(medicines).where(eq(medicines.id, medId)).get();
        if (med) {
          brandName = brandName || med.brandName;
          banglaBrandName = banglaBrandName ?? med.banglaBrandName ?? null;
          genericName = genericName ?? med.genericName ?? null;
          strength = strength ?? med.strength ?? null;
          dosageForm = dosageForm ?? med.dosageForm ?? null;
          manufacturer = manufacturer ?? med.manufacturer ?? null;
        } else {
          isCustom = true;
        }
      } else {
        isCustom = true;
      }

      return {
        medicineId: medId,
        sortOrder: idx,
        medicineName: brandName,
        banglaBrandName,
        genericName,
        strength,
        dosageForm,
        manufacturer,
        dosage: raw.dosage ?? null,
        route: raw.route ?? null,
        frequency: raw.frequency ?? null,
        timing: raw.timing ?? null,
        duration: raw.duration ?? null,
        quantity: raw.quantity ?? null,
        instructions: raw.instructions ?? null,
        isCustomInstruction: Boolean(raw.isCustomInstruction),
        isCustomMedicine: isCustom,
      };
    });
  }

  private recordUsageOnce(
    tx: DoctorCareDatabase,
    items: Array<{ medicineId: number | null; isCustomMedicine: boolean }>,
    now: string
  ): void {
    const uniqueIds = new Set<number>();
    for (const item of items) {
      if (item.medicineId && !item.isCustomMedicine) {
        uniqueIds.add(item.medicineId);
      }
    }
    for (const medId of uniqueIds) {
      tx.update(medicines)
        .set({
          usageCount: sql`${medicines.usageCount} + 1`,
          lastUsedAt: now,
          updatedAt: now,
        })
        .where(eq(medicines.id, medId))
        .run();
    }
  }

  private hydrateRow(
    row: typeof prescriptions.$inferSelect,
    items: PrescriptionItemRecord[],
    extra?: { patientName?: string; patientCode?: string; visitCode?: string | null }
  ): PrescriptionRecord {
    const patientSnapshot = safeJsonParse<PrescriptionPatientSnapshot | undefined>(
      row.patientSnapshotJson,
      undefined
    );
    const doctorSnapshot = safeJsonParse<PrescriptionDoctorSnapshot | undefined>(
      row.doctorSnapshotJson,
      undefined
    );
    const chamberSnapshot = safeJsonParse<PrescriptionChamberSnapshot | null>(
      row.chamberSnapshotJson,
      null
    );

    return {
      ...row,
      prescriptionDate: row.prescriptionDate || row.createdAt,
      patientSnapshot,
      doctorSnapshot,
      chamberSnapshot,
      items,
      patientName: extra?.patientName ?? patientSnapshot?.fullName,
      patientCode: extra?.patientCode ?? patientSnapshot?.patientCode,
      visitCode: extra?.visitCode ?? patientSnapshot?.visitCode ?? null,
    };
  }

  private getItemsForPrescription(rxId: number): PrescriptionItemRecord[] {
    return this.db
      .select()
      .from(prescriptionItems)
      .where(eq(prescriptionItems.prescriptionId, rxId))
      .orderBy(asc(prescriptionItems.sortOrder), asc(prescriptionItems.id))
      .all();
  }

  list(input: Partial<ListPrescriptionsInput>): { items: PrescriptionRecord[]; total: number } {
    const conditions = [];

    if (input.status === 'archived') {
      conditions.push(eq(prescriptions.isArchived, true));
    } else if (input.status === 'draft') {
      conditions.push(and(eq(prescriptions.isArchived, false), eq(prescriptions.status, 'draft')));
    } else if (input.status === 'finalized') {
      conditions.push(
        and(eq(prescriptions.isArchived, false), eq(prescriptions.status, 'finalized'))
      );
    } else if (!input.includeArchived) {
      conditions.push(eq(prescriptions.isArchived, false));
    }

    if (input.patientId) {
      conditions.push(eq(prescriptions.patientId, input.patientId));
    }

    if (input.consultationId) {
      conditions.push(eq(prescriptions.consultationId, input.consultationId));
    }

    if (input.dateFrom) {
      conditions.push(sql`substr(${prescriptions.prescriptionDate}, 1, 10) >= ${input.dateFrom}`);
    }

    if (input.dateTo) {
      conditions.push(sql`substr(${prescriptions.prescriptionDate}, 1, 10) <= ${input.dateTo}`);
    }

    if (input.search) {
      const pattern = `%${input.search}%`;
      conditions.push(
        or(
          like(prescriptions.prescriptionCode, pattern),
          like(patients.fullName, pattern),
          like(patients.banglaName, pattern),
          like(patients.patientCode, pattern)
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const totalRow = this.db
      .select({ count: sql<number>`count(*)` })
      .from(prescriptions)
      .innerJoin(patients, eq(prescriptions.patientId, patients.id))
      .where(whereClause)
      .get();

    const rows = this.db
      .select({
        rx: prescriptions,
        patientName: patients.fullName,
        patientCode: patients.patientCode,
        visitCode: consultations.visitCode,
      })
      .from(prescriptions)
      .innerJoin(patients, eq(prescriptions.patientId, patients.id))
      .leftJoin(consultations, eq(prescriptions.consultationId, consultations.id))
      .where(whereClause)
      .orderBy(desc(prescriptions.prescriptionDate), desc(prescriptions.id))
      .limit(input.limit ?? 100)
      .offset(input.offset ?? 0)
      .all();

    const hydrated = rows.map((r) => {
      const items = this.getItemsForPrescription(r.rx.id);
      return this.hydrateRow(r.rx, items, {
        patientName: r.patientName,
        patientCode: r.patientCode,
        visitCode: r.visitCode,
      });
    });

    return { items: hydrated, total: Number(totalRow?.count ?? 0) };
  }

  listByPatient(patientId: number): PrescriptionRecord[] {
    return this.list({ patientId, includeArchived: false, limit: 100 }).items;
  }

  listByConsultation(consultationId: number): PrescriptionRecord[] {
    return this.list({ consultationId, includeArchived: false, limit: 50 }).items;
  }

  getById(id: number): PrescriptionRecord | null {
    const row = this.db
      .select({
        rx: prescriptions,
        patientName: patients.fullName,
        patientCode: patients.patientCode,
        visitCode: consultations.visitCode,
      })
      .from(prescriptions)
      .innerJoin(patients, eq(prescriptions.patientId, patients.id))
      .leftJoin(consultations, eq(prescriptions.consultationId, consultations.id))
      .where(eq(prescriptions.id, id))
      .get();

    if (!row) return null;
    const items = this.getItemsForPrescription(row.rx.id);
    return this.hydrateRow(row.rx, items, {
      patientName: row.patientName,
      patientCode: row.patientCode,
      visitCode: row.visitCode,
    });
  }

  create(input: CreatePrescriptionInput): PrescriptionRecord {
    const parsed = createPrescriptionSchema.parse(input);
    const now = new Date().toISOString();

    const createdId = this.db.transaction((tx) => {
      const txDb = tx as unknown as DoctorCareDatabase;
      const patientSnapshot = this.buildPatientSnapshot(
        txDb,
        parsed.patientId,
        parsed.consultationId ?? null
      );
      const { doctor, chamber, defaultFooter } = this.buildDoctorAndChamberSnapshots(txDb);
      const code = this.generatePrescriptionCode(txDb);
      const normalizedItems = this.normalizeItems(txDb, parsed.items);

      const status = parsed.finalize ? 'finalized' : 'draft';
      const finalizedAt = parsed.finalize ? now : null;
      const usageRecordedAt = parsed.finalize ? now : null;

      const inserted = tx
        .insert(prescriptions)
        .values({
          prescriptionCode: code,
          patientId: parsed.patientId,
          consultationId: parsed.consultationId ?? null,
          prescriptionDate: parsed.prescriptionDate ?? now,
          version: 1,
          parentPrescriptionId: null,
          language: parsed.language,
          status,
          patientSnapshotJson: JSON.stringify(patientSnapshot),
          doctorSnapshotJson: JSON.stringify(doctor),
          chamberSnapshotJson: JSON.stringify(chamber),
          diagnosis: parsed.diagnosis ?? null,
          clinicalNotesSnapshot: parsed.clinicalNotesSnapshot ?? null,
          showClinicalNotes: parsed.showClinicalNotes ?? false,
          advice: parsed.advice ?? null,
          investigations: parsed.investigations ?? null,
          followUpDate: parsed.followUpDate ?? null,
          followUpInstructions: parsed.followUpInstructions ?? null,
          footerText: parsed.footerText ?? (defaultFooter || null),
          revisionNumber: 1,
          isArchived: false,
          archivedAt: null,
          usageRecordedAt,
          finalizedAt,
          createdAt: now,
          updatedAt: now,
        })
        .returning()
        .get();

      for (const item of normalizedItems) {
        tx.insert(prescriptionItems)
          .values({
            prescriptionId: inserted.id,
            ...item,
          })
          .run();
      }

      if (parsed.finalize) {
        this.recordUsageOnce(txDb, normalizedItems, now);
      }

      tx.insert(syncQueue)
        .values({
          entityType: 'prescription',
          entityId: String(inserted.id),
          operation: 'create',
          payloadVersion: 1,
          status: 'pending',
          attempts: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      recordAuditEvent(txDb, {
        action: parsed.finalize ? 'prescription.finalize' : 'prescription.create_draft',
        entityType: 'prescription',
        entityId: inserted.id,
        metadata: { status, itemCount: normalizedItems.length, language: parsed.language },
      });

      return inserted.id;
    });

    const record = this.getById(createdId);
    if (!record) throw new Error('PRESCRIPTION_NOT_FOUND');
    return record;
  }

  update(input: UpdatePrescriptionInput): PrescriptionRecord {
    const parsed = updatePrescriptionSchema.parse(input);
    const now = new Date().toISOString();

    this.db.transaction((tx) => {
      const txDb = tx as unknown as DoctorCareDatabase;
      const existing = tx.select().from(prescriptions).where(eq(prescriptions.id, parsed.id)).get();
      if (!existing) {
        throw new Error('PRESCRIPTION_NOT_FOUND');
      }

      const existingItems = tx
        .select()
        .from(prescriptionItems)
        .where(eq(prescriptionItems.prescriptionId, existing.id))
        .orderBy(asc(prescriptionItems.sortOrder), asc(prescriptionItems.id))
        .all();

      const wasFinalized = existing.status === 'finalized';
      let nextRevision = existing.revisionNumber;

      // Never silently overwrite a finalized prescription: record immutable revision snapshot first
      if (wasFinalized) {
        tx.insert(prescriptionRevisions)
          .values({
            prescriptionId: existing.id,
            revisionNumber: existing.revisionNumber,
            snapshotJson: JSON.stringify({
              ...existing,
              items: existingItems,
            }),
            editReason: parsed.editReason ?? null,
            createdAt: now,
          })
          .run();
        nextRevision = existing.revisionNumber + 1;
      }

      // Refresh doctor/chamber/patient snapshot only when finalizing a draft
      // Already-finalized prescriptions retain their original header snapshots
      let patientSnapshotJson = existing.patientSnapshotJson;
      let doctorSnapshotJson = existing.doctorSnapshotJson;
      let chamberSnapshotJson = existing.chamberSnapshotJson;
      if (!wasFinalized) {
        const nextConsultationId =
          parsed.consultationId !== undefined ? parsed.consultationId : existing.consultationId;
        const patientSnap = this.buildPatientSnapshot(
          txDb,
          existing.patientId,
          nextConsultationId ?? null
        );
        const { doctor, chamber } = this.buildDoctorAndChamberSnapshots(txDb);
        patientSnapshotJson = JSON.stringify(patientSnap);
        doctorSnapshotJson = JSON.stringify(doctor);
        chamberSnapshotJson = JSON.stringify(chamber);
      }

      const nextStatus = parsed.finalize || wasFinalized ? 'finalized' : 'draft';
      const nextFinalizedAt = existing.finalizedAt ?? (nextStatus === 'finalized' ? now : null);

      const finalItems =
        parsed.items !== undefined ? this.normalizeItems(txDb, parsed.items) : existingItems;

      let nextUsageRecordedAt = existing.usageRecordedAt;
      if (nextStatus === 'finalized' && !existing.usageRecordedAt) {
        this.recordUsageOnce(txDb, finalItems, now);
        nextUsageRecordedAt = now;
      }

      tx.update(prescriptions)
        .set({
          consultationId:
            parsed.consultationId !== undefined ? parsed.consultationId : existing.consultationId,
          prescriptionDate: parsed.prescriptionDate ?? existing.prescriptionDate,
          language: parsed.language ?? existing.language,
          status: nextStatus,
          patientSnapshotJson,
          doctorSnapshotJson,
          chamberSnapshotJson,
          diagnosis: parsed.diagnosis !== undefined ? parsed.diagnosis : existing.diagnosis,
          clinicalNotesSnapshot:
            parsed.clinicalNotesSnapshot !== undefined
              ? parsed.clinicalNotesSnapshot
              : existing.clinicalNotesSnapshot,
          showClinicalNotes:
            parsed.showClinicalNotes !== undefined
              ? parsed.showClinicalNotes
              : existing.showClinicalNotes,
          advice: parsed.advice !== undefined ? parsed.advice : existing.advice,
          investigations:
            parsed.investigations !== undefined ? parsed.investigations : existing.investigations,
          followUpDate:
            parsed.followUpDate !== undefined ? parsed.followUpDate : existing.followUpDate,
          followUpInstructions:
            parsed.followUpInstructions !== undefined
              ? parsed.followUpInstructions
              : existing.followUpInstructions,
          footerText: parsed.footerText !== undefined ? parsed.footerText : existing.footerText,
          revisionNumber: nextRevision,
          finalizedAt: nextFinalizedAt,
          usageRecordedAt: nextUsageRecordedAt,
          updatedAt: now,
        })
        .where(eq(prescriptions.id, existing.id))
        .run();

      if (parsed.items !== undefined) {
        tx.delete(prescriptionItems)
          .where(eq(prescriptionItems.prescriptionId, existing.id))
          .run();
        for (const item of finalItems) {
          tx.insert(prescriptionItems)
            .values({
              prescriptionId: existing.id,
              medicineId: item.medicineId,
              sortOrder: item.sortOrder,
              medicineName: item.medicineName,
              banglaBrandName: item.banglaBrandName,
              genericName: item.genericName,
              strength: item.strength,
              dosageForm: item.dosageForm,
              manufacturer: item.manufacturer,
              dosage: item.dosage,
              route: item.route,
              frequency: item.frequency,
              timing: item.timing,
              duration: item.duration,
              quantity: item.quantity,
              instructions: item.instructions,
              isCustomInstruction: item.isCustomInstruction,
              isCustomMedicine: item.isCustomMedicine,
            })
            .run();
        }
      }

      tx.insert(syncQueue)
        .values({
          entityType: 'prescription',
          entityId: String(existing.id),
          operation: 'update',
          payloadVersion: nextRevision,
          status: 'pending',
          attempts: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      recordAuditEvent(txDb, {
        action: wasFinalized
          ? 'prescription.revise_finalized'
          : nextStatus === 'finalized'
            ? 'prescription.finalize'
            : 'prescription.update_draft',
        entityType: 'prescription',
        entityId: existing.id,
        metadata: { revisionNumber: nextRevision, itemCount: finalItems.length },
      });
    });

    const updated = this.getById(parsed.id);
    if (!updated) throw new Error('PRESCRIPTION_NOT_FOUND');
    return updated;
  }

  duplicateAsDraft(id: number): PrescriptionRecord {
    const source = this.getById(id);
    if (!source) {
      throw new Error('PRESCRIPTION_NOT_FOUND');
    }

    const now = new Date().toISOString();
    const newId = this.db.transaction((tx) => {
      const txDb = tx as unknown as DoctorCareDatabase;
      const code = this.generatePrescriptionCode(txDb);
      const patientSnapshot = this.buildPatientSnapshot(txDb, source.patientId, null);
      const { doctor, chamber, defaultFooter } = this.buildDoctorAndChamberSnapshots(txDb);

      const inserted = tx
        .insert(prescriptions)
        .values({
          prescriptionCode: code,
          patientId: source.patientId,
          consultationId: null,
          prescriptionDate: now,
          version: 1,
          parentPrescriptionId: source.id,
          language: source.language,
          status: 'draft',
          patientSnapshotJson: JSON.stringify(patientSnapshot),
          doctorSnapshotJson: JSON.stringify(doctor),
          chamberSnapshotJson: JSON.stringify(chamber),
          diagnosis: source.diagnosis,
          clinicalNotesSnapshot: null,
          showClinicalNotes: false,
          advice: source.advice,
          investigations: source.investigations,
          followUpDate: null,
          followUpInstructions: source.followUpInstructions,
          footerText: source.footerText ?? (defaultFooter || null),
          revisionNumber: 1,
          isArchived: false,
          archivedAt: null,
          usageRecordedAt: null,
          finalizedAt: null,
          createdAt: now,
          updatedAt: now,
        })
        .returning()
        .get();

      for (const item of source.items) {
        tx.insert(prescriptionItems)
          .values({
            prescriptionId: inserted.id,
            medicineId: item.medicineId,
            sortOrder: item.sortOrder,
            medicineName: item.medicineName,
            banglaBrandName: item.banglaBrandName,
            genericName: item.genericName,
            strength: item.strength,
            dosageForm: item.dosageForm,
            manufacturer: item.manufacturer,
            dosage: item.dosage,
            route: item.route,
            frequency: item.frequency,
            timing: item.timing,
            duration: item.duration,
            quantity: item.quantity,
            instructions: item.instructions,
            isCustomInstruction: item.isCustomInstruction,
            isCustomMedicine: item.isCustomMedicine,
          })
          .run();
      }

      recordAuditEvent(txDb, {
        action: 'prescription.duplicate_draft',
        entityType: 'prescription',
        entityId: inserted.id,
        metadata: { parentPrescriptionId: source.id, itemCount: source.items.length },
      });

      return inserted.id;
    });

    const created = this.getById(newId);
    if (!created) throw new Error('PRESCRIPTION_NOT_FOUND');
    return created;
  }

  archive(id: number): PrescriptionRecord {
    const now = new Date().toISOString();
    this.db.transaction((tx) => {
      const existing = tx.select().from(prescriptions).where(eq(prescriptions.id, id)).get();
      if (!existing) throw new Error('PRESCRIPTION_NOT_FOUND');

      tx.update(prescriptions)
        .set({ isArchived: true, archivedAt: now, updatedAt: now })
        .where(eq(prescriptions.id, id))
        .run();

      tx.insert(syncQueue)
        .values({
          entityType: 'prescription',
          entityId: String(id),
          operation: 'archive',
          payloadVersion: existing.revisionNumber,
          status: 'pending',
          attempts: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      recordAuditEvent(tx as unknown as DoctorCareDatabase, {
        action: 'prescription.archive',
        entityType: 'prescription',
        entityId: id,
      });
    });

    const updated = this.getById(id);
    if (!updated) throw new Error('PRESCRIPTION_NOT_FOUND');
    return updated;
  }

  restore(id: number): PrescriptionRecord {
    const now = new Date().toISOString();
    this.db.transaction((tx) => {
      const existing = tx.select().from(prescriptions).where(eq(prescriptions.id, id)).get();
      if (!existing) throw new Error('PRESCRIPTION_NOT_FOUND');

      tx.update(prescriptions)
        .set({ isArchived: false, archivedAt: null, updatedAt: now })
        .where(eq(prescriptions.id, id))
        .run();

      recordAuditEvent(tx as unknown as DoctorCareDatabase, {
        action: 'prescription.restore',
        entityType: 'prescription',
        entityId: id,
      });
    });

    const updated = this.getById(id);
    if (!updated) throw new Error('PRESCRIPTION_NOT_FOUND');
    return updated;
  }

  deletePermanent(id: number): { deleted: boolean; id: number } {
    this.db.transaction((tx) => {
      const existing = tx.select().from(prescriptions).where(eq(prescriptions.id, id)).get();
      if (!existing) throw new Error('PRESCRIPTION_NOT_FOUND');
      if (!existing.isArchived) {
        throw new Error('ONLY_ARCHIVED_PRESCRIPTIONS_CAN_BE_DELETED');
      }

      tx.delete(prescriptionItems).where(eq(prescriptionItems.prescriptionId, id)).run();
      tx.delete(prescriptionRevisions).where(eq(prescriptionRevisions.prescriptionId, id)).run();
      tx.delete(prescriptions).where(eq(prescriptions.id, id)).run();

      recordAuditEvent(tx as unknown as DoctorCareDatabase, {
        action: 'prescription.delete_permanent',
        entityType: 'prescription',
        entityId: id,
      });
    });

    return { deleted: true, id };
  }

  listRevisions(prescriptionId: number): PrescriptionRevisionRecord[] {
    return this.db
      .select()
      .from(prescriptionRevisions)
      .where(eq(prescriptionRevisions.prescriptionId, prescriptionId))
      .orderBy(desc(prescriptionRevisions.revisionNumber))
      .all();
  }
}
