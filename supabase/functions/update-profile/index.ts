// GramReport — update-profile Edge Function (M4)
//
// Enforces field-level authorization and server-side validation for Resident
// profile edits (name, active ward, preferredLanguage) and Staff self-edits
// (display name and/or authenticated passcode rotation).

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import { buildStaffAuthEmail } from '../_shared/staffProvisioning.ts';
import { validateProfileUpdatePayload } from '../_shared/profileUpdate.ts';

const MAX_BODY_BYTES = 16_384;

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

const configuredOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);
const allowAllOrigins = configuredOrigins.includes('*');

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = allowAllOrigins || (origin !== null && configuredOrigins.includes(origin));
  return {
    ...(allowed ? { 'Access-Control-Allow-Origin': allowAllOrigins ? '*' : origin! } : {}),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
}

function json(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

Deno.serve(async (req: Request): Promise<Response> => {
  const origin = req.headers.get('origin');

  if (req.method === 'OPTIONS') {
    const allowed = allowAllOrigins || (origin !== null && configuredOrigins.includes(origin));
    return new Response(null, {
      status: allowed ? 204 : 403,
      headers: corsHeaders(origin),
    });
  }

  if (req.method !== 'POST') {
    return json({ error: 'METHOD_NOT_ALLOWED', message: 'Use POST.' }, 405, origin);
  }

  if (!allowAllOrigins && (origin === null || !configuredOrigins.includes(origin))) {
    return json({ error: 'ORIGIN_NOT_ALLOWED', message: 'Origin not allowed.' }, 403, origin);
  }

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return json({ error: 'SERVICE_UNAVAILABLE', message: 'Profile service unavailable.' }, 503, origin);
  }

  const authHeader = req.headers.get('authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return json({ error: 'UNAUTHORIZED', message: 'Authentication required.' }, 401, origin);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) {
    return json({ error: 'UNAUTHORIZED', message: 'Invalid or expired session.' }, 401, origin);
  }

  const declaredLength = Number(req.headers.get('content-length') ?? '0');
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return json({ error: 'PAYLOAD_TOO_LARGE', message: 'Request too large.' }, 413, origin);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'INVALID_JSON', message: 'Malformed request body.' }, 400, origin);
  }

  const validated = validateProfileUpdatePayload(body);
  if (!validated.ok) {
    if (validated.forbiddenFields.length > 0) {
      return json(
        {
          error: 'FORBIDDEN_FIELD',
          message: 'Immutable or privileged fields cannot be modified through profile update.',
          fields: validated.forbiddenFields,
        },
        403,
        origin,
      );
    }
    return json(
      {
        error: 'VALIDATION_FAILED',
        message: 'Some profile fields are invalid.',
        fields: validated.errors,
      },
      422,
      origin,
    );
  }

  const val = validated.value;

  if (val.accountType === 'resident') {
    const { data: resRow, error: resErr } = await admin
      .from('residents')
      .select('*')
      .eq('auth_uid', userData.user.id)
      .maybeSingle();

    if (resErr || !resRow) {
      return json({ error: 'NOT_FOUND', message: 'Resident profile not found.' }, 404, origin);
    }

    // Validate ward against active wards configured for this village when wards exist
    const { data: wardRows } = await admin
      .from('wards')
      .select('id, code, name_mr, name_hi, name_en, full_name_mr, full_name_hi, full_name_en')
      .eq('village_id', resRow.village_id)
      .eq('is_active', true);

    if (wardRows && wardRows.length > 0) {
      const targetLower = val.ward.toLowerCase();
      const matched = wardRows.find((w) =>
        [
          w.id,
          w.code,
          w.name_mr,
          w.name_hi,
          w.name_en,
          w.full_name_mr,
          w.full_name_hi,
          w.full_name_en,
        ].some((cand) => typeof cand === 'string' && cand.trim().toLowerCase() === targetLower),
      );
      if (!matched) {
        return json(
          { error: 'INVALID_WARD', message: 'Selected ward is not active in your village.' },
          422,
          origin,
        );
      }
    }

    const { data: updated, error: updErr } = await admin
      .from('residents')
      .update({
        name: val.name,
        ward: val.ward,
        preferred_language: val.preferredLanguage,
        updated_at: new Date().toISOString(),
      })
      .eq('auth_uid', userData.user.id)
      .select('*')
      .single();

    if (updErr || !updated) {
      return json({ error: 'UPDATE_FAILED', message: 'Could not save resident profile.' }, 500, origin);
    }

    return json(
      {
        resident: {
          residentId: updated.resident_id,
          authUid: updated.auth_uid,
          name: updated.name,
          phone: updated.phone,
          preferredLanguage: updated.preferred_language,
          ward: updated.ward,
          villageId: updated.village_id,
          createdAt: updated.created_at,
          isVerified: updated.is_verified,
        },
      },
      200,
      origin,
    );
  }

  // Staff self-update path
  const { data: staffRow, error: staffErr } = await admin
    .from('staff_users')
    .select('*')
    .eq('auth_uid', userData.user.id)
    .maybeSingle();

  if (staffErr || !staffRow) {
    return json({ error: 'NOT_FOUND', message: 'Staff profile not found.' }, 404, origin);
  }
  if (staffRow.is_active === false) {
    return json({ error: 'FORBIDDEN', message: 'Inactive staff accounts cannot edit profile.' }, 403, origin);
  }

  if (val.newPasscode && val.currentPasscode) {
    if (!ANON_KEY) {
      return json({ error: 'SERVICE_UNAVAILABLE', message: 'Auth check key missing.' }, 503, origin);
    }
    const verifyClient = createClient(SUPABASE_URL, ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const loginEmail = userData.user.email || buildStaffAuthEmail(String(staffRow.staff_id));
    const { error: checkErr } = await verifyClient.auth.signInWithPassword({
      email: loginEmail,
      password: val.currentPasscode,
    });
    if (checkErr) {
      return json({ error: 'INVALID_CURRENT_PASSCODE', message: 'Current passcode is incorrect.' }, 403, origin);
    }

    const { error: pwErr } = await admin.auth.admin.updateUserById(userData.user.id, {
      password: val.newPasscode,
    });
    if (pwErr) {
      return json({ error: 'UPDATE_FAILED', message: 'Could not update staff passcode.' }, 500, origin);
    }
  }

  const patch: Record<string, unknown> = {};
  if (val.name) patch.name = val.name;
  if (val.newPasscode) patch.must_change_passcode = false;

  const { data: updatedStaff, error: updStaffErr } = await admin
    .from('staff_users')
    .update(patch)
    .eq('auth_uid', userData.user.id)
    .select('*')
    .single();

  if (updStaffErr || !updatedStaff) {
    return json({ error: 'UPDATE_FAILED', message: 'Could not update staff profile.' }, 500, origin);
  }

  await admin.from('staff_audit_logs').insert({
    id: `audit-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
    village_id: updatedStaff.village_id,
    actor_staff_id: updatedStaff.staff_id,
    actor_name: updatedStaff.name,
    target_staff_id: updatedStaff.staff_id,
    target_name: updatedStaff.name,
    action: val.newPasscode ? 'passcode_changed' : 'profile_updated',
    details: val.newPasscode ? 'Staff updated own passcode.' : 'Staff updated display name.',
  });

  return json(
    {
      staff: {
        id: updatedStaff.id,
        staffId: updatedStaff.staff_id,
        authUid: updatedStaff.auth_uid,
        name: updatedStaff.name,
        role: updatedStaff.role,
        roleTitleMr:
          updatedStaff.role === 'panchayat_admin'
            ? 'ग्रामसेवक / पंचायत अधिकारी'
            : updatedStaff.role === 'water_manager'
              ? 'पाणी व्यवस्थापक'
              : 'पंचायत कर्मचारी',
        roleTitleEn:
          updatedStaff.role === 'panchayat_admin'
            ? 'Panchayat Admin'
            : updatedStaff.role === 'water_manager'
              ? 'Water Manager'
              : 'Panchayat Staff',
        villageId: updatedStaff.village_id,
        department: updatedStaff.department,
        isActive: updatedStaff.is_active !== false,
        mustChangePasscode: Boolean(updatedStaff.must_change_passcode),
        lastPasscodeResetAt: updatedStaff.last_passcode_reset_at ?? undefined,
      },
    },
    200,
    origin,
  );
});
