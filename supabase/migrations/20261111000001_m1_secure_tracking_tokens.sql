-- =========================================================================
-- GramReport — M1: Secure Tracking Token & Server-Side Complaint Identity
-- Migration: 20261111000001_m1_secure_tracking_tokens.sql
-- Created at: 2026-11-11
-- =========================================================================
--
-- PURPOSE
--   1. Ensure pgcrypto (the only source of cryptographically secure random
--      bytes) is installed in the `extensions` schema.
--   2. Generate 128-bit tracking tokens of the form: TRK-<32 lowercase hex>.
--   3. Generate complaint IDs server-side from a collision-safe sequence,
--      preserving the existing `#GR######` format.
--   4. Never trust client-supplied `id` or `tracking_token` values.
--
-- SECURITY RATIONALE
--   - Current frontend generates weak, low-entropy tokens
--     (src/services/supabaseService.ts:273-274) and random complaint IDs
--     from a pool of only 800 values. A BEFORE INSERT trigger makes the
--     database the single authority for both values.
--   - Both functions are SECURITY DEFINER with an empty search_path and
--     fully schema-qualified object references, preventing search_path
--     hijacking.
--   - Execute privileges are revoked from PUBLIC/anon/authenticated.
--     Triggers do not require EXECUTE privilege on trigger functions, so
--     least privilege is preserved.
--
-- AFFECTED OBJECTS
--   Extension : extensions.pgcrypto
--   Sequence  : public.complaints_id_seq
--   Functions : public.generate_tracking_token()
--               public.next_complaint_id()
--               public.ensure_secure_tracking_token()   (trigger fn)
--               public.assign_complaint_id()            (trigger fn)
--   Table     : public.complaints (2 BEFORE INSERT triggers)
--
-- WHAT THIS MIGRATION DELIBERATELY DOES NOT DO
--   - No CHECK constraint on tracking_token (legacy rows must stay
--     updatable; strict validation is M1b, gated on legacy count = 0).
--   - No RLS policy change.
--   - No table-level GRANT/REVOKE change.
--   - No rotation of existing tokens.
--   - No modification of `client_submission_id` or its unique index.
--
-- PRECONDITIONS (verified by the DO block below)
--   - extensions.gen_random_bytes(integer) exists.
--   - Migration role either has BYPASSRLS/superuser, or owns
--     public.complaints with FORCE ROW LEVEL SECURITY disabled.
--     (SECURITY DEFINER functions must be able to see all rows when
--      checking sequence-generated id uniqueness.)
--   - public.complaints has 0 rows is NOT required, but the sequence is
--     aligned to the highest existing `#GR<n>` id when data exists.
--
-- !! TRANSITION GATE — READ BEFORE APPLYING TO A LIVE ENVIRONMENT !!
--   M1 makes the server authoritative for complaints.id. The current
--   frontend still uses its locally generated id for child inserts:
--     src/services/supabaseService.ts:316-323  (status event)
--     src/services/supabaseService.ts:326-337  (attachment metadata)
--   Until the Phase H frontend fix switches those inserts to the row
--   returned by `.insert(...).select().single()`, a new complaint would
--   be created with a server id while its child rows reference the old
--   client id and fail their FK. Apply M1 either together with that small
--   frontend fix or before enabling live submissions. Existing data is
--   unaffected (production complaints = 0 at audit time).
--
-- ROLLBACK
--   drop trigger if exists trg_m1_assign_complaint_id on public.complaints;
--   drop trigger if exists trg_m1_secure_tracking_token on public.complaints;
--   drop function if exists public.assign_complaint_id();
--   drop function if exists public.ensure_secure_tracking_token();
--   drop function if exists public.next_complaint_id();
--   drop function if exists public.generate_tracking_token();
--   drop sequence if exists public.complaints_id_seq;
--   (pgcrypto is intentionally left installed; dropping it may break
--    other objects. Token values already issued are never rotated.)
--
-- IDEMPOTENCY
--   Safe to re-run: CREATE ... IF NOT EXISTS / CREATE OR REPLACE /
--   DROP TRIGGER IF EXISTS. The sequence alignment block is monotonic and
--   never moves the sequence backwards.
-- =========================================================================

-- -------------------------------------------------------------------------
-- 0. pgcrypto in the extensions schema
-- -------------------------------------------------------------------------
create extension if not exists pgcrypto with schema extensions;

-- -------------------------------------------------------------------------
-- 1. Preflight assertions
-- -------------------------------------------------------------------------
do $$
declare
  v_bypass boolean;
  v_owner  boolean;
  v_force_rls boolean;
begin
  if to_regclass('public.complaints') is null then
    raise exception 'M1 aborted: public.complaints does not exist.';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'extensions'
      and p.proname = 'gen_random_bytes'
      and p.pronargs = 1
  ) then
    raise exception
      'M1 aborted: extensions.gen_random_bytes(integer) not found. If pgcrypto is installed in another schema, move it to extensions before retrying.';
  end if;

  select coalesce(bool_or(r.rolbypassrls or r.rolsuper), false)
    into v_bypass
  from pg_catalog.pg_roles r
  where r.rolname = current_user;

  select exists (
    select 1
    from pg_catalog.pg_class c
    join pg_catalog.pg_roles r on r.oid = c.relowner
    where c.oid = 'public.complaints'::regclass
      and r.rolname = current_user
  ) into v_owner;

  select coalesce(bool_or(c.relforcerowsecurity), false)
    into v_force_rls
  from pg_catalog.pg_class c
  where c.oid = 'public.complaints'::regclass;

  if not v_bypass and not (v_owner and not v_force_rls) then
    raise exception
      'M1 aborted: role % cannot bypass RLS on public.complaints. Grant BYPASSRLS or run as table owner with FORCE RLS disabled.',
      current_user;
  end if;
end $$;

-- -------------------------------------------------------------------------
-- 2. Collision-safe complaint id sequence
--    Format compatibility: #GR + at least 6 digits (e.g. #GR250422).
--    lpad(..., 6, '0') keeps the 6-digit look until the sequence crosses
--    999999, after which it naturally grows to 7+ digits without breaking
--    VARCHAR(32).
-- -------------------------------------------------------------------------
create sequence if not exists public.complaints_id_seq
  as bigint
  start with 250422
  minvalue 1
  no cycle;

-- Align the sequence with existing data. Monotonic: never moves backwards.
do $$
declare
  v_max  bigint;
  v_last bigint;
begin
  select coalesce(max((pg_catalog.substring(id::text, 4))::bigint), 0)
    into v_max
  from public.complaints
  where id ~ '^#GR[0-9]{1,18}$';

  select last_value into v_last from public.complaints_id_seq;

  if v_max >= 250422 and v_max >= v_last then
    perform pg_catalog.setval('public.complaints_id_seq', v_max, true);
  end if;
end $$;

-- -------------------------------------------------------------------------
-- 3. Secure token generator: TRK- + 32 lowercase hex chars (128 bits)
-- -------------------------------------------------------------------------
create or replace function public.generate_tracking_token()
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  return 'TRK-' || pg_catalog.encode(extensions.gen_random_bytes(16), 'hex');
end;
$$;

comment on function public.generate_tracking_token() is
  'M1: returns a 128-bit tracking token formatted as TRK-<32 lowercase hex>. Server-side only.';

-- -------------------------------------------------------------------------
-- 4. Server-side complaint id allocator
--    Loops to skip ids already claimed by legacy/client rows.
-- -------------------------------------------------------------------------
create or replace function public.next_complaint_id()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_candidate text;
  v_attempt   integer := 0;
begin
  loop
    v_attempt := v_attempt + 1;
    v_candidate := '#GR'
      || pg_catalog.lpad(pg_catalog.nextval('public.complaints_id_seq')::text, 6, '0');

    exit when not exists (
      select 1 from public.complaints c where c.id = v_candidate
    );

    if v_attempt >= 25 then
      raise exception
        'M1: could not allocate a unique complaint id after % attempts', v_attempt;
    end if;
  end loop;

  return v_candidate;
end;
$$;

comment on function public.next_complaint_id() is
  'M1: allocates the next collision-free #GR###### complaint id from public.complaints_id_seq.';

-- -------------------------------------------------------------------------
-- 5. BEFORE INSERT trigger: token is always server-generated.
--    Client-provided tracking_token is unconditionally overwritten.
--    Updates are intentionally NOT touched: tokens must never rotate on
--    status changes. Immutability on UPDATE is enforced in M3.
-- -------------------------------------------------------------------------
create or replace function public.ensure_secure_tracking_token()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.tracking_token := public.generate_tracking_token();
  return new;
end;
$$;

comment on function public.ensure_secure_tracking_token() is
  'M1: BEFORE INSERT trigger that replaces any client-supplied tracking_token with a secure server-generated value.';

drop trigger if exists trg_m1_secure_tracking_token on public.complaints;

create trigger trg_m1_secure_tracking_token
  before insert on public.complaints
  for each row
  execute function public.ensure_secure_tracking_token();

-- -------------------------------------------------------------------------
-- 6. BEFORE INSERT trigger: id is always server-allocated.
--    Any client-supplied id (valid or not) is discarded. This removes the
--    current 800-value client random id pool entirely.
-- -------------------------------------------------------------------------
create or replace function public.assign_complaint_id()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Deliberately ignore NEW.id. The server is the only allocator.
  new.id := public.next_complaint_id();
  return new;
end;
$$;

comment on function public.assign_complaint_id() is
  'M1: BEFORE INSERT trigger that discards client-supplied complaint ids and assigns a server-generated #GR###### id.';

drop trigger if exists trg_m1_assign_complaint_id on public.complaints;

create trigger trg_m1_assign_complaint_id
  before insert on public.complaints
  for each row
  execute function public.assign_complaint_id();

-- -------------------------------------------------------------------------
-- 7. Least-privilege grants
--    Trigger functions do not need EXECUTE to fire. Direct RPC access to
--    token/id generators is not part of the public API, so PUBLIC, anon
--    and authenticated are all revoked. service_role retains execute for
--    operational tooling and future SECURITY DEFINER callers.
--
--    The sequence is owned by the migration role and is only used inside
--    SECURITY DEFINER functions, so anon/authenticated have no reason to
--    call nextval() or read last_value. This also overrides the sequence
--    default privileges granted by
--    supabase/migrations/20261110000007_grant_public_access.sql.
-- -------------------------------------------------------------------------
revoke all on sequence public.complaints_id_seq from public, anon, authenticated;

revoke all on function public.generate_tracking_token()      from public, anon, authenticated;
revoke all on function public.next_complaint_id()            from public, anon, authenticated;
revoke all on function public.ensure_secure_tracking_token() from public, anon, authenticated;
revoke all on function public.assign_complaint_id()          from public, anon, authenticated;

grant execute on function public.generate_tracking_token()      to service_role;
grant execute on function public.next_complaint_id()            to service_role;
grant execute on function public.ensure_secure_tracking_token() to service_role;
grant execute on function public.assign_complaint_id()          to service_role;
