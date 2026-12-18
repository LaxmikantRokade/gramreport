/**
 * Identifier helpers shared by the local demo layer and the Supabase service.
 *
 * Tracking tokens are bearer credentials: whoever holds the token can read the
 * complaint. They must therefore be high entropy and must never be derived
 * from timestamps, phone numbers or retry keys.
 */

const HEX = '0123456789abcdef';

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  const cryptoObj = globalThis.crypto;

  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    cryptoObj.getRandomValues(bytes);
    return bytes;
  }

  // Fallback only for old browsers / test environments without Web Crypto.
  // The server (M1) overwrites every client-supplied token in live mode.
  for (let i = 0; i < length; i++) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

/** 128-bit tracking token in the server format: `TRK-<32 lowercase hex>`. */
export function generateTrackingToken(): string {
  const bytes = randomBytes(16);
  let token = 'TRK-';
  for (let i = 0; i < bytes.length; i++) {
    token += HEX[bytes[i] >> 4] + HEX[bytes[i] & 0x0f];
  }
  return token;
}

/**
 * Idempotency key for one submission attempt. Stable across retries of the
 * same submission, never shown to the user and never used as a token.
 * Matches server validation `^[A-Z]{2,16}-\d{10,}-[0-9a-f]{32}$`.
 */
export function generateIdempotencyKey(prefix = 'IDEM'): string {
  const bytes = randomBytes(16);
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += HEX[bytes[i] >> 4] + HEX[bytes[i] & 0x0f];
  }
  return `${prefix}-${Date.now()}-${suffix}`;
}

/** True for a server-issued tracking token (M1 format). */
export function isSecureTrackingToken(value: string): boolean {
  return /^TRK-[0-9a-f]{32}$/.test(value);
}
