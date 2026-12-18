# Migration 7 Safety Audit: `20261110000007_grant_public_access.sql`

## Audit Status: ✅ STATIC INSPECTION ONLY
**No database contact.** No SQL executed. No schema modifications.

## File Information
- **Path:** `supabase/migrations/20261110000007_grant_public_access.sql`
- **Lines:** 11
- **Created:** 2026-11-10
- **Audit Date:** 2026-11-26

## Purpose
Give PostgREST roles schema/table/sequence/function access; RLS still enforces row access.

## Objects Created/Modified
| Object | Type | Details |
|---|---|---|
| Schema `public` | MODIFIED | `GRANT USAGE ON SCHEMA public TO anon, authenticated;` |
| All tables | MODIFIED | `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;` |
| All sequences | MODIFIED | `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;` |
| All functions | MODIFIED | `GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;` |
| Default privileges | MODIFIED | ALTER DEFAULT PRIVILEGES repeat grants for future objects |

## RLS
- **None** — grants are at schema/table level; RLS still enforces row-level access independently

## Idempotency
- **YES** — `GRANT` is idempotent. `GRANT IF NOT EXISTS` pattern effectively.
- Safe to re-run without side effects.

## Destructive/Irreversible
- **No data change.** Grants are reversible via REVOKE.
- `DELETE` is granted but no DELETE policies exist, so RLS denies deletes.

## Security Notes
- **Broad by design.** `DELETE` is granted but no DELETE policies exist, so RLS denies deletes.
- **Future risk:** Default `EXECUTE` on functions means every new function created by the migration role becomes callable by `anon` unless explicitly revoked.
- M1 correctly revokes its own functions after creation.
- After this migration, PostgREST can query tables, but RLS still enforces row-level access per existing policies.

## Dependencies
- **Must run after migrations 1–6** — all tables and functions must exist first
- No other dependencies

## Safe for Fresh Staging
- ✅ YES, but **only after migrations 1–6** are applied

## Critical Notes
1. **This is the final bootstrap step.** After migration 7, PostgREST roles (`anon`, `authenticated`) can query tables, but RLS still enforces row-level access per the policies created in migrations 3-6.
2. `schema.sql` contains **no grants at all**, so a database created only from `schema.sql` will return permission errors through PostgREST. **Do not bootstrap staging from `schema.sql`.**
3. After migration 7, the next steps are M1 (secure tracking tokens), M1b (legacy token gate), M2 (public tracking privacy fix), M2b (guest submission).

## Audit Verification Queries (READ-ONLY)
```sql
-- Verify PostgREST access for anon (migration 7)
SELECT has_table_privilege('anon', 'public.complaints', 'SELECT') AS anon_can_select_complaints;
SELECT has_table_privilege('anon', 'public.villages') AS anon_can_select_villages;
SELECT has_table_privilege('anon', 'public.residents') AS anon_can_select_residents;

-- Verify grants on schema
SELECT grantee, privilege FROM information_schema.role_table_grants WHERE table_name = 'complaints' AND grantee = 'anon';

-- Verify default privileges are set
SELECT default_privilege FROM information_schema.schema_whereoles WHERE table_schema = 'public' LIMIT 1;
```