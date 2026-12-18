/**
 * Validation & helpers shared by the admin-staff-provisioning Edge Function
 * (M3) and frontend/Vitest tests.
 *
 * Intentionally free of Deno, Node, or browser APIs.
 */

export const STAFF_PROVISION_ROLES = [
  'panchayat_admin',
  'panchayat_staff',
  'water_manager',
] as const;

export const STAFF_PROVISION_ACTIONS = [
  'create',
  'update',
  'reset_passcode',
] as const;

export type StaffProvisionRole = (typeof STAFF_PROVISION_ROLES)[number];
export type StaffProvisionAction = (typeof STAFF_PROVISION_ACTIONS)[number];

export interface StaffProvisionPayload {
  action?: unknown;
  villageId?: unknown;
  targetId?: unknown;
  name?: unknown;
  role?: unknown;
  department?: unknown;
  isActive?: unknown;
}

export type ValidatedStaffProvision =
  | {
      ok: true;
      value:
        | {
            action: 'create';
            villageId: string;
            name: string;
            role: StaffProvisionRole;
            department: string;
          }
        | {
            action: 'update';
            villageId: string;
            targetId: string;
            name: string;
            role: StaffProvisionRole;
            department: string;
            isActive?: boolean;
          }
        | {
            action: 'reset_passcode';
            villageId: string;
            targetId: string;
          };
    }
  | { ok: false; errors: string[] };

const VILLAGE_RE = /^[a-z0-9][a-z0-9-]{0,99}$/;
const TARGET_ID_RE = /^[A-Za-z0-9-]{4,64}$/;

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function validateStaffProvisionPayload(
  payload: StaffProvisionPayload,
): ValidatedStaffProvision {
  const errors: string[] = [];
  const action = cleanText(payload.action) as StaffProvisionAction;
  if (!STAFF_PROVISION_ACTIONS.includes(action)) {
    return { ok: false, errors: ['action'] };
  }

  const villageId = cleanText(payload.villageId);
  if (!VILLAGE_RE.test(villageId)) {
    errors.push('villageId');
  }

  if (action === 'reset_passcode') {
    const targetId = cleanText(payload.targetId);
    if (!TARGET_ID_RE.test(targetId)) {
      errors.push('targetId');
    }
    if (errors.length > 0) return { ok: false, errors };
    return { ok: true, value: { action: 'reset_passcode', villageId, targetId } };
  }

  const name = cleanText(payload.name);
  if (name.length < 2 || name.length > 100) {
    errors.push('name');
  }

  const role = cleanText(payload.role) as StaffProvisionRole;
  if (!STAFF_PROVISION_ROLES.includes(role)) {
    errors.push('role');
  }

  const department = cleanText(payload.department);
  if (department.length < 2 || department.length > 150) {
    errors.push('department');
  }

  if (action === 'create') {
    if (errors.length > 0) return { ok: false, errors };
    return {
      ok: true,
      value: {
        action: 'create',
        villageId,
        name,
        role,
        department,
      },
    };
  }

  const targetId = cleanText(payload.targetId);
  if (!TARGET_ID_RE.test(targetId)) {
    errors.push('targetId');
  }

  let isActive: boolean | undefined = undefined;
  if (payload.isActive !== undefined) {
    if (typeof payload.isActive !== 'boolean') {
      errors.push('isActive');
    } else {
      isActive = payload.isActive;
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      action: 'update',
      villageId,
      targetId,
      name,
      role,
      department,
      isActive,
    },
  };
}

export function buildStaffAuthEmail(staffId: string): string {
  return `staff.${staffId.trim().toLowerCase().replace(/[^a-z0-9]/g, '')}@gramreport.org`;
}

export function formatNextStaffId(existingStaffIds: string[]): string {
  let maxNum = 42;
  for (const raw of existingStaffIds) {
    const match = String(raw || '').match(/(\d+)$/);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `GP-S-${String(maxNum + 1).padStart(5, '0')}`;
}
