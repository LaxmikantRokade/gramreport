import { describe, expect, it } from 'vitest';
import {
  generateIdempotencyKey,
  generateTrackingToken,
  isSecureTrackingToken
} from '../ids';

describe('tracking identifiers', () => {
  it('generates a 128-bit server-format tracking token', () => {
    const token = generateTrackingToken();
    expect(token).toMatch(/^TRK-[0-9a-f]{32}$/);
    expect(isSecureTrackingToken(token)).toBe(true);
  });

  it('does not repeat tokens', () => {
    const tokens = new Set(Array.from({ length: 200 }, () => generateTrackingToken()));
    expect(tokens.size).toBe(200);
  });

  it('keeps idempotency keys separate from tracking tokens and matches Edge regex', () => {
    const key = generateIdempotencyKey('OFFLINE');
    expect(key.startsWith('OFFLINE-')).toBe(true);
    expect(key).toMatch(/^[A-Z]{2,16}-\d{10,}-[0-9a-f]{32}$/);
    expect(isSecureTrackingToken(key)).toBe(false);
  });

  it('rejects legacy low-entropy tokens', () => {
    expect(isSecureTrackingToken('TRK-1234-422')).toBe(false);
    expect(isSecureTrackingToken('TRK-1234567890')).toBe(false);
    expect(isSecureTrackingToken('')).toBe(false);
  });
});
