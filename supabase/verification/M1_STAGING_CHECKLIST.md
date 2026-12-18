# M1 Staging Execution Checklist

**Migration:** `supabase/migrations/20261111000001_m1_secure_tracking_tokens.sql`
**Runbook:** `supabase/verification/M1_STAGING_RUNBOOK.md`
**Pre-check:** `supabase/verification/01_m1_pre.sql`
**Post-check:** `supabase/verification/02_m1_post.sql`

> Human-operated checklist. Never use this against production.
> Do not paste connection strings or keys into this file.

**Operator:** ____________________
**Date/time (UTC):** ____________________
**Staging project reference:** ____________________
**Migration file commit hash:** ____________________

---

## Before staging

- [ ] Confirmed the Supabase project is **staging**, not production.
- [ ] Confirmed the target database is the one that migrations 1–7 were applied to.
- [ ] Confirmed no live complaint submissions during the run window.
- [ ] Confirmed M1b and all later migrations are **out of scope** for this run.
- [ ] Backup taken (`pg_dump` file non-zero) and/or PITR snapshot id recorded.
- [ ] Current migration state recorded (applied migration list / timestamps).
- [ ] Pre-migration row count recorded: `complaints = ______`.
- [ ] Ran `01_m1_pre.sql` against the **same** staging database.
- [ ] Saved the complete pre-check output.
- [ ] Confirmed all preconditions:
  - [ ] `migration_role_bypasses_rls = t`
  - [ ] unique constraints on `id`, `tracking_token`, `client_submission_id`
  - [ ] `pgcrypto` in `extensions`; `gen_random_bytes` present
  - [ ] no existing M1 functions / sequence / `trg_m1_*` triggers
  - [ ] at least one row in `public.villages`
  - [ ] `legacy_tokens` recorded (does not block M1): ______

**STOP if any precondition fails.** Do not apply M1.

- [ ] GO to apply: operator initials ______

---

## During staging

- [ ] Opened the exact reviewed migration file (commit hash matches).
- [ ] Applied only `20261111000001_m1_secure_tracking_tokens.sql`.
- [ ] Did **not** combine with M1b or any other migration.
- [ ] Did **not** edit, reorder, split, or partially run the file.
- [ ] Prefer `psql -1` (single transaction) or one SQL Editor run.
- [ ] Recorded execution start/end time: ______ / ______
- [ ] Recorded execution result: SUCCESS / FAILED
- [ ] If FAILED: did not retry blindly; captured the exact error.
- [ ] If FAILED: verified M1 objects are absent before any retry.

If the run failed, stop here and go to **Failure handling** in the runbook.

- [ ] Confirmed expected objects exist (4 functions, 1 sequence, 2 triggers).
- [ ] Confirmed no unrelated objects were changed.

---

## After staging

- [ ] Ran `02_m1_post.sql` against the **same** staging database.
- [ ] Saved the complete post-check output.
- [ ] PART A results recorded:

| Check | Expected | Actual | Pass? |
|---|---|---|---|
| A1 functions | 4, `security_definer = t`, `search_path = {}` | | |
| A2 execute matrix | anon `f`, authenticated `f`, service_role `t` | | |
| A3 sequence | `last_value >= 250422` | | |
| A4 triggers | both `trg_m1_*` present | | |
| A5 token CHECK | no rows | | |
| A6 sequence privileges | anon `f`, authenticated `f`, owner `t` | | |
| A7 function owner | `owner_can_execute = t` for all four | | |

- [ ] PART B notices recorded:

| Step | Expected | Seen? |
|---|---|---|
| B1 | client id + token overwritten; `#GR…` / `TRK-<32 hex>` | |
| B2 | unrelated UPDATE succeeded | |
| B3 | duplicate `client_submission_id` → 23505 | |
| B4 | second insert got a distinct id | |
| B5 | token unique constraint present | |
| B6 | anon/authenticated no sequence USAGE; owner retains USAGE | |

- [ ] Confirmed PART B rolled back (no `BEGIN` session left open).
- [ ] Row count after run equals pre-run count: `______` = `______`.
- [ ] Noted that `complaints_id_seq.last_value` may be a few values higher
      (expected; `nextval()` is non-transactional).
- [ ] Compared actual results with expected results, line by line.
- [ ] Saved evidence to the change ticket (no secrets).

---

## Go / No-Go decision

### GO only if ALL are true

- [ ] Migration completed successfully.
- [ ] A1–A7 all match expected values.
- [ ] B1–B6 all passed.
- [ ] Token format is `TRK-` + 32 lowercase hex.
- [ ] IDs are `#GR` + at least 6 digits and unique.
- [ ] Sequence privilege checks pass (anon/authenticated = false, owner = true).
- [ ] SECURITY DEFINER owner checks pass.
- [ ] No unexpected policy, table grant, or column change was detected.
- [ ] Row count unchanged; no data persisted by PART B.
- [ ] Demo/localStorage mode was not touched (frontend not modified by M1).

### NO-GO if ANY is true

- [ ] Any assertion failed.
- [ ] Any privilege is unexpected.
- [ ] Any SQL error occurred.
- [ ] Any unexpected database change was detected.
- [ ] Results are incomplete or ambiguous.
- [ ] Post-check ran against a different database than the migration.

**Decision:** GO / NO-GO

**Operator signature:** ____________________
**Reviewer signature:** ____________________

> M1b is **not** authorized by this checklist. It requires a separate review
> of these results, `legacy_tokens = 0`, and explicit approval.

---

## Failure handling quick reference

| Situation | Action |
|---|---|
| Pre-check precondition fails | Stop. Do not apply M1. Fix and re-run pre-check. |
| Migration fails (psql `-1`) | Automatic rollback. Verify M1 objects are absent. |
| Migration fails (SQL Editor) | Run `rollback;`, verify objects absent, fix, retry once. |
| Post-check assertion fails | PART B rolls back. Capture output. Stop. |
| Unexpected privilege/object | Stop. Compare against `M1_STATUS.md`. Do not patch live. |

Rollback SQL is in `M1_STAGING_RUNBOOK.md` → section 7.
