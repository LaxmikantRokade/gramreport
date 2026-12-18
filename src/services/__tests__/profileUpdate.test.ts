import { describe, expect, it } from 'vitest';
import {
  isStrongStaffPasscode,
  validateProfileUpdatePayload,
} from '../../../supabase/functions/_shared/profileUpdate';
import edgeFnSource from '../../../supabase/functions/update-profile/index.ts?raw';

describe('M4 profile update validation & privilege-escalation guards', () => {
  it('accepts valid resident profile fields', () => {
    const res = validateProfileUpdatePayload({
      accountType: 'resident',
      name: 'Anita Shinde',
      ward: 'वॉर्ड १ - गावठाण',
      preferredLanguage: 'mr',
    });
    expect(res.ok).toBe(true);
  });

  it('rejects any attempt to inject immutable or privilege-bearing fields', () => {
    for (const key of ['role', 'villageId', 'residentId', 'isVerified', 'phone', 'staffId', 'isActive']) {
      const res = validateProfileUpdatePayload({
        accountType: 'resident',
        name: 'Anita Shinde',
        ward: 'ward-1',
        preferredLanguage: 'mr',
        [key]: 'tampered',
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.forbiddenFields).toContain(key);
      }
    }
  });

  it('enforces strong passcodes and rejects shared demo defaults for staff passcode changes', () => {
    expect(isStrongStaffPasscode('1234')).toBe(false);
    expect(isStrongStaffPasscode('123456')).toBe(false);
    expect(isStrongStaffPasscode('onlyletters')).toBe(false);
    expect(isStrongStaffPasscode('GramPanchayat9')).toBe(true);

    const weak = validateProfileUpdatePayload({
      accountType: 'staff',
      currentPasscode: 'OldPass123',
      newPasscode: '1234',
    });
    expect(weak.ok).toBe(false);
    if (!weak.ok) expect(weak.errors).toContain('newPasscode');

    const ok = validateProfileUpdatePayload({
      accountType: 'staff',
      name: 'Ramesh Shinde',
      currentPasscode: 'TempPass99',
      newPasscode: 'SecureStaff99',
    });
    expect(ok.ok).toBe(true);
  });

  it('verifies JWT, active ward membership, current passcode, and fail-closed CORS in Edge Function', () => {
    expect(edgeFnSource).toContain('admin.auth.getUser(token)');
    expect(edgeFnSource).toContain('INVALID_WARD');
    expect(edgeFnSource).toContain('INVALID_CURRENT_PASSCODE');
    expect(edgeFnSource).toContain("const allowAllOrigins = configuredOrigins.includes('*')");
    expect(edgeFnSource).not.toContain("configuredOrigins.length === 0 || configuredOrigins.includes('*')");
  });
});
