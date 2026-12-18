// GramReport — admin-staff-provisioning Edge Function (M3)
//
// Trusted server-side staff provisioning, updates, activation/deactivation,
// and temporary passcode resets. Restricted exclusively to active Panchayat
// Admins in the target village after verifying caller JWT and village scope.

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import {
  buildStaffAuthEmail,
  formatNextStaffId,
  validateStaffProvisionPayload,
  type StaffProvisionRole,
} from '../_shared/staffProvisioning.ts';

const MAX_BODY_BYTES = 32_768;

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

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

function generateStrongTemporaryPasscode(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;
  const random = new Uint8Array(12);
  crypto.getRandomValues(random);
  const chars = [
    upper[random[0] % upper.length],
    lower[random[1] % lower.length],
    digits[random[2] % digits.length],
    digits[random[3] % digits.length],
  ];
  for (let i = 4; i < 12; i++) {
    chars.push(all[random[i] % all.length]);
  }
  return chars.join('');
}

function mapStaffRow(row: Record<string, unknown>) {
  const role = String(row.role) as StaffProvisionRole;
  return {
    id: row.id,
    staffId: row.staff_id,
    authUid: row.auth_uid,
    name: row.name,
    role,
    roleTitleMr:
      role === 'panchayat_admin'
        ? 'ग्रामसेवक / पंचायत अधिकारी'
        : role === 'water_manager'
          ? 'पाणी व्यवस्थापक'
          : 'पंचायत कर्मचारी',
    roleTitleEn:
      role === 'panchayat_admin'
        ? 'Panchayat Admin'
        : role === 'water_manager'
          ? 'Water Manager'
          : 'Panchayat Staff',
    villageId: row.village_id,
    department: row.department,
    isActive: row.is_active !== false,
    mustChangePasscode: Boolean(row.must_change_passcode),
    lastPasscodeResetAt: row.last_passcode_reset_at ?? undefined,
    createdAt: row.created_at,
  };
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
    return json({ error: 'SERVICE_UNAVAILABLE', message: 'Server provisioning unavailable.' }, 503, origin);
  }

  const authHeader = req.headers.get('authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return json({ error: 'UNAUTHORIZED', message: 'Authentication required.' }, 401, origin);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Verify caller JWT immediately before parsing/validating input
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData?.user) {
    return json({ error: 'UNAUTHORIZED', message: 'Invalid or expired session.' }, 401, origin);
  }

  // 2. Verify active Panchayat Admin membership strictly from DB (never trust client role)
  const { data: caller, error: callerError } = await admin
    .from('staff_users')
    .select('id, staff_id, auth_uid, name, role, village_id, is_active')
    .eq('auth_uid', userData.user.id)
    .maybeSingle();

  if (callerError || !caller || caller.is_active !== true || caller.role !== 'panchayat_admin') {
    return json(
      {
        error: 'FORBIDDEN',
        message: 'Only active Panchayat Admins can manage staff accounts.',
      },
      403,
      origin,
    );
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

  const validated = validateStaffProvisionPayload(body);
  if (!validated.ok) {
    return json(
      {
        error: 'VALIDATION_FAILED',
        message: 'Invalid provisioning input.',
        fields: validated.errors,
      },
      422,
      origin,
    );
  }

  const val = validated.value;

  // 3. Enforce village boundary and verify active village exists
  const { data: villageRow, error: villageErr } = await admin
    .from('villages')
    .select('id, is_active')
    .eq('id', val.villageId)
    .maybeSingle();

  if (villageErr || !villageRow || villageRow.is_active === false) {
    return json({ error: 'INVALID_VILLAGE', message: 'Target village is missing or inactive.' }, 422, origin);
  }

  if (val.villageId !== caller.village_id) {
    return json(
      {
        error: 'CROSS_VILLAGE_FORBIDDEN',
        message: 'Admins may only manage staff within their authorized village.',
      },
      403,
      origin,
    );
  }

  // Helper to locate existing staff within caller's village
  async function findTargetStaff(targetId: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId);
    const col = isUuid ? 'id' : 'staff_id';
    const { data } = await admin.from('staff_users').select('*').eq(col, targetId).maybeSingle();
    return data as Record<string, unknown> | null;
  }

  async function writeAudit(targetStaffId: string, targetName: string, action: string, details: string) {
    await admin.from('staff_audit_logs').insert({
      id: `audit-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
      village_id: caller.village_id,
      actor_staff_id: caller.staff_id,
      actor_name: caller.name,
      target_staff_id: targetStaffId,
      target_name: targetName,
      action,
      details,
    });
  }

  if (val.action === 'create') {
    // Prevent duplicate staff profile with exact same name + role + department in same village
    const { data: existingRows } = await admin
      .from('staff_users')
      .select('staff_id, name, role, department')
      .eq('village_id', val.villageId);

    const dup = (existingRows ?? []).find(
      (r) =>
        String(r.name).trim().toLowerCase() === val.name.toLowerCase() &&
        r.role === val.role &&
        String(r.department).trim().toLowerCase() === val.department.toLowerCase(),
    );
    if (dup) {
      return json(
        { error: 'DUPLICATE_ACCOUNT', message: 'A matching staff account already exists in this village.' },
        409,
        origin,
      );
    }

    const { data: allStaffIds } = await admin.from('staff_users').select('staff_id');
    const newStaffId = formatNextStaffId((allStaffIds ?? []).map((r) => String(r.staff_id)));
    const authEmail = buildStaffAuthEmail(newStaffId);
    const tempPasscode = generateStrongTemporaryPasscode();

    const { data: createdAuth, error: authCreateErr } = await admin.auth.admin.createUser({
      email: authEmail,
      password: tempPasscode,
      email_confirm: true,
      user_metadata: {
        staff_id: newStaffId,
        village_id: val.villageId,
        role: val.role,
      },
    });

    if (authCreateErr || !createdAuth?.user) {
      const msg = (authCreateErr?.message ?? '').toLowerCase();
      const status = msg.includes('already') ? 409 : 500;
      return json(
        {
          error: status === 409 ? 'DUPLICATE_ACCOUNT' : 'PROVISION_FAILED',
          message: 'Could not provision staff authentication account.',
        },
        status,
        origin,
      );
    }

    const { data: insertedStaff, error: dbInsertErr } = await admin
      .from('staff_users')
      .insert({
        auth_uid: createdAuth.user.id,
        staff_id: newStaffId,
        name: val.name,
        role: val.role,
        village_id: val.villageId,
        department: val.department,
        provisioned_by: caller.name,
        is_active: true,
        must_change_passcode: true,
        last_passcode_reset_at: new Date().toISOString(),
        last_passcode_reset_by: caller.name,
      })
      .select('*')
      .single();

    if (dbInsertErr || !insertedStaff) {
      await admin.auth.admin.deleteUser(createdAuth.user.id);
      const isConflict = (dbInsertErr as { code?: string } | null)?.code === '23505';
      return json(
        {
          error: isConflict ? 'DUPLICATE_ACCOUNT' : 'PROVISION_FAILED',
          message: 'Could not save staff account record.',
        },
        isConflict ? 409 : 500,
        origin,
      );
    }

    await writeAudit(
      newStaffId,
      val.name,
      'created',
      `Created staff account (${val.role}, ${val.department})`,
    );

    return json(
      {
        staff: mapStaffRow(insertedStaff),
        temporaryPasscode: tempPasscode,
      },
      200,
      origin,
    );
  }

  const target = await findTargetStaff(val.targetId);
  if (!target) {
    return json({ error: 'NOT_FOUND', message: 'Staff account not found.' }, 404, origin);
  }

  if (target.village_id !== caller.village_id) {
    return json(
      { error: 'CROSS_VILLAGE_FORBIDDEN', message: 'Cannot modify staff from another village.' },
      403,
      origin,
    );
  }

  if (val.action === 'update') {
    const isSelf = target.auth_uid === caller.auth_uid;
    if (isSelf && (val.isActive === false || val.role !== target.role)) {
      return json(
        {
          error: 'SELF_MODIFICATION_FORBIDDEN',
          message: 'Admins cannot deactivate themselves or alter their own role.',
        },
        403,
        origin,
      );
    }

    const patch: Record<string, unknown> = {
      name: val.name,
      role: val.role,
      department: val.department,
      ...(val.isActive !== undefined ? { is_active: val.isActive } : {}),
    };

    const { data: updated, error: updateErr } = await admin
      .from('staff_users')
      .update(patch)
      .eq('id', target.id)
      .select('*')
      .single();

    if (updateErr || !updated) {
      return json({ error: 'UPDATE_FAILED', message: 'Could not update staff account.' }, 500, origin);
    }

    const actionType =
      val.isActive !== undefined && val.isActive !== target.is_active
        ? val.isActive
          ? 'activated'
          : 'deactivated'
        : val.role !== target.role
          ? 'role_changed'
          : 'updated';

    await writeAudit(
      String(updated.staff_id),
      String(updated.name),
      actionType,
      `Updated staff: role=${updated.role}, department=${updated.department}, active=${updated.is_active}`,
    );

    return json({ staff: mapStaffRow(updated) }, 200, origin);
  }

  // action === 'reset_passcode'
  const tempPasscode = generateStrongTemporaryPasscode();
  const { error: resetAuthErr } = await admin.auth.admin.updateUserById(String(target.auth_uid), {
    password: tempPasscode,
  });
  if (resetAuthErr) {
    return json({ error: 'RESET_FAILED', message: 'Could not reset authentication passcode.' }, 500, origin);
  }

  const nowIso = new Date().toISOString();
  const { data: updatedAfterReset, error: resetDbErr } = await admin
    .from('staff_users')
    .update({
      must_change_passcode: true,
      last_passcode_reset_at: nowIso,
      last_passcode_reset_by: caller.name,
    })
    .eq('id', target.id)
    .select('*')
    .single();

  if (resetDbErr || !updatedAfterReset) {
    return json({ error: 'RESET_FAILED', message: 'Could not record passcode reset state.' }, 500, origin);
  }

  await writeAudit(
    String(updatedAfterReset.staff_id),
    String(updatedAfterReset.name),
    'passcode_reset',
    'Issued one-time temporary passcode; replacement required at next sign-in.',
  );

  return json(
    {
      staff: mapStaffRow(updatedAfterReset),
      temporaryPasscode: tempPasscode,
    },
    200,
    origin,
  );
});
