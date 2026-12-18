-- =========================================================================
-- GramReport — M2b pre-check (READ-ONLY)
-- Run before applying 20261112000002_m2b_guest_submission.sql
-- =========================================================================
\pset pager off
\echo '== M2b pre-check: prerequisites =='

select
  to_regclass('public.complaints')            is not null as complaints_exists,
  to_regclass('public.complaint_status_events') is not null as events_exists,
  to_regclass('public.complaint_attachments') is not null as attachments_exists,
  to_regprocedure('public.get_public_complaint(text)') is not null as m2_lookup_exists,
  to_regprocedure('public.get_public_timeline(text)')  is not null as m2_timeline_exists,
  to_regprocedure('public.consume_public_submission_attempt(text)') is not null as m2b_limiter_exists,
  to_regprocedure('public.create_guest_complaint(text,text,text,text,text,text,text,numeric,numeric,text,text,text,text,text,bigint,text)') is not null as m2b_create_exists;

\echo '== M1 triggers (must both be true) =='
select
  exists (
    select 1 from pg_trigger
    where tgrelid = 'public.complaints'::regclass
      and tgname = 'trg_m1_assign_complaint_id'
      and not tgisinternal
  ) as m1_id_trigger,
  exists (
    select 1 from pg_trigger
    where tgrelid = 'public.complaints'::regclass
      and tgname = 'trg_m1_secure_tracking_token'
      and not tgisinternal
  ) as m1_token_trigger;

\echo '== Anonymous write policies (must all be false) =='
select
  exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'complaints'
      and cmd = 'INSERT' and roles::text like '%anon%'
  ) as anon_complaint_insert_policy,
  exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'complaint_status_events'
      and cmd = 'INSERT' and roles::text like '%anon%'
  ) as anon_event_insert_policy,
  exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'complaint_attachments'
      and cmd = 'INSERT' and roles::text like '%anon%'
  ) as anon_attachment_insert_policy;

\echo '== Rate-limit table (expected absent before first apply) =='
select to_regclass('private.public_submission_rate_limit') is not null as limiter_table_exists;

\echo '== Existing guest complaints (informational) =='
select count(*) as guest_complaints
from public.complaints
where reporter_auth_uid is null;

\echo '== STOP if M2/M1 prerequisites are false or any anon INSERT policy exists =='
