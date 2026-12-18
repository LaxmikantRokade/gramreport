-- =========================================================================
-- GramReport — M5 POST-MIGRATION SECURITY VERIFICATION (READ-ONLY)
-- Run AFTER: supabase/migrations/20261112000003_m5_security_hardening.sql
-- =========================================================================
begin transaction read only;

-- 1. All SECURITY DEFINER functions in public/private have search_path=''
select
  n.nspname,
  p.oid::regprocedure as signature,
  r.rolname as owner,
  p.prosecdef as security_definer,
  p.proconfig
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
join pg_roles r on r.oid = p.proowner
where n.nspname in ('public', 'private')
  and p.prosecdef
order by 1, 2;

-- 2. Execute privilege audit across helper, M1, M2, M2b functions
select
  p.oid::regprocedure as signature,
  has_function_privilege('public', p.oid, 'EXECUTE')        as public_exec,
  has_function_privilege('anon', p.oid, 'EXECUTE')          as anon_exec,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth_exec,
  has_function_privilege('service_role', p.oid, 'EXECUTE')  as svc_exec
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
order by 1;

-- 3. Default ACL audit for role postgres in schema public
select
  pg_get_userbyid(d.defaclrole) as owner_role,
  d.defaclobjtype,
  d.defaclacl::text as default_acl
from pg_default_acl d
where d.defaclnamespace = 'public'::regnamespace
order by 1, 2;

-- 4. Anon/authenticated table privileges & RLS status
select
  t.tablename,
  c.relrowsecurity as rls_enabled,
  has_table_privilege('anon', format('public.%I', t.tablename), 'SELECT') as anon_sel,
  has_table_privilege('anon', format('public.%I', t.tablename), 'INSERT') as anon_ins,
  has_table_privilege('authenticated', format('public.%I', t.tablename), 'DELETE') as auth_del
from pg_tables t
join pg_class c on c.relname = t.tablename and c.relnamespace = 'public'::regnamespace
where t.schemaname = 'public'
order by t.tablename;

-- 5. Confirm zero un-scoped policies on complaint_internal_notes & water_schedule_audits
select schemaname, tablename, policyname, cmd, roles::text, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
  and tablename in ('complaint_internal_notes', 'complaint_attachments', 'water_schedule_audits', 'objects', 'water_schedules', 'village_updates')
order by schemaname, tablename, policyname;

commit;
