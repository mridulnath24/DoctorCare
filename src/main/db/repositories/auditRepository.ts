import { auditEvents } from '../../../../database/schema';
import type { DoctorCareDatabase } from '../client';

export interface AuditEventInput {
  action: string;
  entityType: string;
  entityId?: string | number | null;
  /** Strictly non-PHI metadata only (e.g., field count, status, reason). */
  metadata?: Record<string, string | number | boolean | null>;
}

export function recordAuditEvent(db: DoctorCareDatabase, input: AuditEventInput): void {
  db.insert(auditEvents)
    .values({
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId !== undefined && input.entityId !== null ? String(input.entityId) : null,
      metadataJson: input.metadata ? JSON.stringify(input.metadata) : null,
      createdAt: new Date().toISOString(),
    })
    .run();
}
