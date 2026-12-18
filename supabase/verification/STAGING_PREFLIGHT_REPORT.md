# Staging Preflight Report — GramReport

**Date/time (UTC):** 2026-11-14 13:22:04
**Target project:** GramReport Staging — `qzthsumimxdcgssywdoj`
**Region:** `ap-northeast-2` (Seoul)
**Mode:** READ-ONLY preflight
**Result:** ✅ **Staging is genuinely fresh. No conflicting objects or data.**
**Database changes made:** **NONE**

---

## 1. Scope and method

Inspected before connecting:

- `supabase/verification/STAGING_BOOTSTRAP_RUNBOOK.md`
- `supabase/verification/MIGRATION_AUDIT.md`
- `supabase/verification/M1_STAGING_RUNBOOK.md`
- `supabase/verification/M1_STAGING_CHECKLIST.md`
- `supabase/verification/M1_EXECUTION_RECORD.md`
- `supabase/migrations/20261110000001` … `0007`
- `supabase/migrations/20261111000001_m1_secure_tracking_tokens.sql`

Connection used:

```bash
npx supabase db query --remote=qzthsumimxdcgssywdoj --read-only --output json "<SELECT ...>"
```

- The CLI resolved the target as **GramReport Staging
  (`qzthsumimxdcgssywdoj`)**.
- The session role was **`supabase_read_only_user`**.
- `--read-only` wraps every statement in a read-only transaction.
- Only `SELECT` statements were issued.
- No password, connection string, token or key was printed.
- Production was never targeted or contacted.

> The CLI banner also prints `environment: production`. That is its label
> for the project's main (non-preview) branch, **not** the production
> project `ejpebuuingchdmffcpfn`. The target ref was staging in every call.

---

## 2. Project identity verification

| Check | Actual |
|---|---|
| `supabase/.temp/project-ref` | `qzthsumimxdcgssywdoj` ✅ |
| `supabase projects list` — staging | `qzthsumimxdcgssywdoj`, `GramReport Staging`, `ACTIVE_HEALTHY`, `linked: true` ✅ |
| `supabase projects list` — production | `ejpebuuingchdmffcpfn`, `linked: false` ✅ |
| CLI query target banner | `project GramReport Staging (qzthsumimxdcgssywdoj)` ✅ |
| Production connection attempted | **No** ✅ |

Identity is unambiguous: all operations targeted staging only.

---

## 3. Database connectivity

| Check | Actual |
|---|---|
| Read-only query executed | Yes ✅ |
| Database | `postgres` |
| Session role | `supabase_read_only_user` |
| PostgreSQL version | `17.11` |
| Write access used | None |

Connectivity exists for read-only inspection. Write access for migrations
was **not** tested (correctly out of scope) and remains an operator
prerequisite.

---

## 4. Freshness verdict

**Staging is genuinely fresh.**

| Metric | Actual | Expected on fresh project |
|---|---|---|
| Public tables | **0** | 0 |
| Public views | **0** | 0 |
| Public sequences | **0** | 0 |
| Public functions | **0** | 0 |
| Public policies | **0** | 0 |
| `auth.users` rows | **0** | 0 |
| `auth.identities` rows | **0** | 0 |
| `storage.buckets` rows | **0** | 0 |
| `storage.objects` rows | **0** | 0 |
| Migration history rows | Table absent | Table created by first CLI migration push |

No existing application schema exists yet. Migrations 1–7 have **not** been
applied.

---

## 5. Schemas and extensions

### Schemas present

```
auth, extensions, graphql, graphql_public, public, realtime, storage, vault
```

All are standard Supabase schemas. No custom schemas were found.

### Extensions

| Extension | Schema | Version | Note |
|---|---|---|---|
| `pg_stat_statements` | `extensions` | 1.11 | Supabase default |
| `pgcrypto` | `extensions` | 1.3 | ✅ M1 prerequisite already satisfied |
| `plpgsql` | `pg_catalog` | 1.0 | Default |
| `supabase_vault` | `vault` | 0.3.1 | Supabase default |
| `uuid-ossp` | `extensions` | 1.1 | ✅ Migration 1 `CREATE EXTENSION` will be a no-op |

`extensions.gen_random_bytes(integer)` exists ✅
`pg_catalog.gen_random_uuid()` exists ✅
`auth.uid()` exists ✅
`auth.role()` exists ✅
`storage.foldername(text)` exists ✅

---

## 6. Roles and privileges

| Role | Superuser | Bypass RLS | Can login | Create DB | Create role |
|---|---|---|---|---|---|
| `anon` | false | false | false | false | false |
| `authenticated` | false | false | false | false | false |
| `postgres` | false | **true** | true | true | true |
| `service_role` | false | **true** | false | false | false |
| `supabase_admin` | true | true | true | true | true |
| `supabase_read_only_user` | false | true | true | false | false |

**M1 preflight relevance:** migrations run as `postgres` (SQL Editor/CLI).
`postgres` has `BYPASSRLS = true` and `CREATE` on `public`, so the M1
preflight ownership/BYPASSRLS assertion will pass.

### Public schema ACL (actual)

```
pg_database_owner=UC, =U, postgres=U, anon=U, authenticated=U, service_role=U
```

- `anon` and `authenticated` already have `USAGE` on `public`.
- They do **not** have `CREATE` on `public`.
- Migration 7's `GRANT USAGE ON SCHEMA public` will be a harmless no-op.

### Default privileges (actual, `public` schema)

Supabase default ACLs already grant broad privileges for future objects:

| Object type | anon / authenticated grants |
|---|---|
| Tables | `arwdDxtm` (SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER) |
| Sequences | `rwU` (SELECT, UPDATE, USAGE) |
| Functions | `X` (EXECUTE) |

This is **Supabase default behaviour**, not something created by this repo.
Implications:

- Migration 7's `ALTER DEFAULT PRIVILEGES` largely duplicates the platform
  default.
- RLS is the actual row-level barrier. Every application table must have RLS
  enabled (migrations 1–6 do this for all 15 tables).
- M1's explicit `REVOKE` on its own sequence and functions is **essential**
  because the default ACLs would otherwise expose them to
  `anon`/`authenticated`.

No policy or privilege was changed.

---

## 7. RLS and policies

| Schema / table | RLS enabled | Policies |
|---|---|---|
| `storage.buckets` | true | 0 |
| `storage.objects` | true | 0 |
| `auth.*` | n/a | 0 |
| `public.*` | no tables yet | 0 |

No application tables exist, so there are no application policies yet.

---

## 8. Functions, sequences and triggers

| Object | Actual |
|---|---|
| Public functions | **0** |
| Public sequences | **0** |
| `public.complaints` | **absent** |
| `public.complaints_id_seq` | **absent** |
| M1 functions (`generate_tracking_token`, `next_complaint_id`, `ensure_secure_tracking_token`, `assign_complaint_id`) | **0 present** |
| `trg_m1_*` triggers | **0 present** |

This is expected: M1 must run after migrations 1–7.

---

## 9. Migration history

| Check | Actual |
|---|---|
| `supabase_migrations.schema_migrations` | **does not exist** |
| `supabase migration list --linked` | All 8 local migrations show `remote: ""` |
| Remote applied migrations | **0** |

Consistent with a fresh project that has never received a migration through
the CLI.

> Because the history table does not exist, `supabase db push` would try to
> apply **all eight** migrations, including M1. It remains prohibited.

---

## 10. Unexpected objects or data

| Check | Finding |
|---|---|
| Unexpected public tables/views/sequences/functions | **None** |
| Unexpected public policies | **None** |
| Unexpected custom schemas | **None** |
| Unexpected rows in `auth.users` / `storage.buckets` / `storage.objects` | **None (all 0)** |
| Unexpected extensions | **None** (standard Supabase set) |
| Unexpected migration history rows | **None** (table absent) |

The broad default ACLs noted in section 6 are platform defaults. They are
expected, but they are a standing security constraint: **never create a
public table without enabling RLS**.

---

## 11. Comparison with migration 1–7 expectations

After migrations 1–7, staging should contain:

| Expectation after 1–7 | Actual now | Verdict |
|---|---|---|
| 15 public tables | 0 | Not applied |
| 41 public policies, plus 4 on `storage.objects` (45 total) | 0 | Not applied |
| 3 helper functions (`is_staff`, `is_panchayat_admin`, `is_water_manager`) | 0 | Not applied |
| 3 villages + 4 wards (seed) | 0 rows | Not applied |
| `complaint_attachments` + private `complaint-photos` bucket | absent | Not applied |
| Migration 7 grants/default privileges | not added by repo | Not applied |
| M1 objects | absent | Not applied |

Dependencies required by 1–7 are present:

- `auth.users`, `auth.uid()`, `auth.role()` ✅
- `storage.buckets`, `storage.objects`, `storage.foldername()` ✅
- `uuid-ossp`, `pgcrypto` ✅
- `public` schema with `CREATE` for `postgres` ✅

**Migrations 1–7 are ready for controlled, file-by-file execution.**
They must remain one-shot and must not be applied with `db push`.

---

## 12. M1 readiness

| M1 precondition | Status |
|---|---|
| `extensions.gen_random_bytes(integer)` | ✅ present |
| `pgcrypto` in `extensions` | ✅ present |
| Migration role can bypass RLS (`postgres`) | ✅ `rolbypassrls = true` |
| `public.complaints` exists | ❌ **absent** |
| `public.complaints` unique constraints | ❌ cannot exist yet |
| Existing complaint rows | 0 (table absent) |
| M1 objects absent | ✅ |
| Staging password/connection readiness | ✅ read-only connectivity verified; **write approval still pending** |

**M1 is NOT ready to run yet.** `01_m1_pre.sql` would stop at
`public.complaints does not exist`. M1 becomes eligible only after
migrations 1–7 are applied and verified, and after separate explicit
approval.

---

## 13. Verdict

| Question | Answer |
|---|---|
| Staging identity verified? | **Yes** — `qzthsumimxdcgssywdoj`, `ACTIVE_HEALTHY`, linked |
| Database connection verified? | **Yes** — read-only as `supabase_read_only_user` |
| Is staging fresh? | **Yes** — 0 public objects, 0 users, 0 buckets, 0 migrations |
| Any unexpected objects or data? | **No** |
| Are migrations 1–7 ready for controlled execution? | **Yes**, subject to operator write approval and file-by-file execution |
| Is M1 ready for runtime verification? | **No** — migrations 1–7 must run first; then separate approval |

---

## 14. Safety confirmation

- ✅ All SQL was `SELECT`-only and executed with `--read-only`.
- ✅ No `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `TRUNCATE`, `CREATE`,
  `GRANT` or `REVOKE` was executed.
- ✅ No migration was applied.
- ✅ No `supabase db push`, `db reset`, seed or migration command was run.
- ✅ No RLS policy or privilege was changed.
- ✅ No staging data was modified.
- ✅ No production database was contacted or modified.
- ✅ No environment credentials were changed.
- ✅ No migration SQL file was modified.
- ✅ No secret, password, token or connection string was printed.

**Read-only preflight complete. Stopped before any database change.**
