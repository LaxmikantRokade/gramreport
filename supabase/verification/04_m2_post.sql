-- =========================================================================
-- GramReport — M2 POST-MIGRATION VERIFICATION
-- Run AFTER: supabase/migrations/20261112000001_m2_public_tracking.sql
-- =========================================================================
--
-- HOW TO RUN
--   Supabase Dashboard -> SQL Editor, or:
--     psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
--       -f supabase/verification/04_m2_post.sql
--
-- STRUCTURE
--   PART A — read-only catalog inspection.
--   PART B — transactional smoke test. It inserts one complaint, child rows
--            and rate-limit rows, then ROLLBACKs the whole transaction.
--            No row persists.
--
-- EXPECTED RESULT
--   - The leaky token policy is gone; no complaints SELECT policy mentions
--     tracking_token.
--   - anon has no SELECT on any complaint table.
--   - Both public RPCs are SECURITY DEFINER with search_path = ''.
--   - anon/authenticated can execute the RPCs; they cannot execute the
--     internal limiter.
--   - private.public_tracking_rate_limit exists, has RLS, and is not
--     readable by anon/authenticated.
--   - The RPC result types contain no reporter PII, coordinates, photo paths
--     or internal notes.
--   - A valid token returns one complaint and two public timeline rows.
--   - Wrong/malformed tokens return zero rows.
--   - Request 61 in a minute raises PT429.
-- =========================================================================

-- =========================================================================
-- PART A — READ-ONLY CATALOG CHECKS
-- =========================================================================
begin transaction read only;

-- A1. Leaky policy must be gone -------------------------------------------
select
  count(*) as leaky_token_policy_count
from pg_catalog.pg_policies
where schemaname = 'public'
  and tablename = 'complaints'
  and policyname = 'Anyone can view complaint status by exact tracking token';

-- A2. Remaining complaints SELECT policies --------------------------------
select policyname, qual
from pg_catalog.pg_policies
where schemaname = 'public'
  and tablename = 'complaints'
  and cmd = 'SELECT'
order by policyname;

-- A3. No complaints SELECT policy may mention tracking_token --------------
select policyname, qual
from pg_catalog.pg_policies
where schemaname = 'public'
  and tablename = 'complaints'
  and cmd = 'SELECT'
  and coalesce(qual, '') ilike '%tracking_token%';

-- A4. Child-table policies -------------------------------------------------
select tablename, policyname, cmd, qual
from pg_catalog.pg_policies
where schemaname = 'public'
  and tablename in ('complaint_status_events', 'complaint_public_updates')
order by tablename, cmd, policyname;

-- A5. No unconditional public read on a child table -----------------------
select
  count(*) as unconditional_public_reads
from pg_catalog.pg_policies
where schemaname = 'public'
  and tablename in ('complaint_status_events', 'complaint_public_updates')
  and cmd = 'SELECT'
  and coalesce(qual, '') in ('true', '(true)');

-- A6. RPC security settings ------------------------------------------------
select
  p.oid::regprocedure              as signature,
  p.prosecdef                      as security_definer,
  p.proconfig                      as function_settings,
  pg_catalog.pg_get_function_result(p.oid) as result_type
from pg_catalog.pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('get_public_complaint', 'get_public_timeline')
order by 1;

-- A7. RPC result types must not contain sensitive fields -------------------
select
  count(*) as rpc_with_forbidden_columns
from pg_catalog.pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('get_public_complaint', 'get_public_timeline')
  and pg_catalog.pg_get_function_result(p.oid) ~*
      '(reporter_name|reporter_phone|reporter_auth_uid|latitude|longitude|photo_storage_path|resolution_photo_storage_path|internal_note|assigned_staff_id)';

-- A8. Execute privileges ---------------------------------------------------
select
  has_function_privilege('anon', 'public.get_public_complaint(text)', 'EXECUTE')        as anon_can_lookup,
  has_function_privilege('authenticated', 'public.get_public_complaint(text)', 'EXECUTE') as auth_can_lookup,
  has_function_privilege('anon', 'public.get_public_timeline(text)', 'EXECUTE')         as anon_can_timeline,
  has_function_privilege('authenticated', 'public.get_public_timeline(text)', 'EXECUTE')  as auth_can_timeline,
  has_function_privilege('anon', 'public.consume_public_tracking_attempt()', 'EXECUTE')   as anon_can_limit,
  has_function_privilege('authenticated', 'public.consume_public_tracking_attempt()', 'EXECUTE') as auth_can_limit;

-- A9. anon must have no direct SELECT on the complaint tables --------------
select
  t.table_name,
  has_table_privilege('anon', format('public.%I', t.table_name), 'SELECT') as anon_select
from information_schema.tables t
where t.table_schema = 'public'
  and t.table_name in (
    'complaints',
    'complaint_status_events',
    'complaint_public_updates',
    'complaint_internal_notes',
    'complaint_attachments'
  )
order by t.table_name;

-- A10. Private rate-limit table --------------------------------------------
select
  c.oid::regclass                   as rate_limit_table,
  c.relrowsecurity                  as rls_enabled,
  has_table_privilege('anon', 'private.public_tracking_rate_limit', 'SELECT')          as anon_select,
  has_table_privilege('authenticated', 'private.public_tracking_rate_limit', 'SELECT') as auth_select
from pg_catalog.pg_class c
where c.oid = to_regclass('private.public_tracking_rate_limit');

commit;

-- =========================================================================
-- PART B — TRANSACTIONAL SMOKE TEST (ROLLS BACK)
-- =========================================================================
begin;

do $$
declare
  v_token    text;
  v_id       text;
  v_count    integer;
  v_rate_hit boolean := false;
begin
  -- M1 triggers must replace both client values.
  insert into public.complaints (
    id, tracking_token, reporter_auth_uid, reporter_name, reporter_phone,
    village_id, category, priority, title, description, ward, landmark, status
  ) values (
    '#GR999999',
    'TRK-00000000000000000000000000000000',
    null,
    'M2 Test',
    '9000000000',
    'shirur-rural',
    'road',
    'normal',
    'M2 verification complaint',
    'Temporary row created inside a transaction that is rolled back.',
    'वॉर्ड १',
    'M2 test landmark',
    'submitted'
  ) returning id, tracking_token into v_id, v_token;

  if v_id is null or v_id = '#GR999999' then
    raise exception 'M1 id trigger did not replace the client id (got %)', v_id;
  end if;

  if v_token is null or v_token !~ '^TRK-[0-9a-f]{32}$' then
    raise exception 'M1 token trigger did not produce a secure token';
  end if;

  -- B1. Valid token returns exactly one complaint.
  select count(*) into v_count from public.get_public_complaint(v_token);
  if v_count <> 1 then
    raise exception 'B1 failed: get_public_complaint returned % rows, expected 1', v_count;
  end if;

  -- B2. Wrong token returns zero rows.
  select count(*) into v_count
  from public.get_public_complaint('TRK-00000000000000000000000000000000');
  if v_count <> 0 then
    raise exception 'B2 failed: wrong token returned % rows', v_count;
  end if;

  -- B3. Malformed token returns zero rows.
  select count(*) into v_count from public.get_public_complaint('not-a-token');
  if v_count <> 0 then
    raise exception 'B3 failed: malformed token returned % rows', v_count;
  end if;

  -- B4. Timeline excludes non-public events and internal notes.
  insert into public.complaint_status_events
    (complaint_id, event_type, actor_name, actor_role, description, is_public)
  values
    (v_id, 'submitted', 'M2 Test', 'resident', 'Public event', true),
    (v_id, 'internal_check', 'M2 Test', 'system', 'Internal event', false);

  insert into public.complaint_public_updates (complaint_id, author_name, message)
  values (v_id, 'M2 Staff', 'Public update');

  insert into public.complaint_internal_notes
    (complaint_id, author_name, author_staff_id, note)
  values (v_id, 'M2 Staff', 'staff-m2-test', 'Secret note');

  select count(*) into v_count from public.get_public_timeline(v_token);
  if v_count <> 2 then
    raise exception 'B4 failed: get_public_timeline returned % rows, expected 2', v_count;
  end if;

  -- B5. Rate limiter: 60 allowed, 61st raises PT429.
  delete from private.public_tracking_rate_limit;

  for i in 1..60 loop
    perform public.consume_public_tracking_attempt();
  end loop;

  begin
    perform public.consume_public_tracking_attempt();
  exception when sqlstate 'PT429' then
    v_rate_hit := true;
  end;

  if not v_rate_hit then
    raise exception 'B5 failed: rate limiter did not raise PT429 on request 61';
  end if;

  raise notice 'M2 smoke test passed for complaint % (token hidden)', v_id;
end;
$$;

-- Mandatory: discard every row written by PART B.
rollback;

-- =========================================================================
-- GO / NO-GO
--   GO only if:
--     - A1 = 0, A3 = 0 rows, A5 = 0
--     - A6 shows security_definer = t and search_path = ""
--     - A7 = 0
--     - A8: anon/auth RPC = t; anon/auth limiter = f
--     - A9: anon_select = f for all five tables
--     - A10: rls_enabled = t, anon_select = f, auth_select = f
--     - PART B prints the success NOTICE and rolls back
--   NO-GO on any mismatch or unexpected row.
-- =========================================================================
