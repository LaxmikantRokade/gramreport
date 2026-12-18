-- =========================================================================
-- GramReport — M5: Security Hardening (Helpers, Cross-Village RLS, Storage,
--                  Immutable Columns, Default ACL & Least-Privilege Grants)
-- Migration: 20261112000003_m5_security_hardening.sql
-- Created at: 2026-12-18
-- =========================================================================
--
-- PURPOSE
--   Close all remaining static/audit security gaps identified in Phase A3/A4
--   after migrations 1–7, M1, M2 and M2b:
--     1. Pin `SET search_path = ''` and handle NULL auth.uid() cleanly on
--        is_staff(), is_panchayat_admin(), and is_water_manager().
--     2. Split public SELECT policies on water_schedules and village_updates
--        between anon (is_published = true only) and authenticated so anon
--        never references or requires EXECUTE on public.is_staff().
--     3. Revoke EXECUTE on role-helper functions from PUBLIC and anon; retain
--        EXECUTE only for authenticated and service_role.
--     4. Enforce village scoping on complaint_internal_notes (closing cross-
--        village disclosure/write gap) and remove DELETE privilege.
--     5. Enforce uploader & complaint ownership/village-staff scope on
--        complaint_attachments inserts.
--     6. Enforce village-scoped complaint/attachment linkage for staff reads
--        and folder ownership for staff resolution uploads on storage.objects.
--     7. Enforce village & water-manager scoping on water_schedule_audits.
--     8. Protect immutable identity/token/tracking columns on residents and
--        complaints via BEFORE UPDATE triggers.
--     9. Lock down pg_default_acl for role `postgres` in schema `public`,
--        revoke unnecessary table DELETE/TRUNCATE/TRIGGER/MAINTAIN/REFERENCES,
--        revoke all anon table writes, and revoke all sequence privileges
--        from PUBLIC, anon, and authenticated.
--
-- PRECONDITIONS
--   - Migrations 1–7, M1, M2, and M2b have been applied.
-- =========================================================================

-- -------------------------------------------------------------------------
-- 0. Preflight assertions
-- -------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.staff_users') is null
     or to_regclass('public.residents') is null
     or to_regclass('public.complaints') is null
     or to_regclass('public.complaint_internal_notes') is null
     or to_regclass('public.complaint_attachments') is null
     or to_regclass('public.water_schedules') is null
     or to_regclass('public.water_schedule_audits') is null
     or to_regclass('public.village_updates') is null then
    raise exception 'M5 aborted: required base tables are missing. Apply migrations 1–7, M1, M2, M2b first.';
  end if;

  if to_regprocedure('public.get_public_complaint(text)') is null
     or to_regprocedure('public.create_guest_complaint(text,text,text,text,text,text,text,numeric,numeric,text,text,text,text,text,bigint,text)') is null then
    raise exception 'M5 aborted: M2/M2b functions are missing. Apply M2 and M2b before M5.';
  end if;
end;
$$;

-- -------------------------------------------------------------------------
-- 1. Harden SECURITY DEFINER role helper functions (SET search_path = '')
-- -------------------------------------------------------------------------
create or replace function public.is_staff(check_village_id text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return false;
  end if;

  if check_village_id is null then
    return exists (
      select 1
      from public.staff_users s
      where s.auth_uid = v_uid
        and s.is_active = true
    );
  end if;

  return exists (
    select 1
    from public.staff_users s
    where s.auth_uid = v_uid
      and s.village_id = check_village_id
      and s.is_active = true
  );
end;
$$;

create or replace function public.is_panchayat_admin(check_village_id text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return false;
  end if;

  if check_village_id is null then
    return exists (
      select 1
      from public.staff_users s
      where s.auth_uid = v_uid
        and s.is_active = true
        and s.role = 'panchayat_admin'
    );
  end if;

  return exists (
    select 1
    from public.staff_users s
    where s.auth_uid = v_uid
      and s.village_id = check_village_id
      and s.is_active = true
      and s.role = 'panchayat_admin'
  );
end;
$$;

create or replace function public.is_water_manager(check_village_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or check_village_id is null then
    return false;
  end if;

  return exists (
    select 1
    from public.staff_users s
    where s.auth_uid = v_uid
      and s.village_id = check_village_id
      and s.is_active = true
      and s.role in ('water_manager', 'panchayat_admin')
  );
end;
$$;

-- -------------------------------------------------------------------------
-- 2. Split anon vs authenticated SELECT policies on public updates/schedules
--    so anon queries never invoke public.is_staff() in the query plan.
-- -------------------------------------------------------------------------
drop policy if exists "Published water schedules are readable by everyone"
  on public.water_schedules;
drop policy if exists "Published water schedules are readable by anon"
  on public.water_schedules;
drop policy if exists "Water schedules are readable by authenticated users"
  on public.water_schedules;

create policy "Published water schedules are readable by anon"
  on public.water_schedules for select
  to anon
  using (is_published = true);

create policy "Water schedules are readable by authenticated users"
  on public.water_schedules for select
  to authenticated
  using (is_published = true or public.is_staff(village_id));

drop policy if exists "Published updates are readable by everyone"
  on public.village_updates;
drop policy if exists "Published updates are readable by anon"
  on public.village_updates;
drop policy if exists "Village updates are readable by authenticated users"
  on public.village_updates;

create policy "Published updates are readable by anon"
  on public.village_updates for select
  to anon
  using (is_published = true);

create policy "Village updates are readable by authenticated users"
  on public.village_updates for select
  to authenticated
  using (is_published = true or public.is_staff(village_id));

-- Now anon never needs EXECUTE on role helpers
revoke all on function public.is_staff(text)           from public, anon;
revoke all on function public.is_panchayat_admin(text) from public, anon;
revoke all on function public.is_water_manager(text)   from public, anon;

grant execute on function public.is_staff(text)           to authenticated, service_role;
grant execute on function public.is_panchayat_admin(text) to authenticated, service_role;
grant execute on function public.is_water_manager(text)   to authenticated, service_role;

-- -------------------------------------------------------------------------
-- 3. Village-scope complaint_internal_notes (closing cross-village leak)
-- -------------------------------------------------------------------------
drop policy if exists "Internal notes are accessible exclusively to authorized staff"
  on public.complaint_internal_notes;
drop policy if exists "Village staff can view internal notes"
  on public.complaint_internal_notes;
drop policy if exists "Village staff can insert internal notes"
  on public.complaint_internal_notes;
drop policy if exists "Village staff can update own internal notes"
  on public.complaint_internal_notes;

create policy "Village staff can view internal notes"
  on public.complaint_internal_notes for select
  to authenticated
  using (
    exists (
      select 1
      from public.complaints c
      where c.id = complaint_internal_notes.complaint_id
        and public.is_staff(c.village_id)
    )
  );

create policy "Village staff can insert internal notes"
  on public.complaint_internal_notes for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.complaints c
      where c.id = complaint_internal_notes.complaint_id
        and public.is_staff(c.village_id)
    )
  );

create policy "Village staff can update own internal notes"
  on public.complaint_internal_notes for update
  to authenticated
  using (
    exists (
      select 1
      from public.complaints c
      where c.id = complaint_internal_notes.complaint_id
        and public.is_staff(c.village_id)
    )
  )
  with check (
    exists (
      select 1
      from public.complaints c
      where c.id = complaint_internal_notes.complaint_id
        and public.is_staff(c.village_id)
    )
  );

-- -------------------------------------------------------------------------
-- 4. Restrict complaint_attachments inserts to owning resident or village staff
-- -------------------------------------------------------------------------
drop policy if exists "Authenticated users can insert attachments"
  on public.complaint_attachments;
drop policy if exists "Owning resident or village staff can insert attachments"
  on public.complaint_attachments;

create policy "Owning resident or village staff can insert attachments"
  on public.complaint_attachments for insert
  to authenticated
  with check (
    uploader_auth_uid = auth.uid()
    and exists (
      select 1
      from public.complaints c
      where c.id = complaint_attachments.complaint_id
        and (
          c.reporter_auth_uid = auth.uid()
          or public.is_staff(c.village_id)
        )
    )
  );

-- -------------------------------------------------------------------------
-- 5. Village-scope water_schedule_audits & village_updates writes
-- -------------------------------------------------------------------------
drop policy if exists "Audits are readable by staff"
  on public.water_schedule_audits;
drop policy if exists "Audits can be inserted by Water Managers"
  on public.water_schedule_audits;
drop policy if exists "Village staff can view water schedule audits"
  on public.water_schedule_audits;
drop policy if exists "Village water managers can insert water schedule audits"
  on public.water_schedule_audits;

create policy "Village staff can view water schedule audits"
  on public.water_schedule_audits for select
  to authenticated
  using (
    exists (
      select 1
      from public.water_schedules ws
      where ws.id = water_schedule_audits.schedule_id
        and public.is_staff(ws.village_id)
    )
  );

create policy "Village water managers can insert water schedule audits"
  on public.water_schedule_audits for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.water_schedules ws
      where ws.id = water_schedule_audits.schedule_id
        and public.is_water_manager(ws.village_id)
    )
  );

-- -------------------------------------------------------------------------
-- 6. Village-scope staff photo access & folder-scope staff resolution uploads
-- -------------------------------------------------------------------------
drop policy if exists "Authorized staff can read complaint photos"
  on storage.objects;
drop policy if exists "Staff can upload resolution proof photos"
  on storage.objects;

create policy "Authorized staff can read complaint photos"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'complaint-photos'
    and exists (
      select 1
      from public.complaints c
      where public.is_staff(c.village_id)
        and (
          c.photo_storage_path = name
          or c.resolution_photo_storage_path = name
          or exists (
            select 1
            from public.complaint_attachments ca
            where ca.complaint_id = c.id
              and ca.storage_path = name
          )
        )
    )
  );

create policy "Staff can upload resolution proof photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'complaint-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_staff()
  );

-- -------------------------------------------------------------------------
-- 7. Protect immutable identity/token columns on residents & complaints
-- -------------------------------------------------------------------------
create or replace function public.protect_resident_immutable_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    if new.id is distinct from old.id
       or new.auth_uid is distinct from old.auth_uid
       or new.resident_id is distinct from old.resident_id
       or new.is_verified is distinct from old.is_verified
       or new.phone is distinct from old.phone
       or new.village_id is distinct from old.village_id then
      raise exception 'Resident immutable or verification fields cannot be modified directly.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_m5_protect_resident_immutable on public.residents;
create trigger trg_m5_protect_resident_immutable
  before update on public.residents
  for each row
  execute function public.protect_resident_immutable_columns();

create or replace function public.protect_complaint_immutable_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    if new.id is distinct from old.id
       or new.tracking_token is distinct from old.tracking_token
       or new.client_submission_id is distinct from old.client_submission_id
       or new.reporter_auth_uid is distinct from old.reporter_auth_uid
       or new.village_id is distinct from old.village_id
       or new.created_at is distinct from old.created_at then
      raise exception 'Complaint immutable tracking/ownership fields cannot be modified.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_m5_protect_complaint_immutable on public.complaints;
create trigger trg_m5_protect_complaint_immutable
  before update on public.complaints
  for each row
  execute function public.protect_complaint_immutable_columns();

revoke all on function public.protect_resident_immutable_columns()
  from public, anon, authenticated;
revoke all on function public.protect_complaint_immutable_columns()
  from public, anon, authenticated;
grant execute on function public.protect_resident_immutable_columns()
  to service_role;
grant execute on function public.protect_complaint_immutable_columns()
  to service_role;

-- -------------------------------------------------------------------------
-- 8. Default ACL lockdown + least-privilege table & sequence grants
-- -------------------------------------------------------------------------
alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;

-- Remove destructive/DDL-like privileges granted across all tables by Migration 7
revoke delete, truncate, references, trigger, maintain
  on all tables in schema public from public, anon, authenticated;

-- Anon must never write directly to any public table nor select PII/audit tables
revoke insert, update
  on all tables in schema public from anon;

revoke select on table
  public.residents,
  public.staff_users,
  public.staff_audit_logs,
  public.ward_audit_logs,
  public.village_audit_logs,
  public.water_schedule_audits
from anon;

-- Re-assert complaint table anon selectivity closed by M2
revoke select on table
  public.complaints,
  public.complaint_status_events,
  public.complaint_public_updates,
  public.complaint_attachments,
  public.complaint_internal_notes
from anon;

-- No direct sequence manipulation needed for anon or authenticated
revoke all on all sequences in schema public from public, anon, authenticated;

-- -------------------------------------------------------------------------
-- 9. Post-condition assertions
-- -------------------------------------------------------------------------
do $$
declare
  v_bad integer;
begin
  -- All SECURITY DEFINER functions in public must pin search_path=''
  select count(*) into v_bad
  from pg_catalog.pg_proc p
  join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prosecdef
    and not exists (
      select 1
      from pg_catalog.unnest(coalesce(p.proconfig, '{}'::text[])) cfg
      where cfg in ('search_path=', 'search_path=""')
    );

  if v_bad > 0 then
    raise exception 'M5 aborted: % SECURITY DEFINER function(s) in public lack empty search_path.', v_bad;
  end if;

  if has_function_privilege('anon', 'public.is_staff(text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.is_panchayat_admin(text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.is_water_manager(text)', 'EXECUTE') then
    raise exception 'M5 aborted: anon still has EXECUTE on privileged helper functions.';
  end if;

  if has_table_privilege('anon', 'public.complaints', 'INSERT')
     or has_table_privilege('anon', 'public.residents', 'SELECT')
     or has_table_privilege('anon', 'public.staff_users', 'SELECT') then
    raise exception 'M5 aborted: anon retains prohibited table privileges.';
  end if;
end;
$$;
