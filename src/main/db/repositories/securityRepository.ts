import { eq } from 'drizzle-orm';
import { appSettings } from '../../../../database/schema';
import type { SecurityStatus } from '../../../shared/types';
import { hashPin, verifyPinHash } from '../../security/pinLock';
import type { DoctorCareDatabase } from '../client';
import { recordAuditEvent } from './auditRepository';

const KEYS = {
  enabled: 'security.pinEnabled',
  hash: 'security.pinHash',
  salt: 'security.pinSalt',
  autoLockMinutes: 'security.autoLockMinutes',
} as const;

export class SecurityRepository {
  constructor(private readonly db: DoctorCareDatabase) {}

  private getMap(): Record<string, string> {
    const rows = this.db.select().from(appSettings).all();
    const map: Record<string, string> = {};
    for (const r of rows) {
      map[r.key] = r.value;
    }
    return map;
  }

  private upsert(key: string, value: string, now: string): void {
    const existing = this.db.select().from(appSettings).where(eq(appSettings.key, key)).get();
    if (existing) {
      this.db.update(appSettings).set({ value, updatedAt: now }).where(eq(appSettings.key, key)).run();
    } else {
      this.db.insert(appSettings).values({ key, value, updatedAt: now }).run();
    }
  }

  getStatus(): SecurityStatus {
    const map = this.getMap();
    const hasPin = Boolean(map[KEYS.hash] && map[KEYS.salt]);
    const enabled = hasPin && map[KEYS.enabled] === 'true';
    const rawMins = Number(map[KEYS.autoLockMinutes] ?? '0');
    const autoLockMinutes = Number.isFinite(rawMins) && rawMins >= 0 ? rawMins : 0;
    return { enabled, hasPin, autoLockMinutes };
  }

  verifyPin(pin: string): boolean {
    const map = this.getMap();
    const hash = map[KEYS.hash] ?? '';
    const salt = map[KEYS.salt] ?? '';
    if (!hash || !salt) return false;
    const ok = verifyPinHash(pin, hash, salt);
    recordAuditEvent(this.db, {
      action: ok ? 'security.unlock_success' : 'security.unlock_failed',
      entityType: 'security',
    });
    return ok;
  }

  setPin(newPin: string, currentPin?: string | null): SecurityStatus {
    const status = this.getStatus();
    if (status.enabled) {
      if (!currentPin || !this.verifyPin(currentPin)) {
        throw new Error('INVALID_CURRENT_PIN');
      }
    }
    const now = new Date().toISOString();
    const { hash, salt } = hashPin(newPin);
    this.upsert(KEYS.hash, hash, now);
    this.upsert(KEYS.salt, salt, now);
    this.upsert(KEYS.enabled, 'true', now);
    recordAuditEvent(this.db, {
      action: status.hasPin ? 'security.pin_changed' : 'security.pin_enabled',
      entityType: 'security',
    });
    return this.getStatus();
  }

  disablePin(currentPin: string): SecurityStatus {
    const status = this.getStatus();
    if (status.enabled && !this.verifyPin(currentPin)) {
      throw new Error('INVALID_CURRENT_PIN');
    }
    const now = new Date().toISOString();
    this.upsert(KEYS.enabled, 'false', now);
    this.upsert(KEYS.hash, '', now);
    this.upsert(KEYS.salt, '', now);
    recordAuditEvent(this.db, {
      action: 'security.pin_disabled',
      entityType: 'security',
    });
    return this.getStatus();
  }

  setAutoLockMinutes(minutes: number): SecurityStatus {
    const safe = Math.max(0, Math.min(240, Math.floor(minutes)));
    const now = new Date().toISOString();
    this.upsert(KEYS.autoLockMinutes, String(safe), now);
    return this.getStatus();
  }
}
