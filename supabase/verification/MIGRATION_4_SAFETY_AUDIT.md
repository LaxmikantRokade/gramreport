# Migration 4 Safety Audit: `20261110000004_water_schedules_and_updates.sql`

## Audit Status: ✅ STATIC INSPECTION ONLY
**No database contact.** No SQL executed. No schema modifications.

## File Information
- **Path:** `supabase/migrations/20261110000004_water_schedules_and_updates.sql`
- **Lines:** 109
- **Created:** 2026-11-10
- **Audit Date:** 2026-11-26

## Purpose
Water schedules, schedule change audits, village updates.

## Objects Created
| Object | Type | Details |
|---|---|---|
| `public.water_schedules` | TABLE | 64VARCHAR PRIMARY KEY, FK to villages, published flag, 1 index |
| `public.water_schedule_audits` | TABLE | UUID PK, FK to water_schedules, action, summary, timestamp |
| `public.village_updates` | TABLE | 64VARCHAR PK, FK to villages, type, titles (mr/hi/en), content, ward, date, time_range, urgency flags, FK to water_schedules, author info, is_published, published_at |

## RLS Policies (8 policies across 3 tables)
### Water Schedules (3 policies)
1. `"Published water schedules are readable by everyone"` — `USING (is_published = TRUE OR public.is_staff(village_id))`
2. `"Only Water Managers or Panchayat Admins can insert water schedules"` — `WITH CHECK (public.is_water_manager(village_id))`
3. `"Only Water Managers or Panchayat Admins can update water schedules"` — `USING/WITH CHECK (public.is_water_manager(village_id))`

### Water Schedule Audits (2 policies)
11. `"Audits are readable by staff"` — `USING (public.is_staff())`
12. `"Audits can be inserted by Water Managers"` — `WITH CHECK (public.is_staff())`

### Village Updates (3 policies)
13. `"Published updates are readable by everyone"` — `USING (is_published = TRUE OR public.is_staff(village_id))`
14. `"Staff can insert village updates"` — `WITH CHECK (public.is_staff())`
15. `"Staff can update village updates"` — `USING (public.is_staff()) WITH CHECK (public.is_staff())`

## Dependencies
- **Migration 1:** `public.villages` (villages FK)
- **Migration 2:** `is_staff()`, `is_water_manager()` (functions)
- **No new functions** created in this migration

## Idempotency
- **Policies are NOT idempotent** — Second run fails on duplicate CREATE POLICY
- Table/index creation is idempotent (IF NOT EXISTS)

## Destructive/Irreversible
- **None.**

## Known Security Defects
- Audit insert policy is named "Water Managers" but checks `is_staff()` (broader than water_manager)
- Published rows readable across all villages by design (intentional for announcements)
- No village scoping on photo/attachment access beyond what M5 provides

## Safe for Fresh Staging
- ✅ YES

## Critical Notes
1. Uses `is_water_manager()` and `is_staff()` functions created in migration 2
2. `is_water_manager()` checks village parameter or defaults to no-arg call
3. Audit policy naming differs from `schema.sql` (cosmetic only: "Water Managers" vs "Only Water Managers")
4. Published village updates are cross-village by design (for general announcements)

## Audit Verification Queries (READ-ONLY)
```sql
-- Verify tables exist
SELECT to_regclass('public.water_schedules') IS NOT NULL AS water_schedules_exists;
SELECT to_regclass('public.water_schedule_audits') IS NOT NULL AS audits_exists;
SELECT to_regclass('public.village_updates') IS NOT NULL AS updates_exists;

-- Verify RLS enabled
SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('water_schedules', 'water_schedule_audits', 'village_updates');

-- Verify helper functions exist (from migration 2)
SELECT to_regprocedure('public.is_water_manager(text)') IS NOT NULL AS is_water_manager_fn_exists;
SELECT to_regprocedure('public.is_staff(text)') IS NOT NULL AS is_staff_fn_exists;
```