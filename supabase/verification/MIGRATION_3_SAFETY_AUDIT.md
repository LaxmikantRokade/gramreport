# Migration 3 Safety Audit: `20261110000003_complaints_and_events.sql`

## Audit Status: ✅ STATIC INSPECTION ONLY
**No database contact.** No SQL executed. No schema modifications.

## File Information
- **Path:** `supabase/migrations/20261110000003_complaints_and_events.sql`
- **Lines:** 139
- **Created:** 2026-11-10
- **Audit Date:** 2026-11-26

## Purpose
Complaints, status timeline, public progress updates, staff-only internal notes.

## Objects Created
| Object | Type | Details |
|---|---|---|
| `public.complaints` | TABLE | 32VARCHAR PRIMARY KEY, tracking_token UNIQUE, reporter_auth_uid FK, 7 indexes |
| `public.complaint_status_events` | TABLE | UUID PK, FK to complaints, event_type, actor_role, is_public, timestamp |
| `public.complaint_public_updates` | TABLE | UUID PK, FK to complaints, author_name, message, timestamp |
| `public.complaint_internal_notes` | TABLE | UUID PK, FK to complaints, author_staff_id, note, timestamp |

## RLS Policies (11 policies across 4 tables)
### Complaints (5 policies)
1. `"Residents can view their own complaints"` — `USING (reporter_auth_uid = auth.uid())`
2. **"Anyone can view complaint status by exact tracking token"** — `USING (tracking_token IS NOT NULL)` ⚠️ **LEAK: returns ALL complaints to any anon**
3. `"Staff can view complaints in their village"` — `USING (public.is_staff(village_id))`
4. `"Authenticated users can submit complaints"` — `FOR INSERT WITH CHECK (reporter_auth_uid = auth.uid() OR auth.uid() IS NOT NULL)`
5. `"Staff can update complaints in their village"` — `FOR UPDATE USING (public.is_staff(village_id))`

### Status Events (3 policies)
6. **"Public status events are readable"** — `USING (is_public = TRUE)` ⚠️ **LEAK: all public events visible**
7. **"Staff can view all status events"** — `USING (public.is_staff())`
8. **"Staff and system can insert status events"** — `WITH CHECK (public.is_staff() OR auth.uid() IS NOT NULL)` ⚠️ **Allows any authenticated user**

### Public Updates (2 policies)
9. **"Public updates are readable by everyone"** — `USING (TRUE)` ⚠️ **LEAK: ALL updates visible to any anon**
10. `"Staff can insert public updates"` — `WITH CHECK (public.is_staff())`

### Internal Notes (1 policy)
11. **"Internal notes are accessible exclusively to authorized staff"** — `FOR ALL USING (public.is_staff())`

## Dependencies
- **Migration 1:** `public.villages` (villages FK)
- **Migration 2:** `public.is_staff()`, `is_panchayat_admin()`, `is_water_manager()` (function FK)
- **Auth:** `auth.users`, `auth.uid()`

## Idempotency
- **Policies are NOT idempotent** — Second run fails on duplicate CREATE POLICY
- Tables/indexes are idempotent (IF NOT EXISTS)

## Destructive/Irreversible
- **None.**

## Known Security Defects (EXISTING, SCHEDULED FOR M2/M3/M4)
1. `"Anyone can view complaint status by exact tracking token"` → returns ALL complaints to any anon holding the anon key
2. `"Public updates are readable by everyone"` → all updates visible to any anon
3. `"Staff and system can insert status events"` → any authenticated user can insert status events
4. Staff UPDATE has no immutable-column guard
5. `complaint_internal_notes FOR ALL` relies on `is_staff()` — no resident proof against access

## Safe for Fresh Staging
- ✅ YES, but the leak remains until M2 is applied

## Critical Notes
1. **Creates `public.complaints` table** — the most important table in the schema; without this, no complaints can be stored
2. This migration + M2 together close the major privacy leaks (anon table-level SELECT)
3. The leaky policies (`tracking_token IS NOT NULL`, `USING (TRUE)`) are intentionally designed into migration 3 and explicitly removed by M2
4. No seed data — all tables empty until complaints are created via the app

## Audit Verification Queries (READ-ONLY)
```sql
-- Verify complaints table (CRITICAL - this is what verify_m2_schema.sql expects)
SELECT to_regclass('public.complaints') IS NOT NULL AS complaints_exists;

-- Verify all 4 complaint-related tables
SELECT to_regclass('public.complaint_status_events') IS NOT NULL AS events_exists;
SELECT to_regclass('public.complaint_public_updates') IS NOT NULL AS updates_exists;
SELECT to_regclass('public.complaint_internal_notes') IS NOT NULL AS notes_exists;

-- Verify RLS on complaints
SELECT relname, relrowsecurity FROM pg_class WHERE relname = 'complaints';

-- Verify leaky policies exist (will be removed by M2)
SELECT polname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'complaints' AND usng ilike '%tracking_token%';
SELECT polname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'complaint_public_updates' AND usng = 'true';
```