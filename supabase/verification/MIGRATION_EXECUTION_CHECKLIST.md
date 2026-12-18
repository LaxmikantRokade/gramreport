# GramReport Migration Execution Checklist

## Pre-Flight Checklist (Run Before Starting Sequence)
- [ ] **Confirmed target:** Supabase project ref is `qzthsumimxdcgssywdoj` (staging), NOT `ejpebuuingchdmffcpfn` (production)
- [ ] **Backup taken:** `pg_dump` backup procedure prepared; backup file location identified (not yet executed without verified credentials)
- [ ] **Password stored:** Staging database password securely stored in password manager (per STAGING_BOOTSTRAP_RUNBOOK.md §2)
- [ ] **No live traffic:** Staging project is fresh, no resident/data live traffic
- [ ] **Explicit approval:** User has given explicit approval to proceed (this session is PENDING approval)
- [ ] **Migration files verified:** All 7 files present at expected commit hash in `supabase/migrations/`
- [ ] **Environment checked:** `npm run env:check:staging` passes, `env:check:production` rejects production
- [ ] **Current session state:** No SQL executed, no database modifications made in this session
- [ ] **Backup integrity:** Backup procedure documented; backup will NOT be executed without verified database password

## Per-Migration Execution Pattern

```
For each migration FILE in ORDER [1, 2, 3, 4, 5, 6, 7]:
  
  1. PRE-FLIGHT VERIFICATION
  │   ├── Confirm STAGING DATABASE URL is set (not production)
  │   ├── Run: SELECT to_regclass('key_tables') IS NOT NULL for tables from
  │   │   previous migrations (confirm prior step succeeded)
  │   └── Check: No other psql/supabase processes running; single connection only
  │
  2. MIGRATION APPLY
  │   ├── Command: psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/YYYYMMDDHHMMSS_description.sql
  │   ├── ON_ERROR_STOP=1 ensures script stops on first error
  │   ├── Do NOT combine with any other file; run one file at a time
  │   └── Record: exact command output in migration_log.txt
  │
  3. IMMEDIATE VERIFICATION (run right after apply)
  │   ├── Run all verification queries from the migration's safety audit doc
  │   ├── Confirm all `to_regclass(...)` IS NOT NULL for new objects
  │   ├── Check RLS status: `SELECT relrowsecurity FROM pg_class WHERE relname = 'table_name';`
  │   ├── If verification FAILS: STOP. Do not proceed. Document error in log.
  │   └── If verification PASSES: Proceed to next step
  │
  4. LOG & MOVE FORWARD
  │   ├── Append "Migration X applied at $(date): SUCCESS" to migration_log.txt
  │   ├── Proceed to next migration in sequence (DO NOT skip or re-order)
  │   └── Do NOT re-run already-applied migrations
  
END FOR
```

## Post-Sequence Verification (After All 7 Migrations + M7 Grants)

```sql
-- Verify full schema exists
SELECT 
  'villages' AS table_name, to_regclass('public.villages') IS NOT NULL AS exists
UNION ALL SELECT 'wards', to_regclass('public.wards') IS NOT NULL
UNION ALL SELECT 'residents', to_regclass('public.residents') IS NOT NULL
UNION ALL SELECT 'staff_users', to_regclass('public.staff_users') IS NOT NULL
UNION ALL SELECT 'complaints', to_regclass('public.complaints') IS NOT NULL
UNION ALL SELECT 'water_schedules', to_regclass('public.water_schedules') IS NOT NULL
UNION ALL SELECT 'village_updates', to_regclass('public.village_updates') IS NOT NULL
UNION ALL SELECT 'complaint_attachments', to_regclass('public.complaint_attachments') IS NOT NULL
UNION ALL SELECT 'village_audit_logs', to_regclass('public.village_audit_logs') IS NOT NULL;

-- Verify PostgREST access (migration 7)
SELECT has_table_privilege('anon', 'public.complaints', 'SELECT') AS anon_can_select_complaints;

-- Verify helper functions
SELECT has_function_privilege('anon', 'public.is_staff(text)', 'EXECUTE') AS anon_can_execute_is_staff;
```

## Migration Order Summary Table

| Step | Migration File | Key Output | Verification Query |
|---|---|---|---|
| 1 | `20261110000001_villages_and_wards.sql` | `public.villages`, `public.wards` tables + seed data | `SELECT to_regclass('public.villages') IS NOT NULL;` |
| 2 | `20261110000002_residents_and_staff.sql` | `public.residents`, `public.staff_users`, helper functions | `SELECT to_regclass('public.residents') IS NOT NULL;` |
| 3 | `20261110000003_complaints_and_events.sql` | `public.complaints` ⭐ (critical) | `SELECT to_regclass('public.complaints') IS NOT NULL;` |
| 4 | `20261110000004_water_schedules_and_updates.sql` | `public.water_schedules`, `village_updates` | `SELECT to_regclass('public.water_schedules') IS NOT NULL;` |
| 5 | `20261110000005_storage_and_attachments.sql` | `public.complaint_attachments`, storage bucket | `SELECT to_regclass('public.complaint_attachments') IS NOT NULL;` |
| 5b | (storage bucket populated) | `storage.buckets` row for `complaint-photos` | `SELECT * FROM storage.buckets WHERE id = 'complaint-photos';` |
| 6 | `20261110000006_village_management.sql` | `villages.is_active`, `village_audit_logs` | `SELECT relrowsecurity FROM pg_class WHERE relname = 'village_audit_logs';` |
| 7 | `20261110000007_grant_public_access.sql` | PostgREST access for anon/authenticated | `SELECT has_table_privilege('anon', 'public.complaints', 'SELECT');` |

## Post-Migration 7: Ready for M1/M2/M2b

After all 7 bootstrap migrations are applied and verified:

1. **Apply M1** (`20261111000001_m1_secure_tracking_tokens.sql`) — separate explicit approval
2. **Prove `legacy_tokens = 0`** (M1b gate) — run verification query; separate approval
3. **Apply M2** (`20261112000001_m2_public_tracking.sql`) — separate explicit approval
4. **Run 04_m2_post.sql verification** — read-only SELECT queries
5. **Apply M2b** (`20261112000002_m2b_guest_submission.sql`) — separate explicit approval
6. **Run 06_m2b_post.sql verification** — read-only SELECT queries
7. **Deploy Edge Function** `submit-guest-complaint` with secrets (PUBLIC_SUBMISSION_PEPPER, ALLOWED_ORIGINS)
8. **Enable `VITE_DATA_SOURCE=supabase`** (only after all above GO)

## Stop-on-First-Error Procedure

```
IF any migration apply fails (psql error with ON_ERROR_STOP=1):
   1. STOP immediately — do not retry any further migrations
   2. Record the failed migration file and error message in migration_log.txt
   3. Do NOT retry the failed migration blindly
   4. Review the error; fix the root cause if possible
   5. Contact appropriate support if unable to resolve
   5. Resume only the failed migration after fix; verify prior migrations are still intact
   6. Do NOT re-run migrations that already succeeded; use SELECT to verify objects still exist
```

## Recovery Instructions (Per Migration)

| Migration | Rollback Method |
|---|---|
| 1 | `DROP TABLE IF EXISTS wards, villages;` (seeds idempotent, data lost) |
| 2 | `DROP TABLE IF EXISTS residents, staff_users, staff_audit_logs, ward_audit_logs;` + `DROP TYPE staff_role_type;` |
| 3 | `DROP TABLE IF EXISTS complaints, complaint_status_events, complaint_public_updates, complaint_internal_notes;` + all indexes |
| 4 | `DROP TABLE IF EXISTS water_schedules, water_schedule_audits, village_updates;` + indexes |
| 5 | `DROP TABLE IF EXISTS complaint_attachments;` + `DELETE FROM storage.buckets WHERE id = 'complaint-photos';` + Supabase CLI `DROP BUCKET complaint-photos` |
| 6 | `DROP TABLE IF EXISTS village_audit_logs;` + `ALTER TABLE villages DROP COLUMN is_active;` + indexes |
| 7 | `REVOKE all grants given in migration 7` (reversible, no data loss) |