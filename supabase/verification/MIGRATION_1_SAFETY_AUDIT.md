# Migration 1 Safety Audit: `20261110000001_villages_and_wards.sql`

## Audit Status: ✅ STATIC INSPECTION ONLY
**No database contact.** No SQL executed. No schema modifications.

## File Information
- **Path:** `supabase/migrations/20261110000001_villages_and_wards.sql`
- **Lines:** 73
- **Created:** 2026-11-10
- **Audit Date:** 2026-11-26

## Purpose
Create village/ward master data, seed demo villages and wards, enable read-only public access.

## Objects Created
| Object | Type | Details |
|---|---|---|
| `public.villages` | TABLE | 100VARCHAR PRIMARY KEY, 13 columns, seed data with ON CONFLICT DO NOTHING |
| `public.wards` | TABLE | 64VARCHAR PRIMARY KEY, FK to villages, unique(village_id, code), 4 indexes |
| `idx_wards_village_active` | INDEX | ON wards(village_id, is_active) |

## Seed Data
- 3 villages: `shirur-rural`, `ralegan-siddhi`, `hiware-bazar`
- 4 wards for `shirur-rural` (ward-shirur-01 through 04)
- All seeds use `ON CONFLICT (id) DO NOTHING` (idempotent)

## RLS Policies (2 policies)
1. `"villages" FOR SELECT USING (TRUE)` — Everyone can read villages
2. `"wards" FOR SELECT USING (is_active = TRUE)` — Authenticated can read active wards

## Grants/Revokes
- None

## Dependencies
- **None** (fresh-start foundation migration)
- Requires Supabase `auth` schema for `auth.role()` (used implicitly by RLS)
- `gen_random_uuid()` not used here

## Idempotency
| Element | Status |
|---|---|
| Tables/indexes | ✅ Idempotent (CREATE TABLE IF NOT EXISTS) |
| Seed data | ✅ Idempotent (ON CONFLICT DO NOTHING) |
| **Policies** | ❌ **NOT idempotent** — Second run fails on duplicate CREATE POLICY |

## Destructive/Irreversible
- **None.** Purely additive. Seeds are irreversible only in the sense that re-running won't remove existing data, but won't add duplicates either.

## Known Security Defects
- **None** (secure baseline migration)

## Safe for Fresh Staging
- ✅ YES

## Critical Notes
1. This is the **foundation migration**. All subsequent migrations (2-7, M1, M2, M2b) depend on `public.villages` existing.
2. Seed data villages (`shirur-rural`, `ralegan-siddhi`, `hiware-bazar`) are the only pre-existing demo data.
3. `ON CONFLICT (id) DO NOTHING` means re-running is safe for data, but policies will fail.

## Audit Verification Queries (READ-ONLY)
```sql
-- Verify tables exist
SELECT to_regclass('public.villages') IS NOT NULL AS villages_exists;
SELECT to_regclass('public.wards') IS NOT NULL AS wards_exists;

-- Verify RLS policies
SELECT polname, cmd, usng::text FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('villages', 'wards') ORDER BY polname;
```

---

## Audit Checklist (Per-Migration Pre-Flight)
- [ ] Target staging project: `qzthsumimxdcgssywdoj` (confirmed)
- [ ] Prior migrations (none for M1) verified
- [ ] No live traffic on staging
- [ ] Explicit approval obtained
- [ ] pg_dump backup of staging taken (procedure; not executed without verified credentials)
- [ ] Environment files inspected (no unexpected credentials)
- [ ] Rollback plan documented (DROP TABLE villages, wards if needed)