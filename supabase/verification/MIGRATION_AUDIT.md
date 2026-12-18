# Migrations 1–7 Audit (Static)

**Status:** static inspection only.
**Nothing in this document has been applied.** No database was contacted.
**Scope:** `supabase/migrations/20261110000001` … `0007`, cross-checked
against `supabase/schema.sql`, `supabase/config.toml`, the M1 files and the
verification scripts.

---

## 1. Summary

| # | Migration | Fresh-DB safe (in order) | Idempotent | Destructive | Runtime verified |
|---|---|---|---|---|---|
| 1 | `20261110000001_villages_and_wards.sql` | Yes | **No** (policies) | No | **No** |
| 2 | `20261110000002_residents_and_staff.sql` | Yes | **No** (policies) | No | **No** |
| 3 | `20261110000003_complaints_and_events.sql` | Yes | **No** (policies) | No | **No** |
| 4 | `20261110000004_water_schedules_and_updates.sql` | Yes | **No** (policies) | No | **No** |
| 5 | `20261110000005_storage_and_attachments.sql` | Yes (Supabase only) | **No** (policies) | No | **No** |
| 6 | `20261110000006_village_management.sql` | Yes | **No** (policies) | No | **No** |
| 7 | `20261110000007_grant_public_access.sql` | Yes | **Yes** (`GRANT` is idempotent) | No | **No** |

All seven must run **in order** on a fresh Supabase project. They are
one-shot: a second run fails on the first duplicate `CREATE POLICY`.
That is acceptable for a fresh staging database, but it means **never
retry a partially applied migration blindly**.

Expected seed data after migrations 1–6: 3 villages, 4 wards, 0 complaints,
0 residents, 0 staff, 0 schedules, 0 updates.

---

## 2. Migration 1 — `20261110000001_villages_and_wards.sql`

| Item | Detail |
|---|---|
| Purpose | Create village/ward master data, seed demo villages and wards, enable read-only public access |
| Objects created | `public.villages`, `public.wards`; index `idx_wards_village_active`; extension `uuid-ossp` if missing |
| RLS | Enabled on both tables; 2 policies: villages readable by everyone, active wards readable by everyone (authenticated can see inactive) |
| Grants / revokes | None |
| Dependencies | `auth.role()` (Supabase); no previous public objects |
| Seed data | 3 villages (`shirur-rural`, `ralegan-siddhi`, `hiware-bazar`), 4 wards for `shirur-rural`, `ON CONFLICT (id) DO NOTHING` |
| Destructive / irreversible | None. Seeds are additive and idempotent |
| Missing prerequisites | Requires Supabase `auth` schema; `gen_random_uuid()` is not used here |
| Idempotency | Tables/indexes/seeds are idempotent; **`CREATE POLICY` is not** |
| Schema.sql difference | Matches, except policy ordering |

**Safe for fresh staging:** yes.

---

## 3. Migration 2 — `20261110000002_residents_and_staff.sql`

| Item | Detail |
|---|---|
| Purpose | Resident profiles, staff accounts, role enum, audit logs, RLS helper functions |
| Objects created | Enum `staff_role_type`; tables `residents`, `staff_users`, `staff_audit_logs`, `ward_audit_logs`; indexes `idx_residents_*` (3), `idx_staff_*` (2) |
| Functions | `is_staff(text)`, `is_panchayat_admin(text)`, `is_water_manager(text)` — all `SECURITY DEFINER`, **no fixed `search_path`** |
| RLS | Enabled on 4 tables; 13 policies (own profile, staff directory, admin-only writes, audit read/insert) |
| Grants / revokes | None |
| Dependencies | `public.villages` (migration 1), `auth.users`, `auth.uid()` |
| Destructive / irreversible | None |
| Missing prerequisites | Supabase `auth` schema; `gen_random_uuid()` requires PostgreSQL ≥ 13 or pgcrypto (staging is PG 17) |
| Notes | `ward_audit_logs.ward_id` has **no FK** to `wards` (historical/log table). Enum creation guarded by duplicate-object handler |
| Idempotency | Enum/table/index creation is guarded; **policies are not** |
| Schema.sql difference | Matches, except policy ordering |

**Safe for fresh staging:** yes.

**Security note:** helper functions are `SECURITY DEFINER` without
`set search_path`. M5 hardens them. Do not expose them to untrusted callers
before M5.

---

## 4. Migration 3 — `20261110000003_complaints_and_events.sql`

| Item | Detail |
|---|---|
| Purpose | Complaints, status timeline, public progress updates, staff-only internal notes |
| Objects created | `complaints`, `complaint_status_events`, `complaint_public_updates`, `complaint_internal_notes`; 7 indexes |
| RLS | Enabled on 4 tables; 11 policies |
| Grants / revokes | None |
| Dependencies | `public.villages` (1), `public.is_staff()` (2), `auth.users`, `auth.uid()` |
| Destructive / irreversible | None |
| Missing prerequisites | Migration 1 and 2 must be committed first |
| Known security defects (existing, scheduled for M3/M4) | 1) `"Anyone can view complaint status by exact tracking token"` uses `USING (tracking_token IS NOT NULL)` → returns **all** complaints. 2) `"Public updates are readable by everyone"` uses `USING (TRUE)` → all complaints' updates. 3) `"Staff and system can insert status events"` allows any authenticated user. 4) Staff `UPDATE` has no immutable-column guard. 5) `complaint_internal_notes FOR ALL` relies on `is_staff()` |
| Idempotency | **Policies are not idempotent** |
| Schema.sql difference | Matches (including the leaky policy) |

**Safe for fresh staging:** yes, but the leak remains until M3. Do not put
real resident data in staging before M3/M4.

---

## 5. Migration 4 — `20261110000004_water_schedules_and_updates.sql`

| Item | Detail |
|---|---|
| Purpose | Water schedules, schedule change audits, village announcements/updates |
| Objects created | `water_schedules`, `water_schedule_audits`, `village_updates`; 2 indexes |
| RLS | Enabled on 3 tables; 8 policies |
| Grants / revokes | None |
| Dependencies | `villages` (1), `is_staff()` / `is_water_manager()` (2) |
| Destructive / irreversible | None |
| Notes | Audit insert policy is named "Water Managers" but checks `is_staff()` (broader). Published rows are readable across all villages by design |
| Idempotency | **Policies are not idempotent** |
| Schema.sql difference | Matches |

**Safe for fresh staging:** yes.

---

## 6. Migration 5 — `20261110000005_storage_and_attachments.sql`

| Item | Detail |
|---|---|
| Purpose | Private `complaint-photos` bucket, attachment metadata, storage RLS |
| Objects created | `complaint_attachments`; 2 indexes; bucket row in `storage.buckets` (private, 5 MB, 5 MIME types) |
| RLS | Enabled on `complaint_attachments`; 3 attachment policies. 4 policies on `storage.objects` (bucket-scoped) |
| Grants / revokes | None |
| Dependencies | `complaints` (3), `staff_users` (2), Supabase `storage` schema/table/function |
| Destructive / irreversible | Bucket insert uses `ON CONFLICT (id) DO UPDATE` (forces `public = FALSE`) — on a fresh project it only inserts |
| Missing prerequisites | **Supabase only**: `storage.buckets`, `storage.objects`, `storage.foldername()`. On plain PostgreSQL this migration fails |
| Security note | `"Authorized staff can read complaint photos"` only checks that the user is active staff — it does **not** scope by village or complaint. Any active staff can read any photo in the bucket. Fix scheduled after M4 |
| Idempotency | Bucket upsert is idempotent; **policies are not** |
| Schema.sql difference | Matches |

**Safe for fresh staging:** yes on Supabase.

---

## 7. Migration 6 — `20261110000006_village_management.sql`

| Item | Detail |
|---|---|
| Purpose | Village activation flag, village audit log, admin-only village management |
| Objects created / modified | Adds `villages.is_active` (default TRUE); index `idx_villages_active`; table `village_audit_logs`; 2 indexes |
| RLS | Enabled on `village_audit_logs`; 4 policies (village insert/update + audit read/insert) |
| Grants / revokes | None |
| Dependencies | `villages` (1), `is_panchayat_admin()` (2) |
| Destructive / irreversible | None; `ADD COLUMN IF NOT EXISTS` |
| Notes | Admin checks include `is_panchayat_admin('shirur-rural')` and a no-argument call, so an admin of `shirur-rural` can manage any village. Intentional demo-era behaviour; review before production |
| Idempotency | Column/index/table guarded; **policies are not** |
| Schema.sql difference | **Policy names differ**: migrations use `"Panchayat Admins can insert/update villages"`; `schema.sql` uses `"Only Panchayat Admins can insert/update villages"`. Same logic, different names |

**Safe for fresh staging:** yes.

---

## 8. Migration 7 — `20261110000007_grant_public_access.sql`

| Item | Detail |
|---|---|
| Purpose | Give PostgREST roles schema/table/sequence/function access; RLS still enforces row access |
| Objects created / modified | Grants only; default privileges |
| RLS | None |
| Grants | `USAGE` on schema; `SELECT, INSERT, UPDATE, DELETE` on **all** tables; `USAGE, SELECT` on **all** sequences; `EXECUTE` on **all** functions — to `anon, authenticated`. Default privileges repeat this for future objects |
| Revokes | None |
| Dependencies | Must run after all table/function creation (migrations 1–6) |
| Destructive / irreversible | No data change; grants are reversible |
| Security notes | Broad by design. `DELETE` is granted but no DELETE policies exist, so RLS denies deletes. Default `EXECUTE` on functions is a **future risk**: every new function created by the migration role becomes callable by `anon` unless explicitly revoked. M1 revokes its own functions correctly |
| Idempotency | **Yes** — `GRANT` is idempotent |
| Schema.sql difference | **`schema.sql` contains no grants at all**, so a database created only from `schema.sql` will return permission errors through PostgREST |

**Safe for fresh staging:** yes, only after 1–6.

---

## 8A. M2 — `20261112000001_m2_public_tracking.sql` (new, NOT APPLIED)

| Item | Detail |
|---|---|
| Purpose | Remove the anonymous complaint read path; expose tracking only through token-scoped, rate-limited RPCs; close sibling leaks in status events and public updates |
| Objects created | Schema `private`; table `private.public_tracking_rate_limit`; functions `consume_public_tracking_attempt()`, `get_public_complaint(text)`, `get_public_timeline(text)` |
| Policies dropped | `complaints`: `"Anyone can view complaint status by exact tracking token"`, `"Authenticated users can submit complaints"`; `complaint_status_events`: `"Public status events are readable"`, `"Staff can view all status events"`, `"Staff and system can insert status events"`; `complaint_public_updates`: `"Public updates are readable by everyone"`, `"Staff can insert public updates"` |
| Policies added | `complaints`: `"Authenticated users can submit their own complaints"`; `complaint_status_events`: resident-owned public read, village-staff read, owner/staff insert; `complaint_public_updates`: complaint-scoped read, village-staff insert |
| Grants / revokes | `REVOKE SELECT` on all five complaint tables from `anon`; `REVOKE ALL` on the internal limiter from `PUBLIC, anon, authenticated`; `GRANT EXECUTE` on the two public RPCs to `anon, authenticated, service_role`; `private` schema/table revoked from `PUBLIC, anon, authenticated` |
| Dependencies | Migrations 1–7, M1, M1b (`legacy_tokens = 0`), `extensions.digest(text, text)`, `auth.uid()`, `public.is_staff(text)` |
| Preconditions | All five complaint tables exist; every token matches `^TRK-[0-9a-f]{32}$`; migration role can bypass RLS or owns the three read tables with FORCE RLS off |
| Data exposure | RPCs return only public fields; no reporter name/phone/auth UID, coordinates, photo paths, internal notes or staff IDs |
| Rate limiting | 60 requests/minute per hashed client key; `PT429` on excess; 10-minute opportunistic retention |
| Destructive / irreversible | No row delete, no table rewrite, no data loss. Policy/ACL changes are reversible |
| Idempotency | `CREATE ... IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION`, `DROP POLICY IF EXISTS`, `GRANT`/`REVOKE` are idempotent. The legacy-token gate is read-only |
| Expected policy count after M2 | **40 public + 4 storage = 44** (the leaky token policy is removed and the other replacements keep the count stable) |
| Verification | Static test `src/services/__tests__/m2Migration.test.ts`; read-only `03_m2_pre.sql`; transactional `04_m2_post.sql`; outer SQL parsed with `pgsql-parser` (42 statements) |
| Runtime status | **NOT APPLIED / NOT RUNTIME VERIFIED** |

Design and threat model: [`M2_PUBLIC_TRACKING_DESIGN.md`](./M2_PUBLIC_TRACKING_DESIGN.md).

---

## 8B. M2b — `20261112000002_m2b_guest_submission.sql` (new, NOT APPLIED)

| Item | Detail |
|---|---|
| Purpose | Give signed-out citizens one controlled write path without reopening anonymous direct INSERT; rate-limit and atomically create the complaint, initial event and attachment metadata |
| Objects created | `private.public_submission_rate_limit`; `public.consume_public_submission_attempt(text)`; `public.create_guest_complaint(...)` |
| Grants | `EXECUTE` only to `service_role`; revoked from `PUBLIC`, `anon`, `authenticated`; limiter table has RLS and no anon/auth grants |
| Edge Function | `supabase/functions/submit-guest-complaint/index.ts`; shared validation in `supabase/functions/_shared/guestSubmission.ts` |
| Dependencies | Migrations 1–7, M1, M2, M1 triggers, `extensions.digest`, `private` schema |
| Preconditions | M2 functions exist; M1 id/token triggers exist; no anonymous INSERT policy |
| Abuse controls | 5 submissions / 10 min per SHA-256(IP + pepper); right-most XFF; magic-byte photo check; 2 MB photo cap; 3.5 MB request cap; origin allowlist |
| Idempotency | `UNIQUE(client_submission_id)` + replay returns only rows with `reporter_auth_uid IS NULL`; resident rows raise `23505` |
| Data exposure | Returns the new row + token only to the submitter; never exposes another account's complaint |
| Destructive / irreversible | No row delete, no table rewrite. Photo is removed only when its own insert fails/replays |
| Verification | Static test `src/services/__tests__/m2bMigration.test.ts`; `05_m2b_pre.sql`; `06_m2b_post.sql`; outer SQL parsed with `pgsql-parser` (18 statements) |
| Runtime status | **NOT APPLIED / FUNCTION NOT DEPLOYED** |

Design and threat model: [`M2B_GUEST_SUBMISSION_DESIGN.md`](./M2B_GUEST_SUBMISSION_DESIGN.md).

---

## 9. Consolidated-schema (`schema.sql`) differences

| Difference | Impact |
|---|---|
| No migration 7 grants / default privileges | PostgREST (`anon`/`authenticated`) gets permission denied. **Do not bootstrap staging from `schema.sql`** |
| No M1 objects (sequence, functions, triggers) | Tracking tokens/IDs remain client-controlled |
| Two village policy names differ from migration 6 | Cosmetic; behaviour identical |
| Everything else (15 tables, 45 policies, 3 helpers, seeds, bucket) | Matches migrations 1–6 |

**Recommendation:** treat `schema.sql` as a read-only reference. Bootstrap
staging from `supabase/migrations/` in order.

---

## 10. Defects and proposed minimal corrections (NOT applied)

| # | Finding | Severity | Proposed minimal correction |
|---|---|---|---|
| D1 | 45 `CREATE POLICY` statements are not idempotent | Medium (operational) | Never re-run a partially applied migration. For a fresh DB this needs no SQL change. If repeatability is required later, add a **new** migration that drops/recreates policies — do not rewrite history |
| D2 | Leaky guest tracking policy (`tracking_token IS NOT NULL`) | **Critical** (data exposure) | **M2 (prepared, not applied):** drop the policy; expose only `get_public_complaint(token)` / `get_public_timeline(token)`. Do not "fix" inside 1–7 |
| D3 | Public updates readable by everyone regardless of complaint | **High** | **M2 (prepared):** replace with a complaint-scoped read policy; token holders use the RPC |
| D4 | Any authenticated user can insert status events | Medium | **M2 (prepared):** owning resident may insert only the initial `submitted` event; village staff may insert any event |
| D5 | Staff photo read is not village/complaint scoped | **High** | M4/M5: scope by complaint + village |
| D6 | `SECURITY DEFINER` helpers lack fixed `search_path` | Medium | M5: `set search_path = ''` + schema-qualified references. M2's own functions already pin it |
| D7 | Migration 7 default `EXECUTE` on functions to anon/authenticated | Medium | M2 revokes its internal limiter explicitly; M5 should review the global default |
| D8 | `schema.sql` omits grants and M1 | High if used to bootstrap | Use migrations in order; keep `schema.sql` as reference only |

No approved SQL was modified. All corrections above belong to later,
separately approved migrations.

---

## 11. Runtime status

| Check | Status |
|---|---|
| Migrations 1–7 applied to staging | **NOT APPLIED** |
| Migration history recorded | **NOT STARTED** |
| RLS/policy counts verified at runtime | **NOT VERIFIED** |
| M2 migration prepared | **YES** — file + design + static tests |
| M2 applied to any database | **NO** |
| M2 runtime verified | **NOT VERIFIED** (needs M1/M1b + approval) |
| M2b migration prepared | **YES** — file + design + static tests |
| M2b applied to any database | **NO** |
| `submit-guest-complaint` deployed | **NO** |
| `supabase db push` executed | **NO** |
| Database connection during this audit | **NO** |
| Later read-only staging preflight | **YES** — see `STAGING_PREFLIGHT_REPORT.md` |

Every item in this audit is **static** except where explicitly marked
otherwise. A separate **read-only** preflight (2026-11-14) later confirmed
that staging is fresh; it applied nothing and changed no schema. Runtime
verification happens only through `STAGING_BOOTSTRAP_RUNBOOK.md` after
explicit approval.
