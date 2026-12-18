/**
 * Validation shared by the guest-submission Edge Function and the client.
 *
 * This file is intentionally free of Deno, Node and browser APIs so it can be
 * unit-tested with Vitest and bundled by the Edge Function.
 */

export const GUEST_CATEGORIES = [
  'road',
  'water',
  'electricity',
  'waste',
  'cleanliness',
  'other'
] as const;

export const GUEST_PRIORITIES = ['normal', 'high', 'urgent'] as const;

export const GUEST_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const GUEST_MAX_PHOTO_BYTES = 2_000_000;
export const GUEST_MAX_TITLE = 255;
export const GUEST_MAX_DESCRIPTION = 5000;
export const GUEST_MAX_NAME = 255;
export const GUEST_MAX_LANDMARK = 255;
export const GUEST_MAX_WARD = 100;
export const GUEST_MAX_IDEMPOTENCY = 96;

export interface GuestSubmissionPayload {
  villageId?: unknown;
  category?: unknown;
  priority?: unknown;
  title?: unknown;
  description?: unknown;
  ward?: unknown;
  landmark?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  reporterName?: unknown;
  reporterPhone?: unknown;
  idempotencyKey?: unknown;
  photoBase64?: unknown;
  photoMimeType?: unknown;
  photoFileName?: unknown;
}

export interface GuestSubmissionValue {
  villageId: string;
  category: (typeof GUEST_CATEGORIES)[number];
  priority: (typeof GUEST_PRIORITIES)[number];
  title: string;
  description: string;
  ward: string;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  reporterName: string;
  reporterPhone: string | null;
  idempotencyKey: string;
  photoBase64: string | null;
  photoMimeType: (typeof GUEST_PHOTO_MIME_TYPES)[number] | null;
  photoFileName: string | null;
  photoSizeBytes: number;
}

export type GuestValidationResult =
  | { ok: true; value: GuestSubmissionValue }
  | { ok: false; errors: string[] };

const IDEMPOTENCY_RE = /^[A-Z]{2,16}-\d{10,}-[0-9a-f]{32}$/;
const VILLAGE_RE = /^[a-z0-9][a-z0-9-]{0,99}$/;
const PHONE_RE = /^[0-9]{10}$/;
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function optionalText(value: unknown): string | null {
  const cleaned = text(value);
  return cleaned ? cleaned : null;
}

export function base64DecodedBytes(base64: string): number {
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  if (!clean) return 0;
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

/**
 * Detect the real image type from magic bytes. Never trust the client MIME
 * header alone: the storage bucket serves the declared type.
 */
export function sniffImageMime(base64: string): string | null {
  let head: string;
  try {
    head = atob(base64.slice(0, 32));
  } catch {
    return null;
  }

  const bytes = Array.from(head, (char) => char.charCodeAt(0));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export function validateGuestSubmission(
  payload: GuestSubmissionPayload
): GuestValidationResult {
  const errors: string[] = [];

  const villageId = text(payload.villageId);
  if (!VILLAGE_RE.test(villageId)) errors.push('villageId');

  const category = text(payload.category) as GuestSubmissionValue['category'];
  if (!GUEST_CATEGORIES.includes(category)) errors.push('category');

  const priority = text(payload.priority) as GuestSubmissionValue['priority'];
  if (!GUEST_PRIORITIES.includes(priority)) errors.push('priority');

  const title = text(payload.title);
  if (title.length < 5 || title.length > GUEST_MAX_TITLE) errors.push('title');

  const description = text(payload.description);
  if (
    description.length < 10 ||
    description.length > GUEST_MAX_DESCRIPTION
  ) {
    errors.push('description');
  }

  const ward = text(payload.ward);
  if (ward.length < 1 || ward.length > GUEST_MAX_WARD) errors.push('ward');

  const landmark = optionalText(payload.landmark);
  if (landmark && landmark.length > GUEST_MAX_LANDMARK) errors.push('landmark');

  const reporterName = optionalText(payload.reporterName) || 'नागरिक (Guest)';
  if (reporterName.length > GUEST_MAX_NAME) errors.push('reporterName');

  const reporterPhone = optionalText(payload.reporterPhone);
  if (reporterPhone && !PHONE_RE.test(reporterPhone.replace(/[^0-9]/g, ''))) {
    errors.push('reporterPhone');
  }

  const idempotencyKey = text(payload.idempotencyKey);
  if (
    idempotencyKey.length < 16 ||
    idempotencyKey.length > GUEST_MAX_IDEMPOTENCY ||
    !IDEMPOTENCY_RE.test(idempotencyKey)
  ) {
    errors.push('idempotencyKey');
  }

  let latitude: number | null = null;
  let longitude: number | null = null;
  if (payload.latitude !== undefined && payload.latitude !== null) {
    const parsed = Number(payload.latitude);
    if (!Number.isFinite(parsed) || parsed < -90 || parsed > 90) {
      errors.push('latitude');
    } else {
      latitude = parsed;
    }
  }
  if (payload.longitude !== undefined && payload.longitude !== null) {
    const parsed = Number(payload.longitude);
    if (!Number.isFinite(parsed) || parsed < -180 || parsed > 180) {
      errors.push('longitude');
    } else {
      longitude = parsed;
    }
  }

  let photoBase64: string | null = null;
  let photoMimeType: GuestSubmissionValue['photoMimeType'] = null;
  let photoFileName: string | null = null;
  let photoSizeBytes = 0;

  if (payload.photoBase64 !== undefined && payload.photoBase64 !== null && payload.photoBase64 !== '') {
    if (typeof payload.photoBase64 !== 'string') {
      errors.push('photoBase64');
    } else {
      const raw = payload.photoBase64.replace(/^data:[^,]+,/, '').replace(/\s+/g, '');
      if (!BASE64_RE.test(raw)) {
        errors.push('photoBase64');
      } else {
        photoSizeBytes = base64DecodedBytes(raw);
        if (photoSizeBytes > GUEST_MAX_PHOTO_BYTES) {
          errors.push('photoSize');
        } else {
          const sniffed = sniffImageMime(raw);
          const declared = text(payload.photoMimeType).toLowerCase();
          if (
            !sniffed ||
            !GUEST_PHOTO_MIME_TYPES.includes(
              sniffed as (typeof GUEST_PHOTO_MIME_TYPES)[number]
            )
          ) {
            errors.push('photoMimeType');
          } else if (declared && declared !== sniffed) {
            errors.push('photoMimeType');
          } else {
            photoBase64 = raw;
            photoMimeType = sniffed as GuestSubmissionValue['photoMimeType'];
            const rawName = text(payload.photoFileName) || 'complaint.jpg';
            photoFileName = rawName.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120);
          }
        }
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors: Array.from(new Set(errors)) };
  }

  return {
    ok: true,
    value: {
      villageId,
      category,
      priority,
      title,
      description,
      ward,
      landmark,
      latitude,
      longitude,
      reporterName,
      reporterPhone: reporterPhone ? reporterPhone.replace(/[^0-9]/g, '') : null,
      idempotencyKey,
      photoBase64,
      photoMimeType,
      photoFileName,
      photoSizeBytes
    }
  };
}
