# Migration 2 Safety Audit: `20261110000002_residents_and_staff.sql`

## Audit Status: ✅ STATIC INSPECTION ONLY
**No database contact.** No SQL executed. No schema modifications.

## File Information
- **Path:** `supabase/migrations/20261110000002_residents_and_staff.sql`
- **Lines:** 184
- **Created:** 2026-11-10
- **Audit Date:** 2026-11-26

## Purpose
Resident profiles, staff accounts, role enum, audit logs, RLS helper functions.

## Objects Created
| Object | Type | Details |
|---|---|---|
| `staff_role_type` | ENUM | `'panchayat_admin'`, `'panchayat_staff'`, `'water_manager'`; guarded by `WHEN duplicate_object THEN null` |
| `public.residents` | TABLE | UUID PRIMARY KEY, auth_uid FK, resident_id FK, phone UNIQUE, 3 indexes |
| `public.staff_users` | TABLE | UUID PRIMARY KEY, auth_uid FK, staff_id FK, role enum, department, provisioned_by, is_active |
| `public.staff_audit_logs` | TABLE | VARCHAR(64) PK, FK to villages, actor/target info, append-only |
| `public.ward_audit_logs` | TABLE | VARCHAR(64) PK, FK to villages, ward actions, append-only |

## Functions Created
| Function | Details |
|---|---|
| `is_staff(text)` | `SECURITY DEFINER`, checks if auth_uid is active staff in village |
| `is_panchayat_admin(text)` | `SECURITY DEFINER`, checks panchayat admin status |
| `is_water_manager(text)` | `SECURITY DEFINER`, checks water manager status |

## RLS Policies (13 policies across 4 tables)
- **residents:** Owner profile view, admin directory access
- **staff_users:** Insert/view policies based on role and village
- **staff_audit_logs:** Staff-only read/write
- **ward_audit_logs:** Staff-only read/write

## Dependencies
- **Migration 1:** `public.villages` (required for `village_id` FK)
- **Auth:** `auth.users`, `auth.uid()`
- **Enum creation** guarded by `WHEN duplicate_object THEN null`

## Idempotency
| Element | Status |
|---|---|
| Enum creation | ✅ Guarded (`CREATE TYPE IF NOT EXISTS` pattern) |
| Table creation | ✅ `CREATE TABLE IF NOT EXISTS` |
| Index creation | ✅ `CREATE INDEX IF NOT EXISTS` |
| **Policies** | ❌ **NOT idempotent** — Second run fails on duplicate CREATE POLICY |

## Destructive/Irreversible
- **None.**

## Known Security Defects
- Helper functions (`is_staff()`, `is_panchayat_admin()`, `is_water_manager()`) are `SECURITY DEFINER` **without** `set search_path` — M5 hardens these
- `ward_audit_logs.ward_id` has **no FK** to `wards` table (historical/log table behavior)
- Enum creation guarded but not fully atomic across sessions

## Safe for Fresh Staging
- ✅ YES

## Critical Notes
1. Creates the **role-detection functions** used by ALL subsequent migrations (3-7, M1, M2, M2b).
2. `is_staff()` is the primary dependency for complaint RLS policies.
3. No resident or staff seed data — tables are empty until admin creates accounts.
4. The `is_panchayat_admin()` function checks with and without arguments; no-arg call defaults to `shirur-rural`.

## Audit Verification Queries (READ-ONLY)
```sql
-- Verify tables exist
SELECT to_regclass('public.residents') IS NOT NULL AS residents_exists;
SELECT to_regclass('public.staff_users') IS NOT NULL AS staff_users_exists;
SELECT to_regclass('public.staff_audit_logs') IS NOT NULL AS audit_logs_exists;
SELECT to_regclass('public.ward_audit_logs') IS NOT NULL AS ward_audit_logs_exists;

-- Verify functions exist
SELECT to_regprocedure('public.is_staff(text)') IS NOT NULL AS is_staff_fn_exists;
SELECT to_regprocedure('public.is_water_manager(text)') IS NOT NULL AS is_water_manager_fn_exists;
SELECT to_regprocedure('public.is_panchayat_admin(text)') IS NOT NULL AS is_panchayat_admin_fn_exists;

-- Verify RLS enabled
SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('residents', 'staff_users', 'staff_audit_logs', 'ward_audit_logs');
```