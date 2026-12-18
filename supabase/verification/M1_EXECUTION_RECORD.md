# M1 Execution Record — Secure Tracking Tokens

> **TEMPLATE — NOT EXECUTED.**
> No SQL has been run. No migration has been applied. Every "Actual" cell
> is intentionally blank. Do not mark any row PASS without real output from
> the staging database.

**Runbook:** `supabase/verification/M1_STAGING_RUNBOOK.md`
**Checklist:** `supabase/verification/M1_STAGING_CHECKLIST.md`
**Audit:** `supabase/verification/MIGRATION_AUDIT.md`

---

## 1. Run identity

| Field | Value |
|---|---|
| Date/time (UTC) | ____________________ |
| Operator | ____________________ |
| Reviewer | ____________________ |
| Environment | Staging only |
| Staging project ref | `qzthsumimxdcgssywdoj` (confirm: ________) |
| Production ref (must not appear) | `ejpebuuingchdmffcpfn` |
| Migration file | `supabase/migrations/20261111000001_m1_secure_tracking_tokens.sql` |
| Migration commit hash | ____________________ |
| Migrations 1–7 already applied | Yes / No |
| Bootstrap runbook completed | Yes / No |

---

## 2. Pre-check (`01_m1_pre.sql`)

Command (read-only):

```bash
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f supabase/verification/01_m1_pre.sql
```

| Section | Expected | Actual | Pass? |
|---|---|---|---|
| 1. Environment | `migration_role_bypasses_rls = t` | | |
| 2. Complaint data | `total_complaints` = known staging count (0 on fresh) | | |
| 2. Tokens | secure + legacy + null = total | | |
| 3. Columns | `id` varchar(32) NOT NULL; `tracking_token` varchar(64) NOT NULL | | |
| 4. Constraints | PK `id`; unique `tracking_token`; unique `client_submission_id` | | |
| 5. RLS | 4 complaint tables enabled, not forced | | |
| 6. pgcrypto | in `extensions`; `gen_random_bytes` present | | |
| 7. M1 objects | all absent | | |
| 10. Villages | at least 1 row | | |

`legacy_tokens` recorded: ________ (does not block M1).

**Pre-check result:** PASS / FAIL
**Full output saved at:** ____________________

If FAIL: **stop**. Do not apply M1.

---

## 3. Migration execution

Command (CHANGES OBJECTS):

```bash
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -1 \
  -f supabase/migrations/20261111000001_m1_secure_tracking_tokens.sql
```

Or a single unmodified SQL Editor run on the staging project.

| Field | Value |
|---|---|
| Start time (UTC) | ____________________ |
| End time (UTC) | ____________________ |
| Exit code / result | SUCCESS / FAILED |
| Objects created | 4 functions, 1 sequence, 2 triggers |
| Rows inserted/updated/deleted | 0 (expected) |
| Any SQL error | ____________________ |

**Migration result:** PASS / FAIL

If FAILED: capture the exact error, verify no partial objects, do not retry
blindly. Record it in section 6.

---

## 4. Post-check PART A (`02_m1_post.sql`, read-only)

| Check | Expected | Actual | Pass? |
|---|---|---|---|
| A1. Functions | 4 rows; `security_definer = t`; `function_settings = {search_path=}` | | |
| A2. Execute matrix | `anon_exec = f`; `authenticated_exec = f`; `service_role_exec = t` | | |
| A3. Sequence state | `last_value >= 250422` | | |
| A4. Triggers | `trg_m1_assign_complaint_id`, `trg_m1_secure_tracking_token` | | |
| A5. Token CHECK | **no rows** (M1b not applied) | | |
| A6. Sequence privileges | `anon_usage = f`; `authenticated_usage = f`; `owner_usage = t` | | |
| A7. Function owner | `owner_can_execute = t` for all 4; `security_definer = t` | | |

`service_role_usage` in A6 is informational. M1 does not revoke it.

**PART A result:** PASS / FAIL
**Full output saved at:** ____________________

---

## 5. Post-check PART B (transactional, always rolled back)

| Step | Expected notice / proof | Actual | Pass? |
|---|---|---|---|
| B1 | `B1 PASSED` — client id + token overwritten; id `#GR…`, token `TRK-<32 hex>` | | |
| B2 | `B2 PASSED` — unrelated UPDATE succeeded | | |
| B3 | `B3 PASSED` — duplicate `client_submission_id` → SQLSTATE 23505 | | |
| B4 | `B4 PASSED` — second insert received a distinct id | | |
| B5 | `B5 PASSED` — tracking_token unique constraint present | | |
| B6 | `B6 PASSED` — anon/authenticated no sequence USAGE; owner retains USAGE | | |

- [ ] Transaction ended with `ROLLBACK`; no `BEGIN` session left open.
- [ ] `select count(*) from public.complaints;` equals the pre-run count:
      ______ = ______.
- [ ] Sequence `last_value` may be a few values higher (expected; `nextval()`
      is non-transactional).

**PART B result:** PASS / FAIL

---

## 6. Errors and deviations

| # | Time (UTC) | Object / statement | Exact error (non-secret) | Action taken |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |

Do not paste connection strings, passwords, JWTs or keys here.

---

## 7. Final decision

**GO** only if:

- [ ] Migration completed successfully.
- [ ] Pre-check passed.
- [ ] A1–A7 all match.
- [ ] B1–B6 all passed.
- [ ] No row persisted; complaint count unchanged.
- [ ] No unexpected policy, table grant, column or object change.
- [ ] `legacy_tokens = 0` (required before M1b, not before M1).
- [ ] Outputs reviewed and approved.

**Decision:** GO / NO-GO

**Operator signature:** ____________________
**Reviewer signature:** ____________________

> M1b is **not** authorized by this record. It needs a separate review,
> `legacy_tokens = 0`, and explicit approval.

---

## 8. Status statement

- M1 applied to staging: **NO**
- M1 runtime verified: **NO**
- M1 applied to production: **NO**
- M1b applied: **NO**
