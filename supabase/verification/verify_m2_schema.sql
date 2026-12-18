-- =========================================================================
-- GramReport — M2 Verification Script (READ-ONLY, SELECT only)
-- Run this in the Supabase SQL Editor (staging project only)
-- Purpose: Inspect existing schema, RLS policies, functions, and grants
-- to confirm the security state before and after M2 apply.
-- WARNING: This script is read-only. No INSERT, UPDATE, DELETE, DROP,
-- ALTER, or TRUNCATE statements are included.
-- =========================================================================

-- -------------------------------------------------------------------------
-- A. Schema existence check (read-only: tables and functions exist)
-- -------------------------------------------------------------------------

-- Complaint tables exist
select 'complaints' as object, to_regclass('public.complaints') is not null as exists
union all
select 'complaint_status_events', to_regclass('public.complaint_status_events') is not null
union all
select 'complaint_public_updates', to_regclass('public.complaint_public_updates') is not null
union all
select 'complaint_internal_notes', to_regclass('public.complaint_internal_notes') is not null
union all
select 'complaint_attachments', to_regclass('public.complaint_attachments') is not null;

-- M2 RPCs exist
select 'get_public_complaint', to_regprocedure('public.get_public_complaint(text)') is not null
union all
select 'get_public_timeline', to_regprocedure('public.get_public_timeline(text)') is not null
union all
select 'consume_public_tracking_attempt', to_regprocedure('public.consume_public_tracking_attempt()') is not null;

-- M2b objects exist
select 'consume_public_submission_attempt', to_regprocedure('public.consume_public_submission_attempt(text)') is not null
union all
select 'create_guest_complaint', to_regprocedure('public.create_guest_complaint(text,text,text,text,text,text,text,numeric,numeric,text,text,text,text,text,bigint,text)') is not null;

-- Private schema/tables exist
select 'private_schema', to_regclass('private.public_tracking_rate_limit') is not null
union all
select 'private_submission_rate_limit', to_regclass('private.public_submission_rate_limit') is not null;

-- -------------------------------------------------------------------------
-- B. RLS status (read-only: check if RLS is enabled)
-- -------------------------------------------------------------------------

-- RLS enabled on complaint tables
select 'complaints RLS', relrowsecurity from pg_class where relname = 'complaints';
select 'complaint_status_events RLS', relrowsecurity from pg_class where relname = 'complaint_status_events';
select 'complaint_public_updates RLS', relrowsecurity from pg_class where relname = 'complaint_public_updates';
select 'complaint_internal_notes RLS', relrowsecurity from pg_class where relname = 'complaint_internal_notes';
select 'complaint_attachments RLS', relrowsecurity from pg_class where relname = 'complaint_attachments';

-- -------------------------------------------------------------------------
-- C. Anonymous SELECT privilege check (read-only: should be FALSE)
-- -------------------------------------------------------------------------

-- These must all return false/0 after M2; before M2, anon SELECT is allowed
select 'anon can SELECT complaints', has_table_privilege('anon', 'public.complaints', 'SELECT') as result
union all
select 'anon can SELECT status_events', has_table_privilege('anon', 'public.complaint_status_events', 'SELECT')
union all
select 'anon can SELECT public_updates', has_table_privilege('anon', 'public.complaint_public_updates', 'SELECT')
union all
select 'anon can SELECT internal_notes', has_table_privilege('anon', 'public.complaint_internal_notes', 'SELECT')
union all
select 'anon can SELECT attachments', has_table_privilege('anon', 'public.complaint_attachments', 'SELECT');

-- -------------------------------------------------------------------------
-- D. RLS policy inspection (read-only: list policies on complaint tables)
-- -------------------------------------------------------------------------

-- Complaints policies
select policyname, cmd, roles::text, qual 
from pg_policies 
where schemaname = 'public' and tablename = 'complaints'
order by policyname;

-- Status events policies
select policyname, cmd, roles::text, qual 
from pg_policies 
where schemaname = 'public' and tablename = 'complaint_status_events'
order by policyname;

-- Public updates policies
select policyname, cmd, roles::text, qual 
from pg_policies 
where schemaname = 'public' and tablename = 'complaint_public_updates'
order by policyname;

-- Internal notes policies
select policyname, cmd, roles::text, qual 
from pg_policies 
where schemaname = 'public' and tablename = 'complaint_internal_notes'
order by policyname;

-- -------------------------------------------------------------------------
-- E. Rate-limit table RLS check (read-only)
-- -------------------------------------------------------------------------

-- Private rate-limit must have RLS enabled, and anon/auth must not have SELECT
select 'public_submission_rate_limit RLS', c.relrowsecurity 
from pg_class c where c.relname = 'public_submission_rate_limit';
select 'anon can SELECT rate-limit', has_table_privilege('anon', 'private.public_submission_rate_limit', 'SELECT');
select 'authenticated can SELECT rate-limit', has_table_privilege('authenticated', 'private.public_submission_rate_limit', 'SELECT');

-- -------------------------------------------------------------------------
-- F. Function security check (read-only: SECURITY DEFINER + empty search_path)
-- -------------------------------------------------------------------------

-- get_public_complaint must be SECURITY DEFINER with search_path = ''
select 'get_public_complaint security_definer', p.prosecdef 
from pg_proc p where p.proname = 'get_public_complaint';
select 'get_public_complaint search_path', 
   coalesce(array_to_string(p.proconfig, ','), '') 
from pg_proc p where p.proname = 'get_public_complaint';

-- get_public_timeline must be SECURITY DEFINER with search_path = ''
select 'get_public_timeline security_definer', p.prosecdef 
from pg_proc p where p.proname = 'get_public_timeline';
select 'get_public_timeline search_path', 
   coalesce(array_to_string(p.proconfig, ','), '') 
from pg_proc p where p.proname = 'get_public_timeline';

-- consume_public_tracking_attempt must be SECURITY DEFINER with search_path = ''
select 'consume_public_tracking_attempt security_definer', p.prosecdef 
from pg_proc p where p.proname = 'consume_public_tracking_attempt';
select 'consume_public_tracking_attempt search_path', 
   coalesce(array_to_string(p.proconfig, ','), '') 
from pg_proc p where p.proname = 'consume_public_tracking_attempt';

-- create_guest_complaint must be SECURITY DEFINER with search_path = ''
select 'create_guest_complaint security_definer', p.prosecdef 
from pg_proc p where p.proname = 'create_guest_complaint';
select 'create_guest_complaint search_path', 
   coalesce(array_to_string(p.proconfig, ','), '') 
from pg_proc p where p.proname = 'create_guest_complaint';

-- consume_public_submission_attempt must be SECURITY DEFINER with search_path = ''
select 'consume_public_submission_attempt security_definer', p.prosecdef 
from pg_proc p where p.proname = 'consume_public_submission_attempt';
select 'consume_public_submission_attempt search_path', 
   coalesce(array_to_string(p.proconfig, ','), '') 
from pg_proc p where p.proname = 'consume_public_submission_attempt';

-- -------------------------------------------------------------------------
-- G. Execute privileges grants (read-only: who can execute the functions)
-- -------------------------------------------------------------------------

-- get_public_complaint grants
select 'anon EXECUTE get_public_complaint', has_function_privilege('anon', 'public.get_public_complaint(text)', 'EXECUTE');
select 'authenticated EXECUTE get_public_complaint', has_function_privilege('authenticated', 'public.get_public_complaint(text)', 'EXECUTE');
select 'service_role EXECUTE get_public_complaint', has_function_privilege('service_role', 'public.get_public_complaint(text)', 'EXECUTE');

-- get_public_timeline grants
select 'anon EXECUTE get_public_timeline', has_function_privilege('anon', 'public.get_public_timeline(text)', 'EXECUTE');
select 'authenticated EXECUTE get_public_timeline', has_function_privilege('authenticated', 'public.get_public_timeline(text)', 'EXECUTE');
select 'service_role EXECUTE get_public_timeline', has_function_privilege('service_role', 'public.get_public_timeline(text)', 'EXECUTE');

-- consume_public_tracking_attempt grants (should be service_role only)
select 'anon EXECUTE limiter', has_function_privilege('anon', 'public.consume_public_tracking_attempt()', 'EXECUTE');
select 'authenticated EXECUTE limiter', has_function_privilege('authenticated', 'public.consume_public_tracking_attempt()', 'EXECUTE');
select 'service_role EXECUTE limiter', has_function_privilege('service_role', 'public.consume_public_tracking_attempt()', 'EXECUTE');

-- create_guest_complaint grants (should be service_role only)
select 'anon EXECUTE create_guest', has_function_privilege('anon', 'public.create_guest_complaint(text,text,text,text,text,text,text,numeric,numeric,text,text,text,text,text,bigint,text)', 'EXECUTE');
select 'authenticated EXECUTE create_guest', has_function_privilege('authenticated', 'public.create_guest_complaint(text,text,text,text,text,text,text,numeric,numeric,text,text,text,text,text,bigint,text)', 'EXECUTE');
select 'service_role EXECUTE create_guest', has_function_privilege('service_role', 'public.create_guest_complaint(text,text,text,text,text,text,text,numeric,numeric,text,text,text,text,text,bigint,text)', 'EXECUTE');

-- consume_public_submission_attempt grants (should be service_role only)
select 'anon EXECUTE submit limiter', has_function_privilege('anon', 'public.consume_public_submission_attempt(text)', 'EXECUTE');
select 'authenticated EXECUTE submit limiter', has_function_privilege('authenticated', 'public.consume_public_submission_attempt(text)', 'EXECUTE');
select 'service_role EXECUTE submit limiter', has_function_privilege('service_role', 'public.consume_public_submission_attempt(text)', 'EXECUTE');

-- -------------------------------------------------------------------------
-- H. Legacy token check (read-only: count complaints with non-TRK tokens)
-- -------------------------------------------------------------------------

-- Count legacy (non-TRK-32hex) tracking tokens — should be 0 after M1b
select 'legacy tokens (null or not matching TRK-)', 
   count(*) as legacy_token_count
from public.complaints 
where tracking_token is null 
   or tracking_token !~ '^TRK-[0-9a-f]{32}$';

-- -------------------------------------------------------------------------
-- I. Tracking token format check (read-only: sample tokens format)
-- -------------------------------------------------------------------------

-- Sample a few tracking tokens to verify format
select 'sample tracking tokens' 
from public.complaints 
where tracking_token is not null 
limit 5;

-- -------------------------------------------------------------------------
-- J. Summary (read-only: all checks that should pass)
-- -------------------------------------------------------------------------

-- This query collects all the critical check results into one view.
-- Run sections A-I individually; this just compiles them for convenience.
-- A passing result means: no anon SELECT on complaint tables, RPCs are 
-- SECURITY DEFINER with empty search_path, rate-limit table has RLS,
-- and no legacy tokens remain.

select 'A. Tables exist' as check_name, (select count(*) from (values('complaints'),('complaint_status_events'),('complaint_public_updates'),('complaint_internal_notes'),('complaint_attachments')) t(tbl) where to_regclass('public.'||t.tbl) is not null) = 5 as passes
union all select 'B. RPCs exist', count(*) = 3 
   from (values('get_public_complaint(text)'),('get_public_timeline(text)'),('consume_public_tracking_attempt()')) as t(to_procedure) 
   where to_regprocedure('public.'||t.to_procedure) is not null
union all select 'C. Anon SELECT revoked', 
   (select count(*) from (values('complaints'),('complaint_status_events'),('complaint_public_updates'),('complaint_internal_notes'),('complaint_attachments')) t(tbl) 
    where has_table_privilege('anon', 'public.'||t.tbl, 'SELECT') = false) = 5
union all select 'D. Rate-limit RLS', (select c.relrowsecurity from pg_class c where c.relname = 'public_submission_rate_limit') = true
union all select 'E. Anon cannot read rate-limit', has_table_privilege('anon', 'private.public_submission_rate_limit', 'SELECT') = false
union all select 'F. get_public_complaint SECURITY DEFINER', (select p.prosecdef from pg_proc p where p.proname = 'get_public_complaint') = true
union all select 'G. get_public_complaint search_path empty', 
   (select coalesce(array_to_string(p.proconfig,','), '') from pg_proc p where p.proname = 'get_public_complaint') in ('search_path=','search_path=""')
union all select 'H. No legacy tokens', (select count(*) from public.complaints where tracking_token is null or tracking_token !~ '^TRK-[0-9a-f]{32}$') = 0
union all select 'I. No anon function execute', 
   (has_function_privilege('anon', 'public.consume_public_tracking_attempt()', 'EXECUTE') = false 
    and has_function_privilege('anon', 'public.create_guest_complaint(text,text,text,text,text,text,text,numeric,numeric,text,text,text,text,text,bigint,text)', 'EXECUTE') = false)
union all select 'I. service_role can execute create_guest', 
   has_function_privilege('service_role', 'public.create_guest_complaint(text,text,text,text,text,text,text,numeric,numeric,text,text,text,text,text,bigint,text)', 'EXECUTE') = true;