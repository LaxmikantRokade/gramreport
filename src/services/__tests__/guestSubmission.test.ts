import { describe, expect, it } from 'vitest';
import {
  base64DecodedBytes,
  sniffImageMime,
  validateGuestSubmission
} from '../../../supabase/functions/_shared/guestSubmission';

const valid = {
  villageId: 'shirur-rural',
  category: 'water',
  priority: 'high',
  title: 'Broken water pipeline',
  description: 'Water is leaking continuously near the school gate.',
  ward: 'ward-shirur-01',
  landmark: 'Near ZP School',
  latitude: 18.8256,
  longitude: 74.3789,
  reporterName: 'Test Citizen',
  reporterPhone: '9876543210',
  idempotencyKey: 'IDEM-1730000000000-0123456789abcdef0123456789abcdef',
  photoBase64: '/9j/AAA=',
  photoMimeType: 'image/jpeg',
  photoFileName: 'photo.jpg'
};

describe('guest submission validation', () => {
  it('accepts a valid payload and normalises fields', () => {
    const result = validateGuestSubmission(valid);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.title).toBe('Broken water pipeline');
    expect(result.value.reporterPhone).toBe('9876543210');
    expect(result.value.photoMimeType).toBe('image/jpeg');
    expect(result.value.photoSizeBytes).toBe(5);
  });

  it('rejects unknown categories, priorities and status-like values', () => {
    const result = validateGuestSubmission({ ...valid, category: 'hacking', priority: 'extreme' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toContain('category');
    expect(result.errors).toContain('priority');
  });

  it('enforces title and description lengths', () => {
    const result = validateGuestSubmission({
      ...valid,
      title: 'abc',
      description: 'short'
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toContain('title');
    expect(result.errors).toContain('description');
  });

  it('rejects weak or malformed idempotency keys', () => {
    for (const key of ['', '1234', 'IDEM-1-abc', 'IDEM-1730000000000-xyz']) {
      const result = validateGuestSubmission({ ...valid, idempotencyKey: key });
      expect(result.ok).toBe(false);
    }
  });

  it('rejects out-of-range coordinates', () => {
    const result = validateGuestSubmission({
      ...valid,
      latitude: 91,
      longitude: -181
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toContain('latitude');
    expect(result.errors).toContain('longitude');
  });

  it('rejects a photo whose declared mime does not match its bytes', () => {
    const result = validateGuestSubmission({
      ...valid,
      photoBase64: '/9j/AAA=',
      photoMimeType: 'image/png'
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toContain('photoMimeType');
  });

  it('rejects non-image bytes even when declared as an image', () => {
    const result = validateGuestSubmission({
      ...valid,
      photoBase64: 'aGVsbG8gd29ybGQ=',
      photoMimeType: 'image/jpeg'
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toContain('photoMimeType');
  });

  it('rejects photos above the 2 MB decoded limit', () => {
    const oversized = 'A'.repeat(2_800_000);
    const result = validateGuestSubmission({
      ...valid,
      photoBase64: oversized,
      photoMimeType: 'image/jpeg'
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toContain('photoSize');
  });

  it('accepts absent optional photo and phone', () => {
    const result = validateGuestSubmission({
      ...valid,
      photoBase64: undefined,
      photoMimeType: undefined,
      photoFileName: undefined,
      reporterPhone: undefined,
      reporterName: undefined
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.photoBase64).toBeNull();
    expect(result.value.reporterPhone).toBeNull();
    expect(result.value.reporterName).toBe('नागरिक (Guest)');
  });
});

describe('image byte helpers', () => {
  it('computes decoded base64 size', () => {
    expect(base64DecodedBytes('')).toBe(0);
    expect(base64DecodedBytes('/9j/AAA=')).toBe(5);
    expect(base64DecodedBytes('aGVsbG8=')).toBe(5);
  });

  it('sniffs jpeg, png and webp magic bytes', () => {
    expect(sniffImageMime('/9j/AAA=')).toBe('image/jpeg');
    expect(sniffImageMime('iVBORw==')).toBe('image/png');
    expect(sniffImageMime('UklGRgAAAABXRUJQ')).toBe('image/webp');
    expect(sniffImageMime('aGVsbG8=')).toBeNull();
  });
});
