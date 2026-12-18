// GramReport — submit-guest-complaint Edge Function (M2b)
//
// The only server path that creates a complaint without an authenticated
// session. It runs with the service role, so every input is validated here and
// again inside public.create_guest_complaint().
//
// Required secrets (Supabase dashboard → Edge Functions → Secrets):
//   SUPABASE_URL                 (provided automatically)
//   SUPABASE_SERVICE_ROLE_KEY    (provided automatically)
//   PUBLIC_SUBMISSION_PEPPER     long random string, never shipped to clients
// Optional:
//   ALLOWED_ORIGINS              comma-separated exact origins; "*" for local
//
// Deploy with JWT verification enabled (the browser sends the publishable
// key). Never expose this function with --no-verify-jwt in production.

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import {
  validateGuestSubmission,
  type GuestSubmissionPayload
} from '../_shared/guestSubmission.ts';

const MAX_BODY_BYTES = 3_500_000;

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const PEPPER = Deno.env.get('PUBLIC_SUBMISSION_PEPPER') ?? '';

const configuredOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);
const allowAllOrigins = configuredOrigins.includes('*');

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = allowAllOrigins || (origin !== null && configuredOrigins.includes(origin));
  return {
    ...(allowed
      ? { 'Access-Control-Allow-Origin': allowAllOrigins ? '*' : origin! }
      : {}),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  };
}

function json(
  body: unknown,
  status: number,
  origin: string | null
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      'Content-Type': 'application/json; charset=utf-8'
    }
  });
}

function clientIp(req: Request): string {
  // Supabase Edge Functions sit behind Cloudflare, which sets cf-connecting-ip
  // to the peer IP it observed and is not rotated across internal edge relays
  // (unlike the rightmost hop appended to x-forwarded-for).
  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  const realIp = req.headers.get('x-real-ip')?.trim();
  const forwarded = req.headers.get('x-forwarded-for') ?? '';
  const rightMost = forwarded
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .pop();
  return (cfIp || realIp || rightMost || 'unknown').slice(0, 128);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(value)
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function extensionFor(mimeType: string): string {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'jpg';
}

function mapDatabaseError(code: string | undefined, message: string): {
  status: number;
  body: { error: string; message: string };
} {
  if (code === 'PT429') {
    return {
      status: 429,
      body: {
        error: 'RATE_LIMITED',
        message: 'Too many complaint submissions. Please wait a few minutes and try again.'
      }
    };
  }
  if (code === '23505') {
    return {
      status: 409,
      body: {
        error: 'IDEMPOTENCY_CONFLICT',
        message: 'This submission reference is already in use. Please refresh and try again.'
      }
    };
  }
  if (code === '22023' || code === '23503') {
    return {
      status: 422,
      body: {
        error: 'INVALID_SUBMISSION',
        message: 'Some complaint details are invalid. Please review the form and try again.'
      }
    };
  }
  console.error('guest submission database error', code, message);
  return {
    status: 500,
    body: {
      error: 'SUBMISSION_FAILED',
      message: 'The complaint could not be saved. Please try again.'
    }
  };
}

Deno.serve(async (req: Request): Promise<Response> => {
  const origin = req.headers.get('origin');

  if (req.method === 'OPTIONS') {
    const allowed = allowAllOrigins || (origin !== null && configuredOrigins.includes(origin));
    return new Response(null, {
      status: allowed ? 204 : 403,
      headers: corsHeaders(origin)
    });
  }

  if (req.method !== 'POST') {
    return json({ error: 'METHOD_NOT_ALLOWED', message: 'Use POST.' }, 405, origin);
  }

  if (!allowAllOrigins && (origin === null || !configuredOrigins.includes(origin))) {
    return json({ error: 'ORIGIN_NOT_ALLOWED', message: 'Origin not allowed.' }, 403, origin);
  }

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY || !PEPPER) {
    console.error('guest submission misconfigured: missing required secrets');
    return json(
      { error: 'SERVICE_UNAVAILABLE', message: 'Guest submission is temporarily unavailable.' },
      503,
      origin
    );
  }

  const declaredLength = Number(req.headers.get('content-length') ?? '0');
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return json(
      { error: 'PAYLOAD_TOO_LARGE', message: 'The complaint or photo is too large.' },
      413,
      origin
    );
  }

  let payload: GuestSubmissionPayload;
  try {
    payload = (await req.json()) as GuestSubmissionPayload;
  } catch {
    return json({ error: 'INVALID_JSON', message: 'Malformed request body.' }, 400, origin);
  }

  const validated = validateGuestSubmission(payload);
  if (!validated.ok) {
    return json(
      {
        error: 'VALIDATION_FAILED',
        message: 'Some complaint details are invalid. Please review the form and try again.',
        fields: validated.errors
      },
      422,
      origin
    );
  }

  const value = validated.value;

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  // 1. Rate limit before any storage or database write.
  const clientKey = await sha256Hex(`${clientIp(req)}|gramreport-guest-submission-v1|${PEPPER}`);
  const { error: limitError } = await admin.rpc('consume_public_submission_attempt', {
    p_key: clientKey
  });

  if (limitError) {
    const mapped = mapDatabaseError(
      (limitError as { code?: string }).code,
      limitError.message
    );
    return json(mapped.body, mapped.status, origin);
  }

  // 2. Upload the photo first. If the database insert fails, remove it.
  let photoPath: string | null = null;
  let uploadedPhotoBytes = 0;

  if (value.photoBase64 && value.photoMimeType) {
    const bytes = decodeBase64(value.photoBase64);
    uploadedPhotoBytes = bytes.byteLength;

    if (bytes.byteLength === 0 || bytes.byteLength > 2_000_000) {
      return json(
        { error: 'PHOTO_TOO_LARGE', message: 'The photo is too large.' },
        422,
        origin
      );
    }

    photoPath = `guest/${crypto.randomUUID()}.${extensionFor(value.photoMimeType)}`;
    const { error: uploadError } = await admin.storage
      .from('complaint-photos')
      .upload(photoPath, bytes, {
        contentType: value.photoMimeType,
        cacheControl: '3600',
        upsert: false
      });

    if (uploadError) {
      console.error('guest submission photo upload failed', uploadError.message);
      return json(
        { error: 'PHOTO_UPLOAD_FAILED', message: 'The photo could not be uploaded. Please try again.' },
        502,
        origin
      );
    }
  }

  // 3. Atomic complaint + initial event + attachment metadata.
  const { data, error } = await admin.rpc('create_guest_complaint', {
    p_village_id: value.villageId,
    p_category: value.category,
    p_priority: value.priority,
    p_title: value.title,
    p_description: value.description,
    p_ward: value.ward,
    p_landmark: value.landmark,
    p_latitude: value.latitude,
    p_longitude: value.longitude,
    p_reporter_name: value.reporterName,
    p_reporter_phone: value.reporterPhone,
    p_client_submission_id: value.idempotencyKey,
    p_photo_storage_path: photoPath,
    p_photo_file_name: value.photoFileName,
    p_photo_file_size: photoPath ? uploadedPhotoBytes : null,
    p_photo_mime_type: value.photoMimeType
  });

  if (error) {
    if (photoPath) {
      await admin.storage.from('complaint-photos').remove([photoPath]);
    }
    const mapped = mapDatabaseError(
      (error as { code?: string }).code,
      error.message
    );
    return json(mapped.body, mapped.status, origin);
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row.id !== 'string' || typeof row.tracking_token !== 'string') {
    if (photoPath) {
      await admin.storage.from('complaint-photos').remove([photoPath]);
    }
    console.error('guest submission returned no complaint row');
    return json(
      { error: 'SUBMISSION_FAILED', message: 'The complaint could not be saved. Please try again.' },
      500,
      origin
    );
  }

  // A replay keeps the original row and photo. Delete the duplicate upload.
  if (row.is_duplicate && photoPath) {
    await admin.storage.from('complaint-photos').remove([photoPath]);
    photoPath = null;
  }

  return json(
    {
      complaint: {
        id: row.id,
        trackingToken: row.tracking_token,
        villageId: row.village_id,
        category: row.category,
        priority: row.priority,
        title: row.title,
        description: row.description,
        ward: row.ward,
        landmark: row.landmark,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        reporterName: row.reporter_name,
        reporterPhone: row.reporter_phone
      },
      isDuplicate: Boolean(row.is_duplicate)
    },
    200,
    origin
  );
});
