# M1 Staging Runbook — Secure Tracking Tokens

**Migration:** `supabase/migrations/20261111000001_m1_secure_tracking_tokens.sql`
**Pre-check:** `supabase/verification/01_m1_pre.sql`
**Post-check:** `supabase/verification/02_m1_post.sql`
**Execution checklist:** `supabase/verification/M1_STAGING_CHECKLIST.md`

> **Scope:** STAGING ONLY. Never run any part of this runbook against
> production. Production execution requires separate explicit approval.

---

## What M1 changes

| Object | Change |
|---|---|
| `extensions.pgcrypto` | `CREATE EXTENSION IF NOT EXISTS … WITH SCHEMA extensions` (no-op if present) |
| `public.complaints_id_seq` | New sequence, `start 250422`, `no cycle` |
| `public.generate_tracking_token()` | New SECURITY DEFINER function, `search_path = ''` |
| `public.next_complaint_id()` | New SECURITY DEFINER function, `search_path = ''` |
| `public.ensure_secure_tracking_token()` | New BEFORE INSERT trigger function |
| `public.assign_complaint_id()` | New BEFORE INSERT trigger function |
| `public.complaints` | 2 new BEFORE INSERT triggers |
| Privileges | `REVOKE ALL` on the sequence and the 4 functions from `PUBLIC`, `anon`, `authenticated`; `GRANT EXECUTE` on the 4 functions to `service_role` only |

M1 does **not** change RLS policies, table GRANTs, table columns, or any row.
It does **not** fix the anonymous complaint leak (that is M3).
It does **not** add the strict token CHECK constraint (that is M1b).

---

## 1. SQL classification

| Class | Where | What it does |
|---|---|---|
| **Read-only** | `01_m1_pre.sql`, `02_m1_post.sql` PART A | SELECTs only. Safe to re-run. |
| **Changes database objects (DDL/ACL)** | `20261111000001_m1_secure_tracking_tokens.sql` | Creates extension/sequence/functions/triggers, revokes privileges. No row changes. |
| **Transactional, rolls back** | `02_m1_post.sql` PART B | Inserts temporary complaints, asserts behaviour, then `ROLLBACK`. No row persists. |

> A `nextval()` call is never rolled back. PART B can advance
> `complaints_id_seq` by a few values. Sequence gaps are expected and
> harmless.

---

## 2. Preconditions

- [ ] Staging project confirmed (never production).
- [ ] Migrations 1–7 applied, same schema as production.
- [ ] `psql` available, or Supabase SQL Editor for the staging project.
- [ ] A recent backup/PITR snapshot exists (Step 3).
- [ ] No live complaint submissions expected during the run window.
- [ ] M1b is **not** applied in the same window.
- [ ] The migration file has been reviewed at the exact commit being run.

---

## 3. Required backup

M1 does not modify rows, but take a backup anyway:

```bash
pg_dump "$STAGING_DATABASE_URL" \
  --format=custom --no-owner --no-privileges \
  --file="gramreport_staging_pre_m1_$(date +%Y%m%d_%H%M).dump"
```

- [ ] Record the Supabase PITR timestamp/snapshot id in the change ticket.
- [ ] Verify the dump file exists and is non-zero.
- [ ] Never commit the dump or any connection string to git.

---

## 4. Pre-migration verification (READ-ONLY)

Run against the **same staging database** where M1 will be applied:

```bash
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f supabase/verification/01_m1_pre.sql
```

The script runs inside `BEGIN TRANSACTION READ ONLY` and executes SELECTs only.

### Expected pre-check output

| Pre-check section | Expected |
|---|---|
| 1. Environment | `current_role = postgres`; `migration_role_bypasses_rls = t` |
| 2. Complaint data | `total_complaints` = known staging count (0 for a clean project) |
| 2. Tokens | `secure_tokens` + `legacy_tokens` + `null_tokens` = `total_complaints` |
| 3. Columns | `id` = `varchar(32)` NOT NULL, no default; `tracking_token` = `varchar(64)` NOT NULL, no default |
| 4. Constraints | PK on `id`; unique on `tracking_token`; unique on `client_submission_id` |
| 5. RLS | all four complaint tables `rls_enabled = t`, `force_rls = f` |
| 6. pgcrypto | `pgcrypto` in `extensions`; `gen_random_bytes` schema `extensions`, `pronargs = 1` |
| 7. M1 objects | all functions `NULL`, sequence `NULL`, no `trg_m1_*` triggers |
| 8. Functions | existing helpers listed (M5 context, not changed here) |
| 9. ACLs | broad anon/authenticated table ACLs present (M3/M5 context) |
| 10. Villages | at least 1 row (required by the PART B smoke test) |

### Stop if any of these are true

- A unique constraint on `id`, `tracking_token` or `client_submission_id` is missing.
- `gen_random_bytes` is not in the `extensions` schema.
- M1 objects already exist with an unexpected definition.
- `migration_role_bypasses_rls = f`.
- `public.villages` is empty.

`legacy_tokens > 0` does **not** block M1. It only blocks M1b.

---

## 5. Apply M1 (CHANGES DATABASE OBJECTS — staging only)

### Option A — psql, single transaction (recommended)

`-1` wraps the entire file in one transaction. Either every object is created,
or nothing is.

```bash
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -1 \
  -f supabase/migrations/20261111000001_m1_secure_tracking_tokens.sql
```

### Option B — Supabase Dashboard (staging project only)

1. Open the **staging** project → SQL Editor.
2. Paste the entire migration file, unmodified.
3. Run it once as a single script.
4. Do not edit, reorder, split, or partially run it.

> If the SQL Editor manages its own transaction, a failed run may leave the
> session aborted. Run `rollback;` before retrying.

### Expected result

- `create extension` is a no-op if pgcrypto already exists.
- 4 functions created, all `SECURITY DEFINER`, all with empty `search_path`.
- 1 sequence created: `public.complaints_id_seq`.
- 2 triggers created:
  - `trg_m1_assign_complaint_id`
  - `trg_m1_secure_tracking_token`
- Privileges revoked from `PUBLIC`, `anon`, `authenticated` on the sequence
  and the 4 functions.
- `service_role` keeps EXECUTE on the 4 functions.
- No rows inserted, updated, or deleted.

Record the execution timestamp and the exact file commit hash.

---

## 6. Post-migration verification

Run against the **same database where M1 was applied**. A different project
will produce false results.

```bash
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f supabase/verification/02_m1_post.sql
```

**PART A** is read-only. **PART B** inserts temporary rows inside
`BEGIN … ROLLBACK`; nothing persists.

### Expected PART A output

| Check | Expected |
|---|---|
| A1. Functions | 4 rows, `security_definer = t`, `function_settings = {search_path=}` |
| A2. Execute matrix | `anon_exec = f`, `authenticated_exec = f`, `service_role_exec = t` |
| A3. Sequence state | `last_value = 250422` on a clean project (or highest existing suffix + 1) |
| A4. Triggers | `trg_m1_assign_complaint_id`, `trg_m1_secure_tracking_token` |
| A5. Token CHECK | **no rows** (M1b adds it later) |
| A6. Sequence privileges | `anon_usage = f`, `authenticated_usage = f`, `owner_usage = t` |
| A7. Function owner | `owner_can_execute = t` for all four; `security_definer = t` |

`service_role_usage` in A6 is informational. M1 does not revoke it.

### Expected PART B output (NOTICE messages)

| Step | Expected notice | Proves |
|---|---|---|
| B1 | `B1 PASSED: id=#GR…, token=TRK-<32 hex>` | Client id + token overwritten; server formats correct |
| B2 | `B2 PASSED: unrelated UPDATE on status succeeded.` | No CHECK constraint blocking updates |
| B3 | `B3 PASSED: duplicate client_submission_id raised SQLSTATE 23505.` | Idempotency safety net intact |
| B4 | `B4 PASSED: second insert received a distinct id (…)` | Sequence allocates unique ids |
| B5 | `B5 PASSED: tracking_token unique constraint present.` | Token uniqueness safety net intact |
| B6 | `B6 PASSED: anon/authenticated have no sequence USAGE; owner retains USAGE.` | Least privilege + definer functionality |

If any step raises an exception, the transaction aborts and is rolled back.

### Confirm no data persisted

```sql
select count(*) from public.complaints;
```

Must equal the pre-migration count. Sequence `last_value` may be a few values
higher because `nextval()` is not transactional — this is expected.

---

## 7. Failure handling and rollback

### Migration failed (Option A)

`-1` rolls back automatically. Verify:

```sql
select to_regprocedure('public.generate_tracking_token()') as fn,
       to_regclass('public.complaints_id_seq')             as seq;
```

Both must be `NULL`. Fix the cause, re-run the pre-check, then retry.
Do not retry blindly after a partial manual run.

### Post-check failed

PART B rolls back regardless of assertion outcome. Capture the failing
`NOTICE`/exception text and stop. Do not modify staging data to force a pass.

### Manual rollback (only if M1 must be removed)

This changes database objects and privileges. It does not touch rows.

```sql
drop trigger if exists trg_m1_assign_complaint_id    on public.complaints;
drop trigger if exists trg_m1_secure_tracking_token  on public.complaints;
drop function if exists public.assign_complaint_id();
drop function if exists public.ensure_secure_tracking_token();
drop function if exists public.next_complaint_id();
drop function if exists public.generate_tracking_token();
drop sequence if exists public.complaints_id_seq;
```

- Existing token values are never rotated by rollback.
- Leave `pgcrypto` installed. Dropping it can break unrelated objects.
- Never restore an old insecure RLS policy as part of an M1 rollback.

---

## 8. Sequence privilege hardening (included in M1)

Migration 7 sets:

```sql
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated;
```

M1 now explicitly overrides that for the new sequence:

```sql
revoke all on sequence public.complaints_id_seq
from public, anon, authenticated;
```

- The sequence is used only inside SECURITY DEFINER functions owned by the
  migration role.
- Owner USAGE is retained, so `nextval()` keeps working through the triggers.
- Verify with A6/B6: `anon_usage = f`, `authenticated_usage = f`,
  `owner_usage = t`.
- **Status: applied in the approved M1 migration. No follow-up migration is
  required for this hardening.**

---

## 9. Conditions required before M1b

M1b (strict CHECK constraint) may start only when **all** are true:

- [ ] M1 applied successfully in staging.
- [ ] All PART A checks (A1–A7) match the expected table.
- [ ] All PART B checks (B1–B6) passed.
- [ ] `select count(*) from public.complaints` equals the pre-run count.
- [ ] `legacy_tokens = 0`:
      `select count(*) from public.complaints
        where tracking_token !~ '^TRK-[0-9a-f]{32}$';`
- [ ] An unrelated `UPDATE` on an existing complaint still succeeds.
- [ ] Outputs have been reviewed and explicitly approved.

Do not authorize M1b automatically.

---

## 10. Record keeping

Attach to the change ticket:

- Pre-check output (all sections).
- Migration command and execution timestamp.
- Commit hash of the migration file.
- Post-check output (A1–A7, B1–B6).
- Confirmation that no rows persisted.
- Rollback use or "not required".
- Any deviation from expected output.

Never attach connection strings, passwords, JWTs, service-role keys, or
environment files.
