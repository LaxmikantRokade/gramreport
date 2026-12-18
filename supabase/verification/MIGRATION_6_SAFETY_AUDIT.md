# Migration 6 Safety Audit: `20261110000006_village_management.sql`

## Audit Status: ✅ STATIC INSPECTION ONLY
**No database contact.** No SQL executed. No schema modifications.

## File Information
- **Path:** `supabase/migrations/20261110000006_village_management.sql`
- **Lines:** 63
- **Created:** 2026-11-10
- **Audit Date:** 2026-11-26

## Purpose
Village activation flag, village audit log, admin-only village management.

## Objects Created/Modified
| Object | Type | Details |
|---|---|---|
| `public.villages` | TABLE | `ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE`; index `idx_villages_active` |
| `public.village_audit_logs` | TABLE | VARCHAR(64) PK, FK to villages, actor, action, details, timestamps; 2 indexes |
| `idx_villages_active` | INDEX | ON villages(is_active) |
| `idx_village_audit_village` | INDEX | ON village_audit_logs(village_id) |
| `idx_village_audit_timestamp` | INDEX | ON village_audit_logs(timestamp DESC) |

## RLS Policies (4 policies)
### On `village_audit_logs`
1. `"Panchayat Admins can read village audit logs"` — `USING (public.is_panchayat_admin(village_id) OR public.is_panchayat_admin('shirur-rural') OR public.is_panchayat_admin())`
2. `"Panchayat Admins can write village audit logs"` — `FOR INSERT WITH CHECK (public.is_panchayat_admin(village_id) OR public.is_panchayat_admin('shirur-rural') OR public.is_panchayat_admin())`

### On `villages` (insert/update)
3. `"Panchayat Admins can insert villages"` — `TO authenticated WITH CHECK (public.is_panchayat_admin(id) OR public.is_panchayat_admin('shirur-rural') OR public.is_panchayat_admin())`
4. `"Panchayat Admins can update villages"` — `FOR UPDATE TO authenticated USING (...) WITH CHECK (...)`

## Dependencies
- **Migration 1:** `public.villages` (the table being altered; `is_active` column addition)
- **Migration 2:** `is_panchayat_admin()` function

## Idempotency
- **Column/index/table guarded with `IF NOT EXISTS`** — re-running is safe for DDL
- **Policies are NOT idempotent** — second run fails on duplicate CREATE POLICY

## Destructive/Irreversible
- **None.** `ADD COLUMN IF NOT EXISTS` is completely safe; no data loss.

## Notes
- Admin checks include `is_panchayat_admin('shirur-rural')` and a no-argument call
- No-arg call means "an admin of shirur-rural can manage any village"
- Intentional demo-era behaviour; review before production
- Policy names differ from `schema.sql` (cosmetic: "Panchayat Admins can insert/update villages" vs "Only Panchayat Admins can insert/update villages")

## Safe for Fresh Staging
- ✅ YES

## Critical Notes
1. Adds `villages.is_active` column (default TRUE) — this is an `ADD COLUMN IF NOT EXISTS`, so safe to re-run
2. Creates `village_audit_logs` table for tracking administrative actions (create, update, activate, deactivate)
3. Audit actions are limited to `['create', 'update', 'activate', 'deactivate']` via CHECK constraint
4. The `is_panchayat_admin()` function from migration 2 is used here

## Audit Verification Queries (READ-ONLY)
```sql
-- Verify villages table has is_active column
SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'villages' AND column_name = 'is_active';

-- Verify village_audit_logs table
SELECT to_regclass('public.village_audit_logs') IS NOT NULL AS audit_logs_exists;

-- Verify indexes
SELECT indexname FROM pg_indexes WHERE tablename IN ('villages', 'village_audit_logs') ORDER BY indexname;

-- Verify RLS enabled on audit logs
SELECT relname, relrowsecurity FROM pg_class WHERE relname = 'village_audit_logs';

-- Verify policies
SELECT polname, cmd, roles::text, qual::text FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('villages', 'village_audit_logs') ORDER BY polname, cmd;
```