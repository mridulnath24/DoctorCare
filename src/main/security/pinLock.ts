import crypto from 'node:crypto';

const KEY_LENGTH = 64;
const SALT_BYTES = 16;

export interface HashedPin {
  hash: string;
  salt: string;
}

export function hashPin(pin: string): HashedPin {
  const salt = crypto.randomBytes(SALT_BYTES).toString('hex');
  const derived = crypto.scryptSync(pin, salt, KEY_LENGTH).toString('hex');
  return { hash: derived, salt };
}

export function verifyPinHash(pin: string, expectedHash: string, salt: string): boolean {
  if (!pin || !expectedHash || !salt) return false;
  try {
    const derived = crypto.scryptSync(pin, salt, KEY_LENGTH);
    const expected = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
