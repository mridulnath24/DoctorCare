import { and, desc, eq, gte, sql } from 'drizzle-orm';
import {
  appointments,
  consultations,
  medicines,
  patients,
  prescriptionItems,
  prescriptions,
} from '../../../../database/schema';
import type { ReportSummary } from '../../../shared/types';
import type { DoctorCareDatabase } from '../client';

export class ReportRepository {
  constructor(private readonly db: DoctorCareDatabase) {}

  getSummary(days = 30): ReportSummary {
    const useRange = days > 0;
    const cutoffDate = useRange
      ? new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      : '0000-01-01';
    const cutoffIso = `${cutoffDate}T00:00:00`;

    const totalPatients = Number(
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(patients)
        .where(eq(patients.isArchived, false))
        .get()?.count ?? 0
    );

    const newPatients = Number(
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(patients)
        .where(
          useRange
            ? and(eq(patients.isArchived, false), gte(patients.createdAt, cutoffIso))
            : eq(patients.isArchived, false)
        )
        .get()?.count ?? 0
    );

    const totalConsultations = Number(
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(consultations)
        .where(
          useRange
            ? and(eq(consultations.isArchived, false), gte(consultations.visitDate, cutoffDate))
            : eq(consultations.isArchived, false)
        )
        .get()?.count ?? 0
    );

    const totalPrescriptions = Number(
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(prescriptions)
        .where(
          useRange
            ? and(
                eq(prescriptions.isArchived, false),
                gte(prescriptions.prescriptionDate, cutoffDate)
              )
            : eq(prescriptions.isArchived, false)
        )
        .get()?.count ?? 0
    );

    const finalizedPrescriptions = Number(
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(prescriptions)
        .where(
          useRange
            ? and(
                eq(prescriptions.isArchived, false),
                eq(prescriptions.status, 'finalized'),
                gte(prescriptions.prescriptionDate, cutoffDate)
              )
            : and(eq(prescriptions.isArchived, false), eq(prescriptions.status, 'finalized'))
        )
        .get()?.count ?? 0
    );

    const draftPrescriptions = Math.max(0, totalPrescriptions - finalizedPrescriptions);

    const totalAppointments = Number(
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(appointments)
        .where(useRange ? gte(appointments.scheduledAt, cutoffDate) : undefined)
        .get()?.count ?? 0
    );

    const activeMedicines = Number(
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(medicines)
        .where(eq(medicines.isArchived, false))
        .get()?.count ?? 0
    );

    const genderRows = this.db
      .select({
        gender: patients.gender,
        count: sql<number>`count(*)`,
      })
      .from(patients)
      .where(eq(patients.isArchived, false))
      .groupBy(patients.gender)
      .all();

    const genderBreakdown = {
      male: Number(genderRows.find((r) => r.gender === 'male')?.count ?? 0),
      female: Number(genderRows.find((r) => r.gender === 'female')?.count ?? 0),
      other: Number(genderRows.find((r) => r.gender === 'other')?.count ?? 0),
    };

    const topMedicines = this.db
      .select({
        medicineName: prescriptionItems.medicineName,
        genericName: prescriptionItems.genericName,
        count: sql<number>`count(*)`,
      })
      .from(prescriptionItems)
      .innerJoin(prescriptions, eq(prescriptionItems.prescriptionId, prescriptions.id))
      .where(
        useRange
          ? and(
              eq(prescriptions.isArchived, false),
              gte(prescriptions.prescriptionDate, cutoffDate)
            )
          : eq(prescriptions.isArchived, false)
      )
      .groupBy(prescriptionItems.medicineName, prescriptionItems.genericName)
      .orderBy(desc(sql`count(*)`))
      .limit(10)
      .all()
      .map((r) => ({
        medicineName: r.medicineName,
        genericName: r.genericName ?? null,
        count: Number(r.count),
      }));

    // Daily activity map combining consultations & prescriptions
    const consultByDay = this.db
      .select({
        day: sql<string>`substr(${consultations.visitDate}, 1, 10)`,
        count: sql<number>`count(*)`,
      })
      .from(consultations)
      .where(
        useRange
          ? and(eq(consultations.isArchived, false), gte(consultations.visitDate, cutoffDate))
          : eq(consultations.isArchived, false)
      )
      .groupBy(sql`substr(${consultations.visitDate}, 1, 10)`)
      .all();

    const rxByDay = this.db
      .select({
        day: sql<string>`substr(${prescriptions.prescriptionDate}, 1, 10)`,
        count: sql<number>`count(*)`,
      })
      .from(prescriptions)
      .where(
        useRange
          ? and(
              eq(prescriptions.isArchived, false),
              gte(prescriptions.prescriptionDate, cutoffDate)
            )
          : eq(prescriptions.isArchived, false)
      )
      .groupBy(sql`substr(${prescriptions.prescriptionDate}, 1, 10)`)
      .all();

    const dayMap = new Map<string, { date: string; consultations: number; prescriptions: number }>();
    for (const r of consultByDay) {
      if (!r.day) continue;
      dayMap.set(r.day, { date: r.day, consultations: Number(r.count), prescriptions: 0 });
    }
    for (const r of rxByDay) {
      if (!r.day) continue;
      const existing = dayMap.get(r.day) ?? { date: r.day, consultations: 0, prescriptions: 0 };
      existing.prescriptions = Number(r.count);
      dayMap.set(r.day, existing);
    }

    const dailyActivity = Array.from(dayMap.values())
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 30);

    return {
      days,
      totalPatients,
      newPatients,
      totalConsultations,
      totalPrescriptions,
      finalizedPrescriptions,
      draftPrescriptions,
      totalAppointments,
      activeMedicines,
      genderBreakdown,
      topMedicines,
      dailyActivity,
    };
  }
}
