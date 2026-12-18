import { describe, expect, it } from 'vitest';
import sql from '../../../supabase/migrations/20261112000002_m2b_guest_submission.sql?raw';

const lower = sql.toLowerCase();

describe('M2b guest submission migration invariants', () => {
  it('requires M1 and M2 before it can run', () => {
    expect(lower).toContain("to_regprocedure('public.get_public_complaint(text)')");
    expect(lower).toContain("to_regprocedure('public.get_public_timeline(text)')");
    expect(lower).toContain('trg_m1_assign_complaint_id');
    expect(lower).toContain('trg_m1_secure_tracking_token');
  });

  it('keeps the limiter table private and RLS-protected', () => {
    expect(lower).toContain('private.public_submission_rate_limit');
    expect(lower).toContain('enable row level security');
    expect(lower).toContain(
      'revoke all on table private.public_submission_rate_limit'
    );
    expect(lower).not.toContain('grant select on table private.public_submission_rate_limit');
  });

  it('never grants guest creation to anon or authenticated', () => {
    expect(lower).toContain(
      'revoke all on function public.create_guest_complaint'
    );
    expect(lower).toContain(
      'from public, anon, authenticated'
    );
    expect(lower).toContain(
      'grant execute on function public.create_guest_complaint'
    );
    expect(lower).toContain('to service_role');
    expect(lower).not.toMatch(/grant\s+execute\s+on\s+function\s+public\.create_guest_complaint[\s\S]{0,120}\bto\s+(anon|authenticated)\b/);
  });

  it('does not add an anonymous INSERT policy', () => {
    expect(lower).not.toContain('create policy');
    expect(lower).not.toContain('for insert');
  });

  it('repeats critical validation inside the database function', () => {
    expect(sql).toContain("'^[a-z0-9][a-z0-9-]{0,99}$'");
    expect(sql).toContain("'^[A-Z]{2,16}-[0-9]{10,}-[0-9a-f]{32}$'");
    expect(sql).toContain("'^guest/[0-9a-f-]{36}\\.(jpg|png|webp)$'");
    expect(lower).toContain('invalid category');
    expect(lower).toContain('invalid description length');
  });

  it('only returns a guest-owned row on idempotent replay', () => {
    expect(lower).toContain('c.reporter_auth_uid is null');
    expect(lower).toContain('idempotency key already used by another account');
    expect(lower).toContain('23505');
  });

  it('inserts the complaint, initial event and attachment atomically', () => {
    expect(lower).toContain('insert into public.complaints');
    expect(lower).toContain('insert into public.complaint_status_events');
    expect(lower).toContain('insert into public.complaint_attachments');
    expect(lower).toContain('security definer');
    expect(lower).toContain("set search_path = ''");
  });

  it('contains no destructive statement beyond limiter retention', () => {
    expect(lower).not.toContain('drop table if exists public.');
    expect(lower).not.toContain('truncate');
    expect(lower).not.toContain('delete from public.');
    const deletes = lower.match(/delete from/g) ?? [];
    expect(deletes).toHaveLength(1);
    expect(lower).toContain('delete from private.public_submission_rate_limit');
  });

  it('asserts the final privilege state', () => {
    expect(lower).toContain(
      "has_function_privilege('anon', 'public.create_guest_complaint"
    );
    expect(lower).toContain(
      "has_function_privilege('service_role', 'public.create_guest_complaint"
    );
    expect(lower).toContain(
      "has_table_privilege('anon', 'private.public_submission_rate_limit', 'select')"
    );
  });
});
