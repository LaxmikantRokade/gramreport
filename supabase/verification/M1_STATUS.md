# M1 Status — Secure Tracking Tokens

**Last updated:** 2026-11-11
**Scope:** M1 only. M1b and M2–M5 are out of scope.

> **Production status:** NOT modified. M1 has not been applied to production,
> staging, or any database. No SQL has been executed as part of this work.

---

## 1. M1 implementation summary

M1 makes the database authoritative for complaint identity and tracking
tokens:

- `pgcrypto` is installed in `extensions` (idempotent).
- `public.complaints_id_seq` allocates `#GR######` complaint ids.
- `public.next_complaint_id()` produces collision-free ids aligned with
  existing rows.
- `public.generate_tracking_token()` produces 128-bit tokens formatted
  `TRK-` + 32 lowercase hex characters.
- Two BEFORE INSERT triggers replace any client-supplied `id` and
  `tracking_token`.
- Sequence and function privileges are revoked from `PUBLIC`, `anon` and
  `authenticated`; the four functions are `service_role`-only.
- No CHECK constraint is added (strict validation is M1b).
- No RLS policy, table GRANT, or table column is changed.

**Status: COMPLETE (files) / NOT VERIFIED (runtime).**

---

## 2. Files involved

| File | Role | Status |
|---|---|---|
| `supabase/migrations/20261111000001_m1_secure_tracking_tokens.sql` | M1 migration | COMPLETE |
| `supabase/verification/01_m1_pre.sql` | Read-only pre-check | COMPLETE |
| `supabase/verification/02_m1_post.sql` | A1–A7 + B1–B6 verification | COMPLETE |
| `supabase/verification/M1_STAGING_RUNBOOK.md` | Operator runbook | COMPLETE |
| `supabase/verification/M1_STAGING_CHECKLIST.md` | Execution checklist | COMPLETE |
| `supabase/verification/M1_STATUS.md` | This document | COMPLETE |
| `src/services/supabaseService.ts` | Frontend transition fix | COMPLETE |

Untouched by M1: `supabase/schema.sql`, all migrations `0001`–`0007`,
`src/services/storage.ts`, demo/localStorage mode.

---

## 3. Frontend transition fix

In `src/services/supabaseService.ts` → `createComplaintOnline()`:

- The row returned by `.insert(...).select().single()` is now the single
  source of the complaint id.
- `complaint_status_events.complaint_id` and
  `complaint_attachments.complaint_id` use that returned id.
- The locally generated `newId` is no longer used for child records.
- A missing or malformed returned id (not matching `^#GR[0-9]{6,}$`) aborts
  with an explicit error instead of writing wrong foreign keys.
- Before M1 is applied, the server echoes the client id, so behaviour is
  unchanged.
- Demo/localStorage mode is untouched; `storage.createComplaint()` still
  generates its own ids locally.

**Status: COMPLETE (code) / NOT VERIFIED (runtime FK behaviour).**

---

## 4. Static review findings

Full audit is in the final M1 report and the runbook. Summary:

- Token formula: 16 random bytes → 32 hex chars → `TRK-` prefix. PASS.
- Trigger overwrites client tokens. PASS (code).
- `tracking_token` unique constraint retained. PASS.
- Server-side id sequence, alignment with existing rows, monotonic. PASS.
- `nextval()` is atomic; concurrent inserts get distinct ids. PASS (design).
- Child inserts use the server id. PASS (code).
- `SECURITY DEFINER` + `search_path = ''` + schema-qualified references. PASS.
- `service_role`-only function grants. PASS.
- Sequence USAGE revoked from `PUBLIC`, `anon`, `authenticated`. PASS.
- No RLS / table GRANT changes. PASS.
- Verification scripts roll back their writes. PASS (code).

**Status: PASS (static). Runtime behaviour remains NOT VERIFIED.**

---

## 5. Build and TypeScript history

| Command | Result | Notes |
|---|---|---|
| `npm run build` | PASS | Last run after the frontend fix: 2147 modules, no errors |
| `tsc --noEmit` | PASS | Exit code 0, no diagnostics |
| SQL runtime tests | NOT RUN | No M1 SQL executed; only a read-only staging preflight was performed |
| Unit/integration test suite | NOT AVAILABLE | No test framework or test scripts configured |

No build was run for this documentation-only phase because no application
source file changed.

---

## 6. SQL runtime verification status

**NOT VERIFIED.**

Reasons:

- M1 has never been applied to any database.
- No M1 SQL has been executed.
- A separate **read-only** staging preflight (2026-11-14) verified
  connectivity as `supabase_read_only_user` and confirmed that
  `public.complaints` does not exist yet. That does not exercise M1.
- Trigger behaviour, token output, id allocation, privilege state, and
  rollback behaviour can only be proven by running the verification scripts
  against the staging database.

See `STAGING_PREFLIGHT_REPORT.md` for the read-only findings.

Required next action (separate approval): follow
`M1_STAGING_CHECKLIST.md` and `M1_STAGING_RUNBOOK.md`.

---

## 7. Known limitations

1. **M1 does not close the anonymous complaint leak.** The leaky
   `tracking_token IS NOT NULL` policy remains until M3.
2. **Token collision is not retried inside M1.** The unique constraint is
   the safety net; retry/idempotency handling belongs to M2.
3. **Live tracking is still not wired to Supabase.** `TrackComplaint.tsx`
   reads demo/localStorage data. M2 will introduce the Edge Function.
4. **`schema.sql` does not include migration 7 grants or M1 objects.** It is
   a consolidated reference, not an executable replacement for migrations.
   Fresh installs must run migrations in order.
5. **Photo storage path can contain the old client id.** The attachment row
   references the server id; only the private filename embeds the client id.
   Cosmetic; M2 will align it.
6. **No automated regression suite.** Vitest/RTL is planned for a later
   phase; no dependencies were installed.
7. **`rls_auto_enable()` remains live-only.** It is excluded from M1 and
   must be handled carefully in M5.

---

## 8. Exact staging prerequisites

- [ ] Confirmed staging project (never production).
- [ ] Migrations 1–7 already applied.
- [ ] `pgcrypto` available (M1 installs it if missing).
- [ ] `extensions.gen_random_bytes` present.
- [ ] Unique constraints on `id`, `tracking_token`, `client_submission_id`.
- [ ] `public.villages` has at least one row.
- [ ] Migration role has `BYPASSRLS` (or owns `complaints` with FORCE RLS off).
- [ ] Backup/PITR snapshot recorded.
- [ ] No concurrent complaint submissions during the run.
- [ ] M1b explicitly out of scope.
- [ ] Reviewed migration file at a known commit hash.

---

## 9. M1b blockers

M1b (strict `^TRK-[0-9a-f]{32}$` CHECK constraint) is **BLOCKED** until:

- M1 has been applied and fully verified in staging (A1–A7, B1–B6).
- `legacy_tokens = 0`.
- An unrelated `UPDATE` on a complaint still succeeds.
- The staging results are reviewed and explicitly approved.

Do not start M1b automatically after a green M1 run.

---

## 10. Production statement

- No production database was connected to or modified.
- A **read-only** staging preflight used a read-only role; no staging data,
  schema, policy or grant was modified.
- No migration was applied.
- No RLS policy, grant, or database setting was changed outside the
  approved M1 file (which is not applied anywhere).
- No deployment occurred.
- No secrets, keys, or environment values were printed.

**Production status: UNCHANGED / NOT VERIFIED.**
