import { describe, expect, it } from 'vitest';
import {
  buildStaffAuthEmail,
  formatNextStaffId,
  validateStaffProvisionPayload,
} from '../../../supabase/functions/_shared/staffProvisioning';
import edgeFnSource from '../../../supabase/functions/admin-staff-provisioning/index.ts?raw';

describe('M3 staff provisioning validation & security guards', () => {
  it('accepts valid create payload', () => {
    const res = validateStaffProvisionPayload({
      action: 'create',
      villageId: 'shirur-rural',
      name: 'Suresh Kulkarni',
      role: 'water_manager',
      department: 'Water Supply',
    });
    expect(res.ok).toBe(true);
    if (res.ok && res.value.action === 'create') {
      expect(res.value.role).toBe('water_manager');
      expect(res.value.villageId).toBe('shirur-rural');
    }
  });

  it('rejects arbitrary role strings and malformed villageId', () => {
    const res = validateStaffProvisionPayload({
      action: 'create',
      villageId: 'BAD VILLAGE!',
      name: 'A',
      role: 'super_root_admin',
      department: 'X',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors).toEqual(
        expect.arrayContaining(['villageId', 'name', 'role', 'department']),
      );
    }
  });

  it('validates update and reset_passcode actions', () => {
    const upd = validateStaffProvisionPayload({
      action: 'update',
      villageId: 'shirur-rural',
      targetId: 'GP-S-00043',
      name: 'Edited Name',
      role: 'panchayat_staff',
      department: 'Sanitation',
      isActive: false,
    });
    expect(upd.ok).toBe(true);

    const rst = validateStaffProvisionPayload({
      action: 'reset_passcode',
      villageId: 'shirur-rural',
      targetId: 'GP-S-00043',
    });
    expect(rst.ok).toBe(true);
  });

  it('computes monotonically increasing GP-S IDs and sanitized staff auth emails', () => {
    expect(formatNextStaffId([])).toBe('GP-S-00043');
    expect(formatNextStaffId(['GP-S-00010', 'GP-S-00048'])).toBe('GP-S-00049');
    expect(buildStaffAuthEmail('GP-S-00043')).toBe('staff.gps00043@gramreport.org');
  });

  it('enforces server-side JWT, panchayat_admin check, village match, and fail-closed CORS', () => {
    expect(edgeFnSource).toContain('admin.auth.getUser(token)');
    expect(edgeFnSource).toContain("caller.role !== 'panchayat_admin'");
    expect(edgeFnSource).toContain('val.villageId !== caller.village_id');
    expect(edgeFnSource).toContain("const allowAllOrigins = configuredOrigins.includes('*')");
    expect(edgeFnSource).not.toContain("configuredOrigins.length === 0 || configuredOrigins.includes('*')");
  });
});
