-- =========================================================================
-- GramReport — M1 POST-MIGRATION VERIFICATION
-- Run AFTER: supabase/migrations/20261111000001_m1_secure_tracking_tokens.sql
-- =========================================================================
--
-- HOW TO RUN
--   Supabase Dashboard -> SQL Editor, or:
--     psql "$DATABASE_URL" -f supabase/verification/02_m1_post.sql
--
-- STRUCTURE
--   PART A — read-only catalog inspection.
--   PART B — transactional smoke test. It INSERTs a temporary complaint and
--            an intentionally duplicate submission, then ROLLBACKs the whole
--            transaction. No row is persisted.
--
-- EXPECTED RESULT
--   - 4 functions exist, SECURITY DEFINER, search_path = '' (empty)
--   - anon/authenticated cannot execute them; service_role can
--   - sequence public.complaints_id_seq exists
--   - anon/authenticated have NO USAGE on the sequence; owner retains USAGE
--   - 2 BEFORE INSERT triggers exist on public.complaints
--   - generated id matches ^#GR[0-9]{6,}$ and is NOT the client value
--   - generated token matches ^TRK-[0-9a-f]{32}$ and is NOT the client value
--   - unrelated UPDATE on status still succeeds
--   - duplicate client_submission_id raises SQLSTATE 23505
-- =========================================================================

-- =========================================================================
-- PART A — READ-ONLY CATALOG CHECKS
-- =========================================================================
begin transaction read only;

-- A1. Functions: definition, security, search_path, ownership --------------
select
  p.oid::regprocedure              as signature,
  p.prosecdef                      as security_definer,
  p.proconfig                      as function_settings,
  r.rolname                        as owner,
  r.rolbypassrls                   as owner_bypasses_rls
from pg_proc p
join pg_roles r on r.oid = p.proowner
where p.pronamespace = 'public'::regnamespace
  and p.proname in (
    'generate_tracking_token',
    'next_complaint_id',
    'ensure_secure_tracking_token',
    'assign_complaint_id'
  )
order by 1;

-- A2. Execute privilege matrix (expect: anon=f, authenticated=f, svc=t) ----
select
  f.signature,
  has_function_privilege('anon',          f.signature::oid, 'EXECUTE') as anon_exec,
  has_function_privilege('authenticated', f.signature::oid, 'EXECUTE') as authenticated_exec,
  has_function_privilege('service_role',  f.signature::oid, 'EXECUTE') as service_role_exec
from (values
  ('public.generate_tracking_token()'::regprocedure),
  ('public.next_complaint_id()'::regprocedure),
  ('public.ensure_secure_tracking_token()'::regprocedure),
  ('public.assign_complaint_id()'::regprocedure)
) as f(signature);

-- A3. Sequence state ------------------------------------------------------
select last_value, log_cnt, is_called
from public.complaints_id_seq;

-- A4. Triggers ------------------------------------------------------------
select
  t.tgname,
  t.tgenabled,
  pg_get_triggerdef(t.oid) as definition
from pg_trigger t
where t.tgrelid = 'public.complaints'::regclass
  and not t.tgisinternal
order by t.tgname;

-- A5. Token column still has no CHECK constraint (M1b is separate) --------
select conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.complaints'::regclass
  and contype = 'c'
  and pg_get_constraintdef(oid) ilike '%tracking_token%';

-- A6. Sequence privileges: least privilege + owner functionality -----------
-- Expected: anon_usage = f, authenticated_usage = f, owner_usage = t.
select
  pg_catalog.pg_get_userbyid(c.relowner)                     as sequence_owner,
  has_sequence_privilege('anon',          c.oid, 'USAGE')    as anon_usage,
  has_sequence_privilege('authenticated', c.oid, 'USAGE')    as authenticated_usage,
  has_sequence_privilege('service_role',  c.oid, 'USAGE')    as service_role_usage,
  has_sequence_privilege(
    pg_catalog.pg_get_userbyid(c.relowner), c.oid, 'USAGE'
  )                                                          as owner_usage
from pg_class c
where c.oid = 'public.complaints_id_seq'::regclass;

-- A7. SECURITY DEFINER functions can still run as their owner -------------
-- The owner must keep EXECUTE on each function. The owner's USAGE on the
-- sequence is verified in A6. Runtime proof comes from PART B B1/B4.
select
  p.oid::regprocedure                                     as signature,
  pg_catalog.pg_get_userbyid(p.proowner)                  as function_owner,
  has_function_privilege(
    pg_catalog.pg_get_userbyid(p.proowner), p.oid, 'EXECUTE'
  )                                                       as owner_can_execute,
  p.prosecdef                                             as security_definer
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in (
    'generate_tracking_token',
    'next_complaint_id',
    'ensure_secure_tracking_token',
    'assign_complaint_id'
  )
order by 1;

commit;

-- =========================================================================
-- PART B — TRANSACTIONAL SMOKE TEST (always rolled back)
-- =========================================================================
begin;

do $$
declare
  v_village_id  text;
  v_id          text;
  v_token       text;
  v_submit_key  text := 'm1-smoke-' || pg_catalog.md5(pg_catalog.random()::text);
begin
  select id into v_village_id
  from public.villages
  order by id
  limit 1;

  if v_village_id is null then
    raise exception 'M1 post-check aborted: no village row available for smoke test.';
  end if;

  -- B1. Client sends BOTH a fake id and a weak token. Both must be replaced.
  insert into public.complaints (
    id,
    client_submission_id,
    tracking_token,
    village_id,
    category,
    priority,
    title,
    description,
    ward
  ) values (
    '#GR000001',
    v_submit_key,
    'TRK-0000-0000',
    v_village_id,
    'other',
    'normal',
    'M1 post-check temporary row',
    'Temporary row created inside a transaction that is rolled back.',
    'माहिती चाचणी'
  )
  returning id, tracking_token into v_id, v_token;

  if v_id = '#GR000001' then
    raise exception 'B1 FAILED: client-supplied id was not overridden (%).', v_id;
  end if;

  if v_id !~ '^#GR[0-9]{6,}$' then
    raise exception 'B1 FAILED: server id format invalid (%).', v_id;
  end if;

  if v_token = 'TRK-0000-0000' then
    raise exception 'B1 FAILED: client-supplied token was not overridden.';
  end if;

  if v_token !~ '^TRK-[0-9a-f]{32}$' then
    raise exception 'B1 FAILED: token format invalid (%).', v_token;
  end if;

  raise notice 'B1 PASSED: id=%, token=%', v_id, v_token;

  -- B2. Unrelated UPDATE must succeed (no CHECK constraint yet).
  update public.complaints
     set status = 'under_review'
   where id = v_id;

  if not found then
    raise exception 'B2 FAILED: unrelated UPDATE did not affect the row.';
  end if;

  raise notice 'B2 PASSED: unrelated UPDATE on status succeeded.';

  -- B3. Idempotency safety net: duplicate client_submission_id -> 23505.
  begin
    insert into public.complaints (
      id,
      client_submission_id,
      tracking_token,
      village_id,
      category,
      priority,
      title,
      description,
      ward
    ) values (
      null,
      v_submit_key,
      null,
      v_village_id,
      'other',
      'normal',
      'M1 duplicate submission probe',
      'Must fail on the client_submission_id unique constraint.',
      'माहिती चाचणी'
    );

    raise exception 'B3 FAILED: duplicate client_submission_id was accepted.';
  exception
    when unique_violation then
      raise notice 'B3 PASSED: duplicate client_submission_id raised SQLSTATE 23505.';
    when others then
      raise;
  end;

  -- B4. Two consecutive inserts must receive different ids.
  declare
    v_id_2 text;
  begin
    insert into public.complaints (
      id, client_submission_id, tracking_token, village_id, category,
      priority, title, description, ward
    ) values (
      null,
      v_submit_key || '-2',
      null,
      v_village_id,
      'other',
      'normal',
      'M1 second temporary row',
      'Second row for id uniqueness check.',
      'माहिती चाचणी'
    )
    returning id into v_id_2;

    if v_id_2 = v_id then
      raise exception 'B4 FAILED: sequence produced a duplicate id (%).', v_id_2;
    end if;

    raise notice 'B4 PASSED: second insert received a distinct id (%).', v_id_2;
  end;

  -- B5. Duplicate token probe: the unique constraint must still exist.
  --     (Detection only; randomized 128-bit tokens make a real collision
  --      practically impossible.)
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.complaints'::regclass
      and contype = 'u'
      and pg_get_constraintdef(oid) ilike '%(tracking_token)%'
  ) then
    raise exception 'B5 FAILED: tracking_token unique constraint is missing.';
  end if;

  raise notice 'B5 PASSED: tracking_token unique constraint present.';

  -- B6. Sequence privileges: anon/authenticated must have no USAGE, while
  --     the owner must retain it so SECURITY DEFINER functions keep working.
  if has_sequence_privilege('anon', 'public.complaints_id_seq', 'USAGE') then
    raise exception 'B6 FAILED: anon has USAGE on public.complaints_id_seq.';
  end if;

  if has_sequence_privilege('authenticated', 'public.complaints_id_seq', 'USAGE') then
    raise exception 'B6 FAILED: authenticated has USAGE on public.complaints_id_seq.';
  end if;

  if not has_sequence_privilege(
    pg_catalog.pg_get_userbyid(
      (select c.relowner from pg_class c
        where c.oid = 'public.complaints_id_seq'::regclass)
    ),
    'public.complaints_id_seq',
    'USAGE'
  ) then
    raise exception 'B6 FAILED: sequence owner lost USAGE on public.complaints_id_seq.';
  end if;

  raise notice 'B6 PASSED: anon/authenticated have no sequence USAGE; owner retains USAGE.';

end $$;

rollback;

-- =========================================================================
-- GO / NO-GO FOR M1b
--   Proceed to M1b only when ALL of the following are true:
--     - PART A: 4 functions present, search_path empty, correct grants
--     - PART A: anon_usage = f and authenticated_usage = f (A6)
--     - PART A: owner_usage = t and owner_can_execute = t (A6/A7)
--     - PART A: 2 BEFORE INSERT triggers present
--     - PART B: B1-B6 all passed (B1/B2/B3/B4/B6 appear as NOTICE output)
--     - public.complaints still has 0 rows after rollback
--   If any check failed, do NOT apply M1b. Fix M1 first.
-- =========================================================================
