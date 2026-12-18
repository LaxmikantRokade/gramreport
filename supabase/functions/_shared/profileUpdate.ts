/**
 * Validation shared by the update-profile Edge Function (M4) and frontend/Vitest.
 *
 * Rejects any attempt to supply immutable or privilege-bearing fields
 * (role, villageId, residentId, staffId, isVerified, isActive, phone, authUid).
 */

export const PROFILE_LANGUAGES = ['mr', 'hi', 'en'] as const;
export type ProfileLanguage = (typeof PROFILE_LANGUAGES)[number];

export const FORBIDDEN_PROFILE_FIELDS = [
  'id',
  'authUid',
  'auth_uid',
  'role',
  'villageId',
  'village_id',
  'residentId',
  'resident_id',
  'staffId',
  'staff_id',
  'isVerified',
  'is_verified',
  'isActive',
  'is_active',
  'phone',
  'mustChangePasscode',
  'must_change_passcode',
  'provisionedBy',
  'provisioned_by',
] as const;

const WEAK_PASSCODES = new Set(['1234', '123456', '000000', 'password', 'passcode', 'admin123']);

export interface ProfileUpdatePayload {
  accountType?: unknown;
  name?: unknown;
  ward?: unknown;
  preferredLanguage?: unknown;
  currentPasscode?: unknown;
  newPasscode?: unknown;
  [extraKey: string]: unknown;
}

export type ValidatedProfileUpdate =
  | {
      ok: true;
      value:
        | {
            accountType: 'resident';
            name: string;
            ward: string;
            preferredLanguage: ProfileLanguage;
          }
        | {
            accountType: 'staff';
            name?: string;
            currentPasscode?: string;
            newPasscode?: string;
          };
    }
  | {
      ok: false;
      forbiddenFields: string[];
      errors: string[];
    };

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function isStrongStaffPasscode(passcode: string): boolean {
  if (passcode.length < 8 || passcode.length > 72) return false;
  if (WEAK_PASSCODES.has(passcode.toLowerCase())) return false;
  const hasLetter = /[A-Za-z]/.test(passcode);
  const hasDigit = /[0-9]/.test(passcode);
  return hasLetter && hasDigit;
}

export function validateProfileUpdatePayload(
  payload: ProfileUpdatePayload,
): ValidatedProfileUpdate {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, forbiddenFields: [], errors: ['payload'] };
  }

  const forbiddenFields = FORBIDDEN_PROFILE_FIELDS.filter(
    (key) => Object.prototype.hasOwnProperty.call(payload, key) && payload[key] !== undefined,
  );
  if (forbiddenFields.length > 0) {
    return { ok: false, forbiddenFields: [...forbiddenFields], errors: [...forbiddenFields] };
  }

  const accountType = cleanText(payload.accountType);
  if (accountType !== 'resident' && accountType !== 'staff') {
    return { ok: false, forbiddenFields: [], errors: ['accountType'] };
  }

  const errors: string[] = [];

  if (accountType === 'resident') {
    const name = cleanText(payload.name);
    if (name.length < 2 || name.length > 120) errors.push('name');

    const ward = cleanText(payload.ward);
    if (ward.length < 1 || ward.length > 100) errors.push('ward');

    const preferredLanguage = cleanText(payload.preferredLanguage) as ProfileLanguage;
    if (!PROFILE_LANGUAGES.includes(preferredLanguage)) errors.push('preferredLanguage');

    if (errors.length > 0) return { ok: false, forbiddenFields: [], errors };
    return {
      ok: true,
      value: {
        accountType: 'resident',
        name,
        ward,
        preferredLanguage,
      },
    };
  }

  // Staff self-update: name and/or password change (requires verified currentPasscode)
  const rawName = payload.name !== undefined ? cleanText(payload.name) : undefined;
  if (rawName !== undefined && (rawName.length < 2 || rawName.length > 120)) {
    errors.push('name');
  }

  const currentPasscode =
    payload.currentPasscode !== undefined ? cleanText(payload.currentPasscode) : undefined;
  const newPasscode =
    payload.newPasscode !== undefined ? cleanText(payload.newPasscode) : undefined;

  if (newPasscode !== undefined || currentPasscode !== undefined) {
    if (!currentPasscode) errors.push('currentPasscode');
    if (!newPasscode || !isStrongStaffPasscode(newPasscode)) {
      errors.push('newPasscode');
    }
    if (currentPasscode && newPasscode && currentPasscode === newPasscode) {
      errors.push('newPasscode');
    }
  }

  if (rawName === undefined && newPasscode === undefined) {
    errors.push('name');
  }

  if (errors.length > 0) return { ok: false, forbiddenFields: [], errors };
  return {
    ok: true,
    value: {
      accountType: 'staff',
      ...(rawName !== undefined ? { name: rawName } : {}),
      ...(newPasscode !== undefined ? { currentPasscode, newPasscode } : {}),
    },
  };
}
