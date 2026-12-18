-- =========================================================================
-- GramReport — M1 PRE-MIGRATION VERIFICATION (READ-ONLY)
-- Run BEFORE: supabase/migrations/20261111000001_m1_secure_tracking_tokens.sql
-- =========================================================================
--
-- HOW TO RUN
--   Supabase Dashboard -> SQL Editor, or:
--     psql "$DATABASE_URL" -f supabase/verification/01_m1_pre.sql
--
-- SAFETY
--   This script is wrapped in a READ ONLY transaction. It performs SELECTs
--   only. It must be run with a role that can read pg_catalog/pg_proc
--   (postgres / service role).
--
-- EXPECTED BASELINE (from Phase 0 audit)
--   - complaints row count = 0
--   - legacy tracking token count = 0
--   - RLS enabled on all four complaint tables
--   - extensions.gen_random_bytes(integer) present
--   - unique indexes on id, tracking_token, client_submission_id
--   - NO M1 functions / sequence / triggers yet
-- =========================================================================

begin transaction read only;

-- 1. Environment -----------------------------------------------------------
select
  current_user                                as current_role,
  current_setting('server_version')           as pg_version,
  (select bool_or(r.rolbypassrls or r.rolsuper)
     from pg_catalog.pg_roles r
    where r.rolname = current_user)            as migration_role_bypasses_rls;

-- 2. Complaint data shape --------------------------------------------------
select
  count(*)                                                              as total_complaints,
  count(*) filter (where tracking_token ~ '^TRK-[0-9a-f]{32}$')         as secure_tokens,
  count(*) filter (where tracking_token !~ '^TRK-[0-9a-f]{32}$')        as legacy_tokens,
  count(*) filter (where tracking_token is null)                        as null_tokens
from public.complaints;

select
  min(id)                                  as min_id,
  max(id)                                  as max_id,
  max((pg_catalog.substring(id::text, 4))::bigint)
    filter (where id ~ '^#GR[0-9]{1,18}$') as max_numeric_id_suffix
from public.complaints;

-- 3. Column contract (expect id varchar(32), tracking_token varchar(64)) ---
select column_name, data_type, character_maximum_length, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'complaints'
  and column_name in ('id', 'tracking_token', 'client_submission_id', 'reporter_auth_uid')
order by column_name;

-- 4. Constraints and indexes ----------------------------------------------
select conname, contype, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.complaints'::regclass
order by contype, conname;

select indexname, indexdef
from pg_indexes
where schemaname = 'public' and tablename = 'complaints'
order by indexname;

-- 5. RLS status of the four complaint tables -------------------------------
select
  c.relname,
  c.relrowsecurity      as rls_enabled,
  c.relforcerowsecurity as force_rls
from pg_class c
where c.oid in (
  'public.complaints'::regclass,
  'public.complaint_status_events'::regclass,
  'public.complaint_public_updates'::regclass,
  'public.complaint_internal_notes'::regclass
)
order by c.relname;

-- 6. pgcrypto location (expect extensions.gen_random_bytes) ----------------
select extname, extnamespace::regnamespace as installed_schema, extversion
from pg_extension
where extname in ('pgcrypto', 'uuid-ossp');

select n.nspname as schema_name, p.proname, p.pronargs
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where p.proname in ('gen_random_bytes', 'gen_random_uuid')
order by n.nspname, p.proname;

-- 7. M1 objects must NOT exist yet -----------------------------------------
select
  to_regprocedure('public.generate_tracking_token()')       as fn_generate_token,
  to_regprocedure('public.next_complaint_id()')             as fn_next_id,
  to_regprocedure('public.ensure_secure_tracking_token()')  as fn_token_trigger,
  to_regprocedure('public.assign_complaint_id()')           as fn_id_trigger,
  to_regclass('public.complaints_id_seq')                   as id_sequence;

select tgname
from pg_trigger
where tgrelid = 'public.complaints'::regclass
  and not tgisinternal
order by tgname;

-- 8. Existing helper functions / ownership (M5 context, do not change) ----
select
  p.oid::regprocedure             as signature,
  p.prosecdef                     as security_definer,
  p.proconfig                     as function_settings,
  r.rolname                       as owner,
  r.rolbypassrls                  as owner_bypasses_rls,
  has_function_privilege('anon', p.oid, 'EXECUTE')          as anon_exec,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_exec,
  has_function_privilege('service_role', p.oid, 'EXECUTE')  as service_role_exec
from pg_proc p
join pg_roles r on r.oid = p.proowner
where p.pronamespace = 'public'::regnamespace
order by 1;

-- 9. Table ACL context (M3/M5 reference only) -------------------------------
select
  c.relname,
  case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end as grantee,
  a.privilege_type
from pg_class c
cross join lateral aclexplode(c.relacl) a
where c.relnamespace = 'public'::regnamespace
  and c.relname in (
    'complaints',
    'complaint_status_events',
    'complaint_public_updates',
    'complaint_internal_notes'
  )
order by c.relname, grantee, a.privilege_type;

-- 10. Valid village for the post-check smoke test --------------------------
select id, name_en
from public.villages
order by id;

commit;

-- =========================================================================
-- GO / NO-GO FOR M1
--   GO when:
--     - extensions.gen_random_bytes exists
--     - unique constraints exist on id / tracking_token / client_submission_id
--     - M1 functions, sequence and triggers are all absent
--     - migration role bypasses RLS (or owns complaints with FORCE RLS off)
--   NO-GO when:
--     - any unique constraint is missing (token collision safety net)
--     - gen_random_bytes is not in the extensions schema
--     - M1 objects already exist with an unexpected definition
--   Legacy token count > 0 does NOT block M1. It only blocks M1b.
-- =========================================================================
