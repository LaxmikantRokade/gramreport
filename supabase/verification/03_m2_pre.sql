-- =========================================================================
-- GramReport — M2 PRE-MIGRATION VERIFICATION (READ-ONLY)
-- Run BEFORE: supabase/migrations/20261112000001_m2_public_tracking.sql
-- =========================================================================
--
-- HOW TO RUN
--   Supabase Dashboard -> SQL Editor, or:
--     psql "$STAGING_DATABASE_URL" -f supabase/verification/03_m2_pre.sql
--
-- SAFETY
--   Wrapped in a READ ONLY transaction. SELECTs only. No object is created,
--   altered or dropped. No row is written.
--
-- EXPECTED BASELINE
--   - Migrations 1–7 and M1 are applied and verified.
--   - complaint count may be 0; if not, legacy_tokens MUST be 0.
--   - The leaky policy still exists (M2 has not run).
--   - anon has SELECT on the complaint tables (migration 7).
--   - The M2 functions and private schema do not exist yet.
-- =========================================================================

begin transaction read only;

-- 1. Environment -----------------------------------------------------------
select
  current_user                                as current_role,
  current_setting('server_version')           as pg_version,
  (select bool_or(r.rolbypassrls or r.rolsuper)
     from pg_catalog.pg_roles r
    where r.rolname = current_user)            as migration_role_bypasses_rls;

-- 2. Complaint data and token shape ---------------------------------------
select
  count(*)                                                          as total_complaints,
  count(*) filter (where tracking_token ~ '^TRK-[0-9a-f]{32}$')     as secure_tokens,
  count(*) filter (where tracking_token !~ '^TRK-[0-9a-f]{32}$')    as legacy_tokens,
  count(*) filter (where tracking_token is null)                    as null_tokens
from public.complaints;

-- 3. Required objects ------------------------------------------------------
select
  to_regclass('public.complaints')               as complaints_table,
  to_regclass('public.complaint_status_events')  as status_events_table,
  to_regclass('public.complaint_public_updates') as public_updates_table,
  to_regclass('public.complaint_internal_notes') as internal_notes_table,
  to_regclass('public.complaint_attachments')    as attachments_table,
  to_regprocedure('auth.uid()')                  as auth_uid_fn,
  to_regprocedure('public.is_staff(text)')       as is_staff_fn,
  to_regprocedure('extensions.digest(text, text)') as digest_fn;

-- 4. Existing policies on the three public-read tables --------------------
select
  tablename,
  policyname,
  cmd,
  roles,
  qual,
  with_check
from pg_catalog.pg_policies
where schemaname = 'public'
  and tablename in (
    'complaints',
    'complaint_status_events',
    'complaint_public_updates'
  )
order by tablename, cmd, policyname;

-- 5. anon/authenticated table privileges (migration 7 baseline) -----------
select
  t.table_name,
  has_table_privilege('anon',          format('public.%I', t.table_name), 'SELECT') as anon_select,
  has_table_privilege('authenticated', format('public.%I', t.table_name), 'SELECT') as authenticated_select,
  has_table_privilege('anon',          format('public.%I', t.table_name), 'INSERT') as anon_insert,
  has_table_privilege('authenticated', format('public.%I', t.table_name), 'INSERT') as authenticated_insert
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

-- 6. M2 objects must NOT exist yet ----------------------------------------
select
  to_regclass('private.public_tracking_rate_limit') as private_rate_limit_table,
  to_regprocedure('public.consume_public_tracking_attempt()') as limiter_fn,
  to_regprocedure('public.get_public_complaint(text)')        as complaint_rpc,
  to_regprocedure('public.get_public_timeline(text)')         as timeline_rpc;

-- 7. GO / NO-GO ------------------------------------------------------------
--   GO only if:
--     - legacy_tokens = 0 (and null_tokens = 0)
--     - all five tables, auth.uid(), is_staff(text) and digest(text,text) exist
--     - the leaky policy is present (it is removed by M2)
--     - the M2 functions/table/schema are absent
--   NO-GO if any check is unexpected, or if legacy_tokens > 0.
-- =========================================================================

commit;
