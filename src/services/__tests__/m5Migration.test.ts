import { describe, expect, it } from 'vitest';
import sql from '../../../supabase/migrations/20261112000003_m5_security_hardening.sql?raw';

const lower = sql.toLowerCase();
const code = sql.replace(/--[^\n]*/g, '').toLowerCase();

describe('M5 security hardening migration', () => {
  it('recreates all three role-helper functions as SECURITY DEFINER with empty search_path', () => {
    for (const fn of ['is_staff', 'is_panchayat_admin', 'is_water_manager']) {
      const idx = lower.indexOf(`create or replace function public.${fn}`);
      expect(idx, `${fn} must exist`).toBeGreaterThanOrEqual(0);
      const block = lower.slice(idx, idx + 400);
      expect(block).toContain('security definer');
      expect(block).toContain("set search_path = ''");
    }
  });

  it('revokes helper EXECUTE from PUBLIC and anon and splits anon read policies', () => {
    expect(lower).toContain('revoke all on function public.is_staff(text)           from public, anon;');
    expect(lower).toContain('revoke all on function public.is_panchayat_admin(text) from public, anon;');
    expect(lower).toContain('revoke all on function public.is_water_manager(text)   from public, anon;');
    expect(lower).toContain('create policy "published water schedules are readable by anon"');
    expect(lower).toContain('create policy "published updates are readable by anon"');
  });

  it('enforces village scoping on internal notes, schedule audits, attachments, and storage objects', () => {
    const internalNotesSection = code.slice(
      code.indexOf('drop policy if exists "internal notes are accessible exclusively'),
      code.indexOf('drop policy if exists "authenticated users can insert attachments"')
    );
    expect(internalNotesSection).not.toContain('public.is_staff()');
    expect(internalNotesSection).toContain('and public.is_staff(c.village_id)');
    expect(code).toContain('uploader_auth_uid = auth.uid()');
    expect(code).toContain('and public.is_water_manager(ws.village_id)');
    expect(code).toContain('drop policy if exists "authorized staff can read complaint photos"');
    expect(code).toContain('c.photo_storage_path = name');
  });

  it('adds immutable-column BEFORE UPDATE triggers on residents and complaints', () => {
    expect(lower).toContain('create trigger trg_m5_protect_resident_immutable');
    expect(lower).toContain('create trigger trg_m5_protect_complaint_immutable');
    expect(lower).toContain('new.is_verified is distinct from old.is_verified');
    expect(lower).toContain('new.tracking_token is distinct from old.tracking_token');
  });

  it('locks down postgres default ACLs, sequence access, and anon table writes/PII reads', () => {
    expect(lower).toContain('alter default privileges for role postgres in schema public\n  revoke all on tables from public, anon, authenticated;');
    expect(lower).toContain('alter default privileges for role postgres in schema public\n  revoke all on sequences from public, anon, authenticated;');
    expect(lower).toContain('alter default privileges for role postgres in schema public\n  revoke execute on functions from public, anon, authenticated;');
    expect(lower).toContain('revoke delete, truncate, references, trigger, maintain\n  on all tables in schema public from public, anon, authenticated;');
    expect(lower).toContain('revoke insert, update\n  on all tables in schema public from anon;');
    expect(lower).toContain('revoke all on all sequences in schema public from public, anon, authenticated;');
  });
});
