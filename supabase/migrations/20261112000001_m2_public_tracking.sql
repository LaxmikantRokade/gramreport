-- =========================================================================
-- GramReport — M2: Public tracking RPCs + complaint privacy fix
-- Migration: 20261112000001_m2_public_tracking.sql
-- Created at: 2026-11-25
-- =========================================================================
--
-- PURPOSE
--   1. Remove the anonymous SELECT policy on public.complaints that exposed
--      every complaint to any caller holding the public anon key:
--        USING (tracking_token IS NOT NULL)
--   2. Close the same read leak in the child tables
--      (complaint_status_events, complaint_public_updates).
--   3. Expose public tracking only through two token-scoped, rate-limited
--      SECURITY DEFINER RPCs:
--        public.get_public_complaint(p_token text)
--        public.get_public_timeline(p_token text)
--   4. Scope complaint/event/update write policies to the owning resident or
--      village staff, so a caller cannot forge data on another complaint.
--
-- WHY A NEW MIGRATION
--   Migrations 1–7 and M1 are immutable. This file is additive and must run
--   after M1: it depends on the 128-bit TRK- tokens and on the M1 objects.
--
-- PRECONDITIONS
--   - Migrations 1–7 and M1 have been applied and verified.
--   - Every existing tracking_token matches ^TRK-[0-9a-f]{32}$. Legacy
--     tokens are refused because they are guessable; rotate them (M1b)
--     before M2. This is a hard gate, not a warning.
--   - extensions.digest(text, text) exists (pgcrypto, installed by M1).
--   - The migration role can bypass RLS, or owns public.complaints with
--     FORCE ROW LEVEL SECURITY disabled. The SECURITY DEFINER RPCs need to
--     read the complaint row regardless of the caller's RLS visibility.
--
-- AFFECTED OBJECTS
--   Schema    : private
--   Table     : private.public_tracking_rate_limit
--   Functions : public.consume_public_tracking_attempt()   (internal only)
--               public.get_public_complaint(text)           (anon + auth)
--               public.get_public_timeline(text)            (anon + auth)
--   Policies  : public.complaints
--                 - DROP  "Anyone can view complaint status by exact tracking token"
--                 - DROP  "Authenticated users can submit complaints"
--                 - ADD   "Authenticated users can submit their own complaints"
--               public.complaint_status_events
--                 - DROP  "Public status events are readable"
--                 - DROP  "Staff can view all status events"
--                 - DROP  "Staff and system can insert status events"
--                 - ADD   resident-owned public read, village-staff read,
--                         owner/staff insert
--               public.complaint_public_updates
--                 - DROP  "Public updates are readable by everyone"
--                 - DROP  "Staff can insert public updates"
--                 - ADD   complaint-scoped read, village-staff insert
--   Grants    : anon SELECT revoked on the four complaint tables;
--               RPC EXECUTE granted to anon/authenticated;
--               internal schema/table/function revoked from PUBLIC/anon/auth.
--
-- DATA MINIMISATION
--   The public RPCs never return reporter_name, reporter_phone,
--   reporter_auth_uid, latitude, longitude, photo_storage_path,
--   resolution_photo_storage_path, internal notes or internal staff ids.
--   Public photos are intentionally not part of M2; they need a signed-URL
--   Edge Function and a separate privacy review.
--
-- WHAT THIS MIGRATION DELIBERATELY DOES NOT DO
--   - No token rotation and no CHECK constraint on tracking_token (M1b).
--   - No storage policy change (M4/M5).
--   - No guest complaint submission (M2 Edge Function follow-up).
--   - No change to migrations 1–7 or M1.
--   - No table rewrite, no row delete, no destructive statement.
--
-- ROLLBACK
--   See supabase/verification/M2_PUBLIC_TRACKING_DESIGN.md §8. In short:
--   drop the three functions, drop private.public_tracking_rate_limit,
--   drop schema private, restore the migration-3 policies and re-grant
--   SELECT on the complaint tables to anon.
--
-- IDEMPOTENCY
--   CREATE SCHEMA/TABLE IF NOT EXISTS, CREATE OR REPLACE FUNCTION,
--   DROP POLICY IF EXISTS and GRANT/REVOKE are idempotent. The preflight
--   token check is read-only. Re-running on an already-migrated database is
--   safe and does not lose data.
-- =========================================================================

-- -------------------------------------------------------------------------
-- 0. Preflight assertions (read-only; aborts the whole migration on failure)
-- -------------------------------------------------------------------------
do $$
declare
  v_legacy  integer;
  v_bypass  boolean;
  v_owner   boolean;
begin
  if to_regclass('public.complaints') is null
     or to_regclass('public.complaint_status_events') is null
     or to_regclass('public.complaint_public_updates') is null
     or to_regclass('public.complaint_internal_notes') is null
     or to_regclass('public.complaint_attachments') is null then
    raise exception
      'M2 aborted: required complaint tables are missing. Apply migrations 1–7 first.';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'extensions'
      and p.proname = 'digest'
      and p.pronargs = 2
  ) then
    raise exception
      'M2 aborted: extensions.digest(text, text) not found. Apply M1 first.';
  end if;

  if to_regprocedure('auth.uid()') is null then
    raise exception
      'M2 aborted: auth.uid() not found. This migration targets Supabase, not plain PostgreSQL.';
  end if;

  if to_regprocedure('public.is_staff(text)') is null then
    raise exception
      'M2 aborted: public.is_staff(text) not found. Apply migration 2 first.';
  end if;

  select count(*) into v_legacy
  from public.complaints
  where tracking_token is null
     or tracking_token !~ '^TRK-[0-9a-f]{32}$';

  if v_legacy > 0 then
    raise exception
      'M2 aborted: % legacy tracking token(s) found. Rotate/retire them (M1b) before M2; the public RPC accepts only TRK-<32 lowercase hex>.',
      v_legacy;
  end if;

  select coalesce(bool_or(r.rolbypassrls or r.rolsuper), false)
    into v_bypass
  from pg_catalog.pg_roles r
  where r.rolname = current_user;

  -- The definer must be able to read every table the RPCs touch, not just
  -- complaints. A bypassing role satisfies this for all of them.
  select not exists (
    select 1
    from (
      values
        ('public.complaints'::regclass),
        ('public.complaint_status_events'::regclass),
        ('public.complaint_public_updates'::regclass)
    ) as t(oid)
    where not exists (
      select 1
      from pg_catalog.pg_class c
      join pg_catalog.pg_roles r on r.oid = c.relowner
      where c.oid = t.oid
        and r.rolname = current_user
        and not c.relforcerowsecurity
    )
  ) into v_owner;

  if not (v_bypass or v_owner) then
    raise exception
      'M2 aborted: migration role % cannot bypass RLS on all complaint tables. The SECURITY DEFINER RPCs would return no rows.',
      current_user;
  end if;
end;
$$;

-- -------------------------------------------------------------------------
-- 1. Private rate-limit storage
--    Kept out of the `public` schema so PostgREST cannot expose it at all.
--    Only the SECURITY DEFINER functions below can touch it.
-- -------------------------------------------------------------------------
create schema if not exists private;

revoke all on schema private from PUBLIC;
revoke all on schema private from anon, authenticated;

create table if not exists private.public_tracking_rate_limit (
  client_hash    text        not null,
  window_start   timestamptz not null,
  attempt_count  integer     not null default 0,
  constraint public_tracking_rate_limit_pkey
    primary key (client_hash, window_start),
  constraint public_tracking_rate_limit_count_nonnegative
    check (attempt_count >= 0)
);

create index if not exists idx_public_tracking_rate_limit_window
  on private.public_tracking_rate_limit (window_start);

alter table private.public_tracking_rate_limit enable row level security;

revoke all on table private.public_tracking_rate_limit
  from PUBLIC, anon, authenticated;

comment on schema private is
  'GramReport internal objects. Not exposed through PostgREST.';

comment on table private.public_tracking_rate_limit is
  'M2: hashed client keys and per-minute counters for the public tracking RPCs. Rows older than 10 minutes are pruned opportunistically.';

-- -------------------------------------------------------------------------
-- 2. Internal rate limiter
--    One fixed one-minute window per hashed client key. The raw IP is never
--    stored. The right-most X-Forwarded-For value is used because proxies
--    append the peer they observed; the left-most value is client-controlled
--    and can be spoofed to bypass a naive limiter.
-- -------------------------------------------------------------------------
create or replace function public.consume_public_tracking_attempt()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_limit       constant integer := 60;
  v_headers     jsonb := '{}'::jsonb;
  v_ip          text;
  v_key         text;
  v_window      timestamptz := pg_catalog.date_trunc('minute', pg_catalog.now());
  v_count       integer;
begin
  begin
    v_headers := coalesce(
      nullif(pg_catalog.current_setting('request.headers', true), ''),
      '{}'
    )::jsonb;
  exception when others then
    -- Malformed or absent headers must not turn into a bypass.
    v_headers := '{}'::jsonb;
  end;

  v_ip := nullif(
    pg_catalog.btrim(pg_catalog.substring(
      coalesce(v_headers->>'x-forwarded-for', ''),
      '[^,]+$'
    )),
    ''
  );

  if v_ip is null then
    v_ip := nullif(
      pg_catalog.btrim(v_headers->>'x-real-ip'),
      ''
    );
  end if;

  if v_ip is null then
    v_ip := nullif(
      pg_catalog.btrim(v_headers->>'cf-connecting-ip'),
      ''
    );
  end if;

  v_ip := pg_catalog.left(coalesce(v_ip, 'unknown'), 128);

  v_key := pg_catalog.encode(
    extensions.digest(v_ip || '|gramreport-public-tracking-v1', 'sha256'),
    'hex'
  );

  insert into private.public_tracking_rate_limit as rl
    (client_hash, window_start, attempt_count)
  values
    (v_key, v_window, 1)
  on conflict (client_hash, window_start)
  do update set attempt_count = rl.attempt_count + 1
  returning attempt_count into v_count;

  if v_count > c_limit then
    -- PT429 is mapped to HTTP 429 by PostgREST. The message deliberately
    -- says nothing about the token, so it cannot be used as an oracle.
    raise exception
      'Too many public tracking requests. Please wait a minute and try again.'
      using errcode = 'PT429';
  end if;

  -- Cheap opportunistic retention. A dedicated job is unnecessary for a
  -- table that only needs the current and previous window.
  if pg_catalog.random() < 0.02 then
    delete from private.public_tracking_rate_limit
    where window_start < pg_catalog.now() - interval '10 minutes';
  end if;
end;
$$;

comment on function public.consume_public_tracking_attempt() is
  'M2: internal rate limiter for the public tracking RPCs. Not executable by anon/authenticated.';

-- -------------------------------------------------------------------------
-- 3. Public complaint lookup
--    The tracking token is the only authorization. A malformed, unknown or
--    legacy token returns zero rows; the response shape is identical.
-- -------------------------------------------------------------------------
create or replace function public.get_public_complaint(p_token text)
returns table (
  id                    text,
  village_id            text,
  category              text,
  priority              text,
  title                 text,
  description           text,
  ward                  text,
  landmark              text,
  status                text,
  assigned_department   text,
  assigned_staff_name   text,
  resolution_note       text,
  created_at            timestamptz,
  updated_at            timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := pg_catalog.btrim(coalesce(p_token, ''));
begin
  perform public.consume_public_tracking_attempt();

  -- Accept a user typing uppercase, but store/compare the canonical form.
  if v_token ~* '^TRK-[0-9A-Fa-f]{32}$' then
    v_token := 'TRK-' || pg_catalog.lower(pg_catalog.substr(v_token, 5));
  end if;

  if v_token !~ '^TRK-[0-9a-f]{32}$' then
    return;
  end if;

  return query
  select
    c.id::text,
    c.village_id::text,
    c.category::text,
    c.priority::text,
    c.title::text,
    c.description::text,
    c.ward::text,
    c.landmark::text,
    c.status::text,
    c.assigned_department::text,
    c.assigned_staff_name::text,
    c.resolution_note::text,
    c.created_at,
    c.updated_at
  from public.complaints c
  where c.tracking_token = v_token;
end;
$$;

comment on function public.get_public_complaint(text) is
  'M2: token-scoped public complaint lookup. Returns only public fields; no reporter PII, coordinates, photos or internal notes.';

-- -------------------------------------------------------------------------
-- 4. Public timeline
--    Public status events plus public progress updates. Internal notes and
--    non-public events are never returned. The row cap bounds response size.
-- -------------------------------------------------------------------------
create or replace function public.get_public_timeline(p_token text)
returns table (
  entry_kind    text,
  entry_id      uuid,
  event_type    text,
  actor_name    text,
  actor_role    text,
  description   text,
  created_at    timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token        text := pg_catalog.btrim(coalesce(p_token, ''));
  v_complaint_id text;
begin
  perform public.consume_public_tracking_attempt();

  if v_token ~* '^TRK-[0-9A-Fa-f]{32}$' then
    v_token := 'TRK-' || pg_catalog.lower(pg_catalog.substr(v_token, 5));
  end if;

  if v_token !~ '^TRK-[0-9a-f]{32}$' then
    return;
  end if;

  select c.id into v_complaint_id
  from public.complaints c
  where c.tracking_token = v_token;

  if v_complaint_id is null then
    return;
  end if;

  return query
  select
    'event'::text        as entry_kind,
    e.id                 as entry_id,
    e.event_type::text   as event_type,
    e.actor_name::text   as actor_name,
    e.actor_role::text   as actor_role,
    e.description        as description,
    e.timestamp          as created_at
  from public.complaint_status_events e
  where e.complaint_id = v_complaint_id
    and e.is_public = true

  union all

  select
    'update'::text       as entry_kind,
    u.id                 as entry_id,
    'public_note'::text  as event_type,
    u.author_name::text  as actor_name,
    'staff'::text        as actor_role,
    u.message            as description,
    u.created_at         as created_at
  from public.complaint_public_updates u
  where u.complaint_id = v_complaint_id

  order by created_at asc, entry_id asc
  limit 500;
end;
$$;

comment on function public.get_public_timeline(text) is
  'M2: token-scoped public timeline (public status events + public updates). No internal notes or non-public events.';

-- -------------------------------------------------------------------------
-- 5. Remove the anonymous table-level read path
--    RLS already limited other roles; revoking the anon grant is defence in
--    depth so a future policy mistake cannot re-open table reads.
-- -------------------------------------------------------------------------
drop policy if exists "Anyone can view complaint status by exact tracking token"
  on public.complaints;

revoke select on table public.complaints               from anon;
revoke select on table public.complaint_status_events  from anon;
revoke select on table public.complaint_public_updates from anon;
revoke select on table public.complaint_attachments    from anon;
revoke select on table public.complaint_internal_notes from anon;

-- -------------------------------------------------------------------------
-- 6. Complaint write policy
--    The old policy allowed any authenticated caller to set any
--    reporter_auth_uid (or none), which permits impersonation. A complaint
--    insert must now be attributed to the caller. Anonymous inserts remain
--    denied; guest submission is an Edge Function concern.
-- -------------------------------------------------------------------------
drop policy if exists "Authenticated users can submit complaints"
  on public.complaints;

create policy "Authenticated users can submit their own complaints"
  on public.complaints for insert
  with check (reporter_auth_uid = auth.uid());

-- -------------------------------------------------------------------------
-- 7. Status-event policies
--    Before: every public event was readable by everyone, and any active
--    staff member (any village) could read all events. After: a resident
--    sees public events of their own complaints; staff see all events of
--    complaints in their own village. Inserts are limited to the owning
--    resident's initial "submitted" event or village staff.
-- -------------------------------------------------------------------------
drop policy if exists "Public status events are readable"
  on public.complaint_status_events;
drop policy if exists "Staff can view all status events"
  on public.complaint_status_events;
drop policy if exists "Staff and system can insert status events"
  on public.complaint_status_events;

create policy "Residents can read public events of their own complaints"
  on public.complaint_status_events for select
  using (
    is_public = true
    and exists (
      select 1
      from public.complaints c
      where c.id = complaint_status_events.complaint_id
        and c.reporter_auth_uid = auth.uid()
    )
  );

create policy "Staff can read all events in their village"
  on public.complaint_status_events for select
  using (
    exists (
      select 1
      from public.complaints c
      where c.id = complaint_status_events.complaint_id
        and public.is_staff(c.village_id)
    )
  );

create policy "Village staff or owning resident can insert status events"
  on public.complaint_status_events for insert
  with check (
    exists (
      select 1
      from public.complaints c
      where c.id = complaint_status_events.complaint_id
        and (
          public.is_staff(c.village_id)
          or (
            c.reporter_auth_uid = auth.uid()
            and complaint_status_events.event_type = 'submitted'
            and complaint_status_events.actor_role in ('resident', 'guest')
            and complaint_status_events.is_public = true
          )
        )
    )
  );

-- -------------------------------------------------------------------------
-- 8. Public-update policies
--    Before: every public update was readable by everyone, and any active
--    staff member could post to any complaint. After: updates are readable
--    only with the complaint (resident owner or village staff) and writable
--    only by staff of the complaint's village. The token RPC still returns
--    public updates to a token holder.
-- -------------------------------------------------------------------------
drop policy if exists "Public updates are readable by everyone"
  on public.complaint_public_updates;
drop policy if exists "Staff can insert public updates"
  on public.complaint_public_updates;

create policy "Public updates are readable with the complaint"
  on public.complaint_public_updates for select
  using (
    exists (
      select 1
      from public.complaints c
      where c.id = complaint_public_updates.complaint_id
        and (
          c.reporter_auth_uid = auth.uid()
          or public.is_staff(c.village_id)
        )
    )
  );

create policy "Village staff can insert public updates"
  on public.complaint_public_updates for insert
  with check (
    exists (
      select 1
      from public.complaints c
      where c.id = complaint_public_updates.complaint_id
        and public.is_staff(c.village_id)
    )
  );

-- -------------------------------------------------------------------------
-- 9. Least-privilege grants
--    Migration 7 grants EXECUTE on every new function to anon/authenticated
--    by default, so the internal limiter must be revoked explicitly.
-- -------------------------------------------------------------------------
revoke all on function public.consume_public_tracking_attempt()
  from PUBLIC, anon, authenticated;

revoke all on function public.get_public_complaint(text)
  from PUBLIC, anon, authenticated;
revoke all on function public.get_public_timeline(text)
  from PUBLIC, anon, authenticated;

grant execute on function public.get_public_complaint(text)
  to anon, authenticated;
grant execute on function public.get_public_timeline(text)
  to anon, authenticated;

-- Explicit for operational tooling; not required by the browser client.
grant execute on function public.get_public_complaint(text) to service_role;
grant execute on function public.get_public_timeline(text)  to service_role;

-- -------------------------------------------------------------------------
-- 10. Post-conditions (abort if the security invariants did not hold)
-- -------------------------------------------------------------------------
do $$
declare
  v_bad integer;
begin
  -- No complaints SELECT policy may reference the token as a predicate.
  if exists (
    select 1
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'complaints'
      and cmd = 'SELECT'
      and coalesce(qual, '') ilike '%tracking_token%'
  ) then
    raise exception
      'M2 aborted: a complaints SELECT policy still references tracking_token.';
  end if;

  -- Every remaining complaints SELECT policy must be ownership- or staff-scoped.
  if exists (
    select 1
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'complaints'
      and cmd = 'SELECT'
      and coalesce(qual, '') not ilike '%auth.uid()%'
      and coalesce(qual, '') not ilike '%is_staff%'
  ) then
    raise exception
      'M2 aborted: a complaints SELECT policy is not ownership- or staff-scoped.';
  end if;

  -- No unconditional public read policy may remain on the child tables.
  if exists (
    select 1
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename in ('complaint_status_events', 'complaint_public_updates')
      and cmd = 'SELECT'
      and coalesce(qual, '') in ('true', '(true)')
  ) then
    raise exception
      'M2 aborted: an unconditional public SELECT policy remains on a complaint child table.';
  end if;

  -- The public RPCs must be SECURITY DEFINER with an empty search_path.
  select count(*) into v_bad
  from pg_catalog.pg_proc p
  join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('get_public_complaint', 'get_public_timeline')
    and (
      not p.prosecdef
      or not exists (
        select 1
        from pg_catalog.unnest(coalesce(p.proconfig, '{}'::text[])) cfg
        where cfg in ('search_path=', 'search_path=""')
      )
    );

  if v_bad > 0 then
    raise exception
      'M2 aborted: % public RPC(s) are not SECURITY DEFINER with an empty search_path.',
      v_bad;
  end if;

  -- The internal limiter must not be executable by the public roles.
  if has_function_privilege('anon', 'public.consume_public_tracking_attempt()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.consume_public_tracking_attempt()', 'EXECUTE') then
    raise exception
      'M2 aborted: the internal rate limiter is executable by a public role.';
  end if;

  -- anon must not be able to read the complaint tables directly.
  if has_table_privilege('anon', 'public.complaints', 'SELECT')
     or has_table_privilege('anon', 'public.complaint_status_events', 'SELECT')
     or has_table_privilege('anon', 'public.complaint_public_updates', 'SELECT')
     or has_table_privilege('anon', 'public.complaint_internal_notes', 'SELECT')
     or has_table_privilege('anon', 'public.complaint_attachments', 'SELECT') then
    raise exception
      'M2 aborted: anon still has SELECT on a complaint table.';
  end if;
end;
$$;
