# Staging Bootstrap Runbook — GramReport

**Status:** prepared, **NOT executed**.
No database has been contacted. No SQL has been run. No migration has
been applied.

**Staging project:** `qzthsumimxdcgssywdoj` (GramReport Staging)
**Production project:** `ejpebuuingchdmffcpfn` — **never** a target here.

Related documents:

- `MIGRATION_AUDIT.md` — what migrations 1–7 create and their risks
- `M1_STAGING_RUNBOOK.md` — detailed M1 procedure
- `M1_STAGING_CHECKLIST.md` — M1 operator checklist
- `../../STAGING_CONFIGURATION.md` — frontend environment setup

---

## 0. Non-negotiable rules

1. **Do not run `supabase db push`.** The migrations folder contains
   `20261111000001_m1_secure_tracking_tokens.sql`. `db push` would apply
   M1 together with 1–7. M1 requires separate approval.
2. **Do not bootstrap from `supabase/schema.sql`.** It has no migration 7
   grants and no M1 objects. PostgREST will fail with permission errors.
3. Apply migrations **one file at a time, in order**, with
   `ON_ERROR_STOP=1`.
4. Never print or commit the database URL/password. Use an environment
   variable that is never echoed.
5. Stop on the first error. Do not retry a partially applied migration.
6. M1 is applied only after migrations 1–7 are verified and a separate
   explicit approval is given.

### Command classification

| Class | Examples | Effect |
|---|---|---|
| **Read-only** | `SELECT …`, `to_regclass`, `pg_policies` queries | No change; safe to re-run |
| **Changes database objects (DDL/ACL)** | migrations 1–7, M1, M2, M2b, `GRANT`, `CREATE POLICY` | Persistent change |
| **Changes metadata / history** | `supabase migration repair`, inserting into `supabase_migrations.schema_migrations` | Writes history rows only |
| **Transactional, rolls back** | M1 post-check PART B | Inserts then `ROLLBACK`; no rows persist |
| **Reads database, writes a local file** | `pg_dump` | Creates a local backup file |

---

## 1. Prerequisites (all must be true)

- [ ] Confirmed the target is `qzthsumimxdcgssywdoj`, **not** production.
- [ ] Staging database password **securely stored** (section 2). It is
      currently **not confirmed**.
- [ ] Explicit approval to open a staging database connection.
- [ ] `supabase/.temp/project-ref` equals `qzthsumimxdcgssywdoj`.
- [ ] `npm run env:check:production` passes and `env:check:staging`
      rejects production (already verified locally).
- [ ] Backup/PITR or a `pg_dump` snapshot recorded.
- [ ] No live traffic on staging (fresh project).
- [ ] M1b is explicitly out of scope.
- [ ] The operator has the migration files at a known commit hash.

**Current blockers:** the staging database password is not confirmed as
securely stored, and no connection approval has been given. Everything
below is therefore **PENDING**.

---

## 2. Database password and connection readiness (secure operator guide)

### 2.1 Where to set or reset the staging password

1. Open the Supabase Dashboard.
2. Select **GramReport Staging** (`qzthsumimxdcgssywdoj`). Check the project
   name and ref twice.
3. Go to **Project Settings → Database → Database password**.
4. Choose **Reset database password**.
5. Generate a long random password (32+ characters, letters/numbers/
   symbols). Do **not** reuse the production password.
6. Copy it directly into the password manager. Never paste it into chat,
   a ticket, a source file, or a shell command that is saved.

### 2.2 How to store it

- Password manager entry: **GramReport Staging DB**.
- Fields to record: project ref, region, database user, password,
  rotation date, who rotated it.
- Do **not** store it in `.env*`, `supabase/config.toml`, git, or CI logs.

### 2.3 How to use it locally without committing it

Preferred: the Supabase **SQL Editor** on the staging project. It needs no
local password handling and is the safest option for a one-time bootstrap.

If `psql` is required, either:

**Option A — one-off environment variable, never echoed**

```bash
read -r -s -p "Staging DATABASE_URL: " STAGING_DATABASE_URL; echo
# paste the connection string at the hidden prompt
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -Atc "select current_database();"
unset STAGING_DATABASE_URL
```

`read -s` keeps the value out of shell history. Never use `export` on the
command line, because the value would be recorded in history.

**Option B — `~/.pgpass`**

```bash
# format: hostname:port:database:username:password
chmod 600 ~/.pgpass
```

Use a **staging-only** entry. Do not overwrite or reuse a production entry.

### 2.4 Verify the connection without exposing credentials

```bash
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -Atc \
  "select current_database(), current_user, current_setting('server_version');"
```

Expected: database `postgres`, PostgreSQL 17.x. With the pooler, the
reported user contains the staging ref (`…qzthsumimxdcgssywdoj…`).

Also confirm the project outside the database:

```bash
cat supabase/.temp/project-ref     # must print qzthsumimxdcgssywdoj
```

Do not print the connection string. If the host or user references
`ejpebuuingchdmffcpfn`, **stop immediately**: you are pointed at
production.

### 2.5 How to avoid connecting to production

- Always confirm `.temp/project-ref` immediately before connecting.
- Use a staging-only `~/.pgpass` entry and a staging-only variable name.
- Never copy `.env.production.local` into staging work.
- Never run `db push` while linked to production.
- Run `npm run env:check:staging` before any staging build.
- If `select current_user` contains the production ref, stop and rotate
  nothing until you understand why.

### 2.6 Rotate the password if it was lost

1. Dashboard → GramReport Staging → Project Settings → Database →
   **Reset database password**.
2. Store the new value in the password manager.
3. Update the staging-only `~/.pgpass` entry, if used.
4. Existing password-based sessions may remain until terminated. If needed,
   an operator with database access can terminate them (state-changing,
   explicit approval required):

   ```sql
   select pg_terminate_backend(pid)
   from pg_stat_activity
   where usename = current_user and pid <> pg_backend_pid();
   ```

5. Record the rotation date and reason.

**Do not attempt the connection test until password readiness is confirmed
and the operator explicitly approves it.**

---

## 3. Ordered bootstrap plan

> Everything from Step 3 onward touches the staging database. Steps 0–2 are
> local/preparation only.

### Step 0 — Confirm the target (no database access)

```bash
cat supabase/.temp/project-ref
# expected: qzthsumimxdcgssywdoj

npm run env:check:staging
# expected: PASS — the staging URL and publishable key are configured locally.
# If it fails, stop and fix `.env.staging.local` before building.
```

- [ ] Ref matches staging.
- [ ] You have not opened `.env.production.local`.

### Step 1 — Password readiness gate

- [ ] Password is in the password manager.
- [ ] A hidden-input connection test is approved.
- [ ] `psql "$STAGING_DATABASE_URL" -Atc "select 1;"` returns `1`.

If any box is unchecked, **stop here**.

### Step 2 — Backup (reads DB, writes a local file)

```bash
pg_dump "$STAGING_DATABASE_URL" \
  --format=custom --no-owner --no-privileges \
  --file="gramreport_staging_pre_bootstrap_$(date +%Y%m%d_%H%M).dump"
```

- [ ] File exists and is non-zero: `ls -lh gramreport_staging_pre_bootstrap_*.dump`
- [ ] Record the PITR/snapshot availability (Nano may not include PITR).
- [ ] Never commit the dump.

### Step 3 — Baseline preflight (read-only)

Run in the staging SQL Editor (or `psql -f`):

```sql
-- Expect: 0 rows. If any table already exists, STOP: this is not a fresh DB.
select schemaname, tablename
from pg_tables
where schemaname = 'public'
order by tablename;

-- Expect: 0 (no M1 objects yet).
select count(*) as m1_objects
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('generate_tracking_token','next_complaint_id',
                    'ensure_secure_tracking_token','assign_complaint_id');

-- Expect: false (sequence absent).
select to_regclass('public.complaints_id_seq') is not null as m1_sequence_exists;

-- Expect: true.
select has_schema_privilege('anon','public','USAGE') as anon_has_public_usage;
```

Stop if any public table already exists, unless you have reviewed it and
decided how to handle it.

### Step 4 — Apply migrations 1–7, one file at a time (CHANGES OBJECTS)

Using `psql` (recommended because each file is wrapped in its own
transaction):

```bash
for f in \
  supabase/migrations/20261110000001_villages_and_wards.sql \
  supabase/migrations/20261110000002_residents_and_staff.sql \
  supabase/migrations/20261110000003_complaints_and_events.sql \
  supabase/migrations/20261110000004_water_schedules_and_updates.sql \
  supabase/migrations/20261110000005_storage_and_attachments.sql \
  supabase/migrations/20261110000006_village_management.sql \
  supabase/migrations/20261110000007_grant_public_access.sql
do
  echo "APPLYING $f"
  psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f "$f" || { echo "FAILED: $f"; break; }
done
```

Using the Dashboard instead: paste each file, in order, one at a time.
Do not paste multiple migrations into one buffer unless you have reviewed
the combined transaction behaviour.

**Do not run `supabase db push`.** It would also apply M1.

After each file, run the matching check below (read-only). Stop on any
mismatch.

#### After migration 1

```sql
select to_regclass('public.villages') is not null as villages,
       to_regclass('public.wards')    is not null as wards;
-- expect: t, t
select count(*) from public.villages;  -- expect 3
select count(*) from public.wards;     -- expect 4
select relrowsecurity from pg_class where oid = 'public.villages'::regclass; -- t
```

#### After migration 2

```sql
select to_regtype('public.staff_role_type') is not null as role_enum;
select to_regclass('public.residents')         is not null as residents,
       to_regclass('public.staff_users')       is not null as staff_users,
       to_regclass('public.staff_audit_logs')  is not null as staff_audit,
       to_regclass('public.ward_audit_logs')   is not null as ward_audit;
select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and proname in ('is_staff','is_panchayat_admin','is_water_manager')
order by proname; -- expect 3 rows
select count(*) from pg_policies
where schemaname = 'public'
  and tablename in ('residents','staff_users','staff_audit_logs','ward_audit_logs'); -- expect 13
```

#### After migration 3

```sql
select to_regclass('public.complaints')                is not null as complaints,
       to_regclass('public.complaint_status_events')   is not null as events,
       to_regclass('public.complaint_public_updates')  is not null as public_updates,
       to_regclass('public.complaint_internal_notes')  is not null as internal_notes;
select count(*) from pg_policies
where schemaname = 'public'
  and tablename like 'complaint%'; -- expect 11
```

#### After migration 4

```sql
select to_regclass('public.water_schedules')        is not null as schedules,
       to_regclass('public.water_schedule_audits')  is not null as audits,
       to_regclass('public.village_updates')        is not null as updates;
select count(*) from pg_policies
where schemaname = 'public'
  and tablename in ('water_schedules','water_schedule_audits','village_updates'); -- expect 8
```

#### After migration 5

```sql
select to_regclass('public.complaint_attachments') is not null as attachments;
select id, public, file_size_limit
from storage.buckets where id = 'complaint-photos';
-- expect: complaint-photos | false | 5242880
select count(*) from pg_policies
where schemaname = 'public' and tablename = 'complaint_attachments'; -- expect 3
select count(*) from pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and (policyname ilike '%complaint%' or policyname ilike '%photo%'); -- expect 4
```

#### After migration 6

```sql
select column_name from information_schema.columns
where table_schema='public' and table_name='villages' and column_name='is_active';
select to_regclass('public.village_audit_logs') is not null as village_audit;
select count(*) from pg_policies
where schemaname='public'
  and tablename in ('villages','village_audit_logs'); -- expect 5 (3 villages + 2 audit)
```

#### After migration 7 (grants)

```sql
select has_schema_privilege('anon','public','USAGE')             as anon_schema,
       has_table_privilege('anon','public.villages','SELECT')    as anon_village_select,
       has_function_privilege('anon','public.is_staff(text)','EXECUTE') as anon_is_staff;
-- expect: t, t, t (before M1 revokes its own functions)
```

### Step 5 — Full post-bootstrap verification (read-only)

```sql
-- 15 public tables
select count(*) as public_tables
from pg_tables where schemaname = 'public';          -- expect 15

-- RLS enabled on every public table
select c.relname, c.relrowsecurity
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relname;                                  -- relrowsecurity = true for all

-- 41 public policies + 4 policies on storage.objects = 45 total
select
  count(*) filter (where schemaname = 'public')                     as public_policies,   -- expect 41
  count(*) filter (where schemaname = 'storage'
                     and tablename = 'objects')                     as storage_policies   -- expect 4
from pg_policies;

-- 3 helper functions
select count(*) as helpers
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname='public'
  and p.proname in ('is_staff','is_panchayat_admin','is_water_manager'); -- expect 3

-- M1 must still be absent
select count(*) as m1_functions
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname='public'
  and p.proname in ('generate_tracking_token','next_complaint_id',
                    'ensure_secure_tracking_token','assign_complaint_id'); -- expect 0
select to_regclass('public.complaints_id_seq') is not null as m1_sequence; -- expect f

-- Expected seed data only
select
  (select count(*) from public.villages)          as villages,          -- 3
  (select count(*) from public.wards)             as wards,             -- 4
  (select count(*) from public.complaints)        as complaints,        -- 0
  (select count(*) from public.residents)         as residents,         -- 0
  (select count(*) from public.staff_users)       as staff_users,       -- 0
  (select count(*) from public.water_schedules)   as water_schedules,   -- 0
  (select count(*) from public.village_updates)   as village_updates;   -- 0

-- Private bucket
select id, public from storage.buckets where id = 'complaint-photos';   -- false
```

If any count differs, **NO-GO**. Capture the output and stop.

### Step 6 — Record migration history (metadata; requires DB access)

Migrations applied through the SQL Editor/`psql` are not automatically
recorded in `supabase_migrations.schema_migrations`. Choose one policy:

**Option A (recommended): do not use `db push` on this project.** Keep
this runbook as the source of truth. This avoids the risk of `db push`
re-applying M1 later.

**Option B: record history with the CLI**, only if the operator approves
a database connection and the linked project is confirmed staging:

```bash
npx supabase migration repair --status applied 20261110000001
npx supabase migration repair --status applied 20261110000002
# … repeat through 20261110000007
```

This writes history rows only. It does not create schema objects. Verify:

```sql
select version from supabase_migrations.schema_migrations order by version;
```

Do **not** mark `20261111000001` as applied before M1 actually runs.

### Step 7 — M1 pre-check (read-only, separate approval)

Follow `M1_STAGING_RUNBOOK.md` and run `01_m1_pre.sql`. Save the complete
output. Do not apply M1 yet.

### Step 8 — Apply M1 (CHANGES OBJECTS — explicit approval required)

Only after Step 7 passes and the operator is explicitly authorized:

```bash
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -1 \
  -f supabase/migrations/20261111000001_m1_secure_tracking_tokens.sql
```

Or paste the single file into the staging SQL Editor. Never combine it
with M1b or any other file.

### Step 9 — M1 post-check (read-only + transactional rollback)

```bash
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f supabase/verification/02_m1_post.sql
```

Record A1–A7 and B1–B6 in `M1_EXECUTION_RECORD.md`. Confirm no rows
persisted and that the complaint count is unchanged.

### Step 10 — Go / No-Go for bootstrap

**GO** only if:

- [ ] Migrations 1–7 completed without error.
- [ ] 15 public tables exist and all have RLS enabled.
- [ ] 41 public policies exist, plus 4 policies on `storage.objects` (45 total).
- [ ] 3 helper functions exist; M1 objects are still absent.
- [ ] Seed counts match exactly (3 villages, 4 wards, everything else 0).
- [ ] `complaint-photos` is private (5 MB limit).
- [ ] Migration 7 grants are present.
- [ ] No unexpected table, row, policy or grant was found.

**NO-GO** if any error, mismatch, unexpected object, or ambiguous result
occurs.

---

## 3A. Post-bootstrap hardening — M2 (separate approval)

M2 is **not** part of the 1–7 bootstrap Go/No-Go. It is a separate privacy
fix and must run after M1 and M1b. Do not include it in the bootstrap
transaction or in a `db push`.

### Step 11 — M2 pre-check (read-only, separate approval)

Prerequisites:

- [ ] Bootstrap Go/No-Go passed (Step 10).
- [ ] M1 applied and its post-check passed.
- [ ] M1b completed, or `legacy_tokens = 0` proven by `01_m1_pre.sql`.
- [ ] A backup/restore point exists.
- [ ] Explicit approval for M2 DDL/ACL changes.

```bash
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f supabase/verification/03_m2_pre.sql
```

Save the complete output. Stop if `legacy_tokens > 0`, if any required
object is missing, or if an M2 function already exists unexpectedly.

### Step 12 — Apply M2 (CHANGES OBJECTS — explicit approval required)

```bash
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -1 \
  -f supabase/migrations/20261112000001_m2_public_tracking.sql
```

Or paste the single file into the staging SQL Editor. Do not combine it with
any other migration. The file contains its own preflight and post-condition
blocks; it aborts without changing anything if an invariant fails.

### Step 13 — M2 post-check (read-only + transactional rollback)

```bash
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f supabase/verification/04_m2_post.sql
```

Record A1–A10 and B1–B5 in a new `M2_EXECUTION_RECORD.md`. Confirm:

- [ ] The leaky token policy is gone.
- [ ] `anon` has no direct `SELECT` on any complaint table.
- [ ] Both RPCs are `SECURITY DEFINER` with `search_path = ''`.
- [ ] `anon`/`authenticated` can execute the RPCs, not the limiter.
- [ ] The private rate-limit table exists with RLS.
- [ ] The smoke test prints the success NOTICE and the rollback leaves the
      complaint count unchanged.
- [ ] Expected policy count: **40 public + 4 storage = 44**.

### Step 14 — M2 Go / No-Go for live tracking

**GO** only if every item above passes and the frontend tracking adapter has
been switched to the RPCs. **NO-GO** on any mismatch; do not patch data or
policies to force a pass.

---

## 3B. Post-M2 hardening — M2b guest submission (separate approval)

M2b is the only anonymous write path. It depends on M1 and M2 and must not be
included in `db push` or the bootstrap transaction.

### Step 15 — M2b pre-check (read-only, separate approval)

Prerequisites:

- [ ] M2 Go/No-Go passed (Step 14).
- [ ] A backup/restore point exists.
- [ ] Supabase CLI is installed and linked to **staging only**.
- [ ] Explicit approval for M2b DDL/ACL changes.

```bash
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f supabase/verification/05_m2b_pre.sql
```

Stop if any prerequisite is false or any anonymous `INSERT` policy exists.

### Step 16 — Apply M2b (CHANGES OBJECTS — explicit approval required)

```bash
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -1 \
  -f supabase/migrations/20261112000002_m2b_guest_submission.sql
```

Do not combine it with any other file. The migration contains its own
preflight and post-condition assertions.

### Step 17 — M2b post-check (catalog + transactional smoke test)

```bash
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f supabase/verification/06_m2b_post.sql
```

Confirm:

- [ ] Both functions are `SECURITY DEFINER` with `search_path=`.
- [ ] `anon` and `authenticated` cannot execute either function.
- [ ] `service_role` can execute both.
- [ ] The limiter table has RLS and no anon/auth `SELECT`.
- [ ] The smoke test creates exactly one complaint + one event, replays
      idempotently, and the final `rollback` leaves the count unchanged.
- [ ] No anonymous `INSERT` policy exists.

### Step 18 — Deploy the Edge Function (explicit approval required)

Set secrets first (never commit them):

```bash
supabase secrets set PUBLIC_SUBMISSION_PEPPER='<long-random-value>' \
  --project-ref qzthsumimxdcgssywdoj
supabase secrets set ALLOWED_ORIGINS='https://<staging-app-origin>' \
  --project-ref qzthsumimxdcgssywdoj
```

Deploy with JWT verification **enabled**:

```bash
supabase functions deploy submit-guest-complaint \
  --project-ref qzthsumimxdcgssywdoj
```

Do not pass `--no-verify-jwt`. Verify the function appears in the dashboard
with the correct project ref, then submit one complaint from a signed-out
browser and confirm:

- [ ] A `#GR` id and `TRK-` token are returned.
- [ ] The complaint appears for staff.
- [ ] Tracking the token through the M2 RPC works.
- [ ] A second submit with the same idempotency key returns the same row.
- [ ] The sixth submit in 10 minutes returns HTTP 429.

### Step 19 — M2b Go / No-Go for guest intake

**GO** only if every item above passes. **NO-GO** on any mismatch. Keep
`VITE_DATA_SOURCE=demo` until both M2 and M2b are GO.

---

## 4. Failure handling

| Situation | Action |
|---|---|
| Preflight shows existing public tables | Stop. This is not a fresh DB. Do not drop anything without review |
| A migration file fails (psql `-1`) | That file rolls back automatically. Fix the cause, re-check the DB, retry only that file |
| A migration file fails in SQL Editor | Run `rollback;` if the session is aborted, verify no partial objects, then retry after review |
| A partial object remains | Stop. Record the object. Do not drop it blindly; prepare a reviewed cleanup statement |
| Post-bootstrap count mismatch | NO-GO. Capture output. Do not patch data to force a pass |
| Wrong project ref detected | Stop immediately. Do not run any further command. Report the ref only |
| Password lost | Follow section 2.6 |

Never use `drop schema public cascade`, `truncate`, or `supabase db reset`
against staging without a separate, reviewed approval.
