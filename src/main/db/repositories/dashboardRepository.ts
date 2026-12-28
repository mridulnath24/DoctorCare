import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { appointments, consultations, patients, prescriptions } from '../../../../database/schema';
import type { DashboardStats } from '../../../shared/types';
import type { DoctorCareDatabase } from '../client';

export class DashboardRepository {
  constructor(private readonly db: DoctorCareDatabase) {}

  getStats(): DashboardStats {
    const now = new Date();
    const todayPrefix = now.toISOString().slice(0, 10);
    const monthPrefix = now.toISOString().slice(0, 7);

    const totalPatients =
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(patients)
        .where(eq(patients.isArchived, false))
        .get()?.count ?? 0;

    const todayPatients =
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(patients)
        .where(
          and(
            eq(patients.isArchived, false),
            sql`substr(${patients.registeredAt}, 1, 10) = ${todayPrefix}`
          )
        )
        .get()?.count ?? 0;

    const todayConsultations =
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(consultations)
        .where(
          and(
            eq(consultations.isArchived, false),
            sql`substr(${consultations.visitDate}, 1, 10) = ${todayPrefix}`
          )
        )
        .get()?.count ?? 0;

    const monthConsultations =
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(consultations)
        .where(
          and(
            eq(consultations.isArchived, false),
            sql`substr(${consultations.visitDate}, 1, 7) = ${monthPrefix}`
          )
        )
        .get()?.count ?? 0;

    const totalPrescriptions =
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(prescriptions)
        .where(eq(prescriptions.isArchived, false))
        .get()?.count ?? 0;

    const upcomingAppointmentsCount =
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(appointments)
        .where(
          and(
            eq(appointments.status, 'scheduled'),
            gte(appointments.scheduledAt, now.toISOString())
          )
        )
        .get()?.count ?? 0;

    const recentPatients = this.db
      .select()
      .from(patients)
      .where(eq(patients.isArchived, false))
      .orderBy(desc(patients.createdAt))
      .limit(5)
      .all();

    const recentConsultationRows = this.db
      .select({
        consultation: consultations,
        patientName: patients.fullName,
        patientCode: patients.patientCode,
      })
      .from(consultations)
      .innerJoin(patients, eq(consultations.patientId, patients.id))
      .where(eq(consultations.isArchived, false))
      .orderBy(desc(consultations.visitDate), desc(consultations.id))
      .limit(5)
      .all();

    return {
      totalPatients: Number(totalPatients),
      todayPatients: Number(todayPatients),
      todayConsultations: Number(todayConsultations),
      totalPrescriptions: Number(totalPrescriptions),
      monthConsultations: Number(monthConsultations),
      recentPatients,
      recentConsultations: recentConsultationRows.map((r) => ({
        ...r.consultation,
        patientName: r.patientName,
        patientCode: r.patientCode,
      })),
      upcomingAppointmentsCount: Number(upcomingAppointmentsCount),
    };
  }
}
