import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createDatabase, type DatabaseContext } from '../../src/main/db/client';
import { SecurityRepository } from '../../src/main/db/repositories/securityRepository';

describe('SecurityRepository (Phase 8 App Lock)', () => {
  let ctx: DatabaseContext;
  let repo: SecurityRepository;

  beforeEach(() => {
    ctx = createDatabase(':memory:');
    repo = new SecurityRepository(ctx.db);
  });

  afterEach(() => {
    ctx.close();
  });

  it('enables PIN lock with salted scrypt hash, verifies, updates, auto-locks, and disables', () => {
    const initial = repo.getStatus();
    expect(initial.enabled).toBe(false);
    expect(initial.hasPin).toBe(false);
    expect(initial.autoLockMinutes).toBe(0);

    // Enable PIN
    const enabled = repo.setPin('1234');
    expect(enabled.enabled).toBe(true);
    expect(enabled.hasPin).toBe(true);

    // Verify correct & wrong PINs
    expect(repo.verifyPin('1234')).toBe(true);
    expect(repo.verifyPin('9999')).toBe(false);

    // Changing PIN requires correct current PIN
    expect(() => repo.setPin('5678', '0000')).toThrow('INVALID_CURRENT_PIN');
    const changed = repo.setPin('5678', '1234');
    expect(changed.enabled).toBe(true);
    expect(repo.verifyPin('1234')).toBe(false);
    expect(repo.verifyPin('5678')).toBe(true);

    // Auto-lock timeout
    const timeout = repo.setAutoLockMinutes(15);
    expect(timeout.autoLockMinutes).toBe(15);

    // Disable requires correct current PIN
    expect(() => repo.disablePin('1234')).toThrow('INVALID_CURRENT_PIN');
    const disabled = repo.disablePin('5678');
    expect(disabled.enabled).toBe(false);
    expect(disabled.hasPin).toBe(false);
  });
});
