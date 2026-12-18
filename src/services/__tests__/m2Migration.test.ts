import { describe, expect, it } from 'vitest';
import sql from '../../../supabase/migrations/20261112000001_m2_public_tracking.sql?raw';

/**
 * Static guards for the M2 migration. These tests do not execute SQL; they
 * fail if a future edit accidentally re-opens the anonymous read path or
 * weakens the RPC grants. Runtime SQL verification lives in
 * supabase/verification/03_m2_pre.sql and 04_m2_post.sql.
 */
const lower = sql.toLowerCase();
// Negative assertions must ignore comments: the header intentionally quotes
// the vulnerable predicate it removes.
const code = sql.replace(/--[^\n]*/g, '');
const lowerCode = code.toLowerCase();

describe('M2 public tracking migration', () => {
  it('drops the leaky token policy and never recreates a token-only predicate', () => {
    expect(sql).toContain(
      'drop policy if exists "Anyone can view complaint status by exact tracking token"'
    );
    expect(lowerCode).not.toMatch(/using\s*\(\s*tracking_token\s+is\s+not\s+null\s*\)/);
    expect(lowerCode).not.toMatch(/tracking_token\s+is\s+not\s+null/);
  });

  it('defines both public RPCs as SECURITY DEFINER with an empty search_path', () => {
    for (const fn of ['get_public_complaint', 'get_public_timeline']) {
      const start = lower.indexOf(`create or replace function public.${fn}`);
      expect(start, `${fn} must exist`).toBeGreaterThanOrEqual(0);
      const block = lower.slice(start, start + 600);
      expect(block, `${fn} must be SECURITY DEFINER`).toContain('security definer');
      expect(block, `${fn} must pin search_path`).toContain("set search_path = ''");
    }
  });

  it('revokes the internal limiter and grants only the two public RPCs', () => {
    expect(lower).toMatch(
      /revoke all on function public\.consume_public_tracking_attempt\(\)[\s\S]*?from public, anon, authenticated;/
    );
    expect(lower).toContain(
      'grant execute on function public.get_public_complaint(text)\n  to anon, authenticated;'
    );
    expect(lower).toContain(
      'grant execute on function public.get_public_timeline(text)\n  to anon, authenticated;'
    );
  });

  it('removes anon table SELECT on every complaint table', () => {
    for (const table of [
      'public.complaints',
      'public.complaint_status_events',
      'public.complaint_public_updates',
      'public.complaint_attachments',
      'public.complaint_internal_notes'
    ]) {
      expect(lower).toContain(`revoke select on table ${table}`);
    }
  });

  it('keeps the rate-limit table private and RLS-protected', () => {
    expect(lower).toContain('create schema if not exists private;');
    expect(lower).toContain('create table if not exists private.public_tracking_rate_limit');
    expect(lower).toContain(
      'alter table private.public_tracking_rate_limit enable row level security;'
    );
    expect(lower).toContain(
      'revoke all on table private.public_tracking_rate_limit'
    );
    expect(lower).toContain('revoke all on schema private from public;');
  });

  it('never exposes reporter PII, coordinates, photos or internal notes', () => {
    // These strings appear in comments as the fields that are intentionally
    // excluded, so inspect only the RETURNS TABLE blocks.
    const returnBlocks = [...sql.matchAll(/returns table \(([\s\S]*?)\)\s*language/gi)].map(
      m => m[1].toLowerCase()
    );
    expect(returnBlocks.length).toBeGreaterThanOrEqual(2);

    const forbidden = [
      'reporter_name',
      'reporter_phone',
      'reporter_auth_uid',
      'latitude',
      'longitude',
      'photo_storage_path',
      'resolution_photo_storage_path',
      'internal_note',
      'assigned_staff_id'
    ];

    for (const block of returnBlocks) {
      for (const field of forbidden) {
        expect(block, `public RPC must not return ${field}`).not.toContain(field);
      }
    }
  });

  it('contains no destructive statement against complaint data', () => {
    expect(lowerCode).not.toMatch(/delete\s+from\s+public\.complaints/);
    expect(lowerCode).not.toMatch(/truncate\s+(table\s+)?public\.complaints/);
    expect(lowerCode).not.toMatch(/drop\s+table\s+(if\s+exists\s+)?public\.complaints/);
    expect(lowerCode).not.toMatch(/update\s+public\.complaints/);
  });

  it('refuses legacy tokens instead of silently breaking tracking', () => {
    expect(lower).toContain("tracking_token !~ '^trk-[0-9a-f]{32}$'");
    expect(lower).toContain('legacy tracking token(s) found');
  });

  it('consumes a rate-limit attempt in both public RPCs', () => {
    const calls = sql.match(/perform public\.consume_public_tracking_attempt\(\);/g) ?? [];
    expect(calls).toHaveLength(2);
  });

  it('replaces the public child-table read policies with complaint-scoped ones', () => {
    for (const policy of [
      'Public status events are readable',
      'Staff can view all status events',
      'Public updates are readable by everyone'
    ]) {
      expect(sql).toContain(`drop policy if exists "${policy}"`);
    }

    expect(sql).toContain('Residents can read public events of their own complaints');
    expect(sql).toContain('Staff can read all events in their village');
    expect(sql).toContain('Public updates are readable with the complaint');
  });

  it('scopes complaint inserts to the authenticated caller', () => {
    expect(sql).toContain('Authenticated users can submit their own complaints');
    expect(lower).toMatch(/with check \(reporter_auth_uid = auth\.uid\(\)\);/);
  });

  it('normalizes hex portion while preserving uppercase TRK- prefix', () => {
    const matches = sql.match(/'TRK-' \|\| pg_catalog\.lower\(pg_catalog\.substr\(v_token, 5\)\)/g) ?? [];
    expect(matches).toHaveLength(2);
    expect(sql).not.toContain('v_token := pg_catalog.lower(v_token);');
  });
});
