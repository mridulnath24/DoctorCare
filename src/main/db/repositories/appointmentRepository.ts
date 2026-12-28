import { and, asc, desc, eq, gte, like, or, sql } from 'drizzle-orm';
import { appointments, patients } from '../../../../database/schema';
import type { AppointmentRecord, AppointmentStats } from '../../../shared/types';
import {
  createAppointmentSchema,
  updateAppointmentSchema,
  type CreateAppointmentInput,
  type ListAppointmentsInput,
  type UpdateAppointmentInput,
} from '../../../shared/validation/appointment';
import type { DoctorCareDatabase } from '../client';
import { recordAuditEvent } from './auditRepository';

function getTodayBounds(): { start: string; end: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return {
    start: `${y}-${m}-${d}T00:00`,
    end: `${y}-${m}-${d}T23:59:59`,
  };
}

export class AppointmentRepository {
  constructor(private readonly db: DoctorCareDatabase) {}

  getStats(): AppointmentStats {
    const { start, end } = getTodayBounds();
    const today = Number(
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(appointments)
        .where(and(gte(appointments.scheduledAt, start), sql`${appointments.scheduledAt} <= ${end}`))
        .get()?.count ?? 0
    );
    const scheduled = Number(
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(appointments)
        .where(and(eq(appointments.status, 'scheduled'), gte(appointments.scheduledAt, start)))
        .get()?.count ?? 0
    );
    const completed = Number(
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(appointments)
        .where(eq(appointments.status, 'completed'))
        .get()?.count ?? 0
    );
    const cancelled = Number(
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(appointments)
        .where(eq(appointments.status, 'cancelled'))
        .get()?.count ?? 0
    );
    return { today, scheduled, completed, cancelled };
  }

  list(input: Partial<ListAppointmentsInput>): { items: AppointmentRecord[]; total: number } {
    const conditions = [];
    const { start, end } = getTodayBounds();

    if (input.status && input.status !== 'all') {
      conditions.push(eq(appointments.status, input.status));
    }

    if (input.scope === 'today') {
      conditions.push(gte(appointments.scheduledAt, start));
      conditions.push(sql`${appointments.scheduledAt} <= ${end}`);
    } else if (input.scope === 'upcoming') {
      conditions.push(gte(appointments.scheduledAt, start));
    }

    if (input.search?.trim()) {
      const pattern = `%${input.search.trim()}%`;
      conditions.push(
        or(
          like(patients.fullName, pattern),
          like(patients.banglaName, pattern),
          like(patients.patientCode, pattern),
          like(patients.phone, pattern),
          like(appointments.notes, pattern)
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const totalRow = this.db
      .select({ count: sql<number>`count(*)` })
      .from(appointments)
      .innerJoin(patients, eq(appointments.patientId, patients.id))
      .where(whereClause)
      .get();

    const rows = this.db
      .select({
        id: appointments.id,
        patientId: appointments.patientId,
        patientName: patients.fullName,
        patientCode: patients.patientCode,
        patientPhone: patients.phone,
        scheduledAt: appointments.scheduledAt,
        status: appointments.status,
        notes: appointments.notes,
        createdAt: appointments.createdAt,
        updatedAt: appointments.updatedAt,
      })
      .from(appointments)
      .innerJoin(patients, eq(appointments.patientId, patients.id))
      .where(whereClause)
      .orderBy(
        input.scope === 'upcoming' || input.scope === 'today'
          ? asc(appointments.scheduledAt)
          : desc(appointments.scheduledAt)
      )
      .limit(input.limit ?? 200)
      .offset(input.offset ?? 0)
      .all();

    return { items: rows, total: Number(totalRow?.count ?? 0) };
  }

  getById(id: number): AppointmentRecord | null {
    const row = this.db
      .select({
        id: appointments.id,
        patientId: appointments.patientId,
        patientName: patients.fullName,
        patientCode: patients.patientCode,
        patientPhone: patients.phone,
        scheduledAt: appointments.scheduledAt,
        status: appointments.status,
        notes: appointments.notes,
        createdAt: appointments.createdAt,
        updatedAt: appointments.updatedAt,
      })
      .from(appointments)
      .innerJoin(patients, eq(appointments.patientId, patients.id))
      .where(eq(appointments.id, id))
      .get();
    return row ?? null;
  }

  create(input: CreateAppointmentInput): AppointmentRecord {
    const parsed = createAppointmentSchema.parse(input);
    const patient = this.db
      .select({ id: patients.id })
      .from(patients)
      .where(eq(patients.id, parsed.patientId))
      .get();
    if (!patient) {
      throw new Error('PATIENT_NOT_FOUND');
    }

    const now = new Date().toISOString();
    const inserted = this.db
      .insert(appointments)
      .values({
        patientId: parsed.patientId,
        scheduledAt: parsed.scheduledAt,
        status: parsed.status ?? 'scheduled',
        notes: parsed.notes ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .get();

    recordAuditEvent(this.db, {
      action: 'appointment.create',
      entityType: 'appointment',
      entityId: String(inserted.id),
      metadata: { status: inserted.status },
    });

    return this.getById(inserted.id)!;
  }

  update(input: UpdateAppointmentInput): AppointmentRecord {
    const parsed = updateAppointmentSchema.parse(input);
    const existing = this.db
      .select()
      .from(appointments)
      .where(eq(appointments.id, parsed.id))
      .get();
    if (!existing) {
      throw new Error('APPOINTMENT_NOT_FOUND');
    }

    const now = new Date().toISOString();
    this.db
      .update(appointments)
      .set({
        patientId: parsed.patientId ?? existing.patientId,
        scheduledAt: parsed.scheduledAt ?? existing.scheduledAt,
        status: parsed.status ?? existing.status,
        notes: parsed.notes !== undefined ? parsed.notes : existing.notes,
        updatedAt: now,
      })
      .where(eq(appointments.id, parsed.id))
      .run();

    recordAuditEvent(this.db, {
      action: 'appointment.update',
      entityType: 'appointment',
      entityId: String(parsed.id),
      metadata: { status: parsed.status ?? existing.status },
    });

    return this.getById(parsed.id)!;
  }

  delete(id: number): { deleted: boolean } {
    const existing = this.db
      .select({ id: appointments.id })
      .from(appointments)
      .where(eq(appointments.id, id))
      .get();
    if (!existing) {
      throw new Error('APPOINTMENT_NOT_FOUND');
    }
    this.db.delete(appointments).where(eq(appointments.id, id)).run();
    recordAuditEvent(this.db, {
      action: 'appointment.delete',
      entityType: 'appointment',
      entityId: String(id),
    });
    return { deleted: true };
  }
}
