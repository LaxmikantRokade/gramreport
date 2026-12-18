-- =========================================================================
-- GramReport — M2b post-check
-- Catalog assertions + transactional smoke test (everything is rolled back)
-- =========================================================================
\pset pager off
\set ON_ERROR_STOP on

\echo '== A1. Functions exist and are SECURITY DEFINER with an empty search_path =='
select
  p.oid::regprocedure::text as function,
  p.prosecdef as security_definer,
  coalesce(array_to_string(p.proconfig, ','), '') as proconfig
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('consume_public_submission_attempt', 'create_guest_complaint')
order by p.proname;

\echo '== A2. Only service_role can execute (anon/auth must be false) =='
select
  has_function_privilege('anon', 'public.create_guest_complaint(text,text,text,text,text,text,text,numeric,numeric,text,text,text,text,text,bigint,text)', 'EXECUTE') as anon_can_create,
  has_function_privilege('authenticated', 'public.create_guest_complaint(text,text,text,text,text,text,text,numeric,numeric,text,text,text,text,text,bigint,text)', 'EXECUTE') as auth_can_create,
  has_function_privilege('service_role', 'public.create_guest_complaint(text,text,text,text,text,text,text,numeric,numeric,text,text,text,text,text,bigint,text)', 'EXECUTE') as service_can_create,
  has_function_privilege('anon', 'public.consume_public_submission_attempt(text)', 'EXECUTE') as anon_can_limit,
  has_function_privilege('service_role', 'public.consume_public_submission_attempt(text)', 'EXECUTE') as service_can_limit;

\echo '== A3. Rate-limit table is private and RLS-protected =='
select
  c.relrowsecurity as rls_enabled,
  has_table_privilege('anon', 'private.public_submission_rate_limit', 'SELECT') as anon_can_select,
  has_table_privilege('authenticated', 'private.public_submission_rate_limit', 'SELECT') as auth_can_select
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'private'
  and c.relname = 'public_submission_rate_limit';

\echo '== A4. No anonymous INSERT policy was introduced =='
select
  count(*) filter (where schemaname = 'public' and cmd = 'INSERT' and roles::text like '%anon%') as anon_insert_policies
from pg_policies;

\echo '== B. Transactional smoke test (rolled back) =='
begin;

select id as smoke_village from public.villages order by id limit 1 \gset

select public.consume_public_submission_attempt(repeat('a', 64));

select
  id,
  tracking_token,
  status,
  reporter_name,
  is_duplicate
from public.create_guest_complaint(
  :'smoke_village',
  'road',
  'normal',
  'M2b transactional smoke test',
  'This complaint is created inside a transaction and is always rolled back.',
  'ward-smoke',
  null,
  null,
  null,
  'Smoke Test',
  null,
  'IDEM-1730000000000-0123456789abcdef0123456789abcdef',
  null,
  null,
  null,
  null
);

select
  (select count(*) from public.complaints where client_submission_id = 'IDEM-1730000000000-0123456789abcdef0123456789abcdef') as complaint_rows,
  (select count(*) from public.complaint_status_events e
     join public.complaints c on c.id = e.complaint_id
     where c.client_submission_id = 'IDEM-1730000000000-0123456789abcdef0123456789abcdef') as event_rows;

\echo '== B2. Replaying the same key must return the same row, not a second one =='
select id, is_duplicate
from public.create_guest_complaint(
  :'smoke_village',
  'road',
  'normal',
  'M2b transactional smoke test',
  'This complaint is created inside a transaction and is always rolled back.',
  'ward-smoke',
  null,
  null,
  null,
  'Smoke Test',
  null,
  'IDEM-1730000000000-0123456789abcdef0123456789abcdef',
  null,
  null,
  null,
  null
);

select count(*) as complaint_rows_after_replay
from public.complaints
where client_submission_id = 'IDEM-1730000000000-0123456789abcdef0123456789abcdef';

rollback;

\echo '== PASS if: A1 prosecdef=true + search_path=, A2 anon/auth=false, service=true,'
\echo '   A3 rls=true + anon/auth select=false, A4 anon_insert_policies=0,'
\echo '   B complaint_rows=1, event_rows=1, B2 is_duplicate=true, replay count=1 =='
