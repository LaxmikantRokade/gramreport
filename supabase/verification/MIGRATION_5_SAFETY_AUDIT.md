# Migration 5 Safety Audit: `20261110000005_storage_and_attachments.sql`

## Audit Status: ✅ STATIC INSPECTION ONLY
**No database contact.** No SQL executed. No schema modifications.

## File Information
- **Path:** `supabase/migrations/20261110000005_storage_and_attachments.sql`
- **Lines:** 105
- **Created:** 2026-11-10
- **Audit Date:** 2026-11-26

## Purpose
Private `complaint-photos` bucket, attachment metadata, storage RLS.

## Objects Created
| Object | Type | Details |
|---|---|---|
| `public.complaint_attachments` | TABLE | UUID PK, FK to complaints, constraints on mime_type (5 allowed) and size (5MB max), 2 indexes |
| `storage.buckets` row | ROW | `complaint-photos`, private (`public = FALSE`), 5 MB limit, 5 MIME types |

## Constraints on `complaint_attachments`
- `valid_image_mime` CHECK: `mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif')`
- `valid_image_size` CHECK: `file_size_bytes <= 5242880` (5 MB)

## RLS Policies (7 policies total)
### On `complaint_attachments` (3 policies)
1. `"Residents can view attachments of their own complaints"` — `USING (uploader_auth_uid = auth.uid() OR EXISTS(...reporter_auth_uid match))`
2. `"Staff can view attachments in their village"` — `USING (EXISTS(staff_users join complaints village match))`
3. `"Authenticated users can insert attachments"` — `FOR INSERT WITH CHECK (auth.uid() IS NOT NULL)`

### On `storage.objects` (4 policies)
16. `"Residents can upload photos into their own folder"` — `TO authenticated, WITH CHECK (bucket_id = 'complaint-photos' AND foldername(name)[1] = auth.uid())`
17. `"Residents can read their own uploaded photos"` — `TO authenticated USING (bucket_id = 'complaint-photos' AND foldername(name)[1] = auth.uid())`
18. `"Authorized staff can read complaint photos"` — `TO authenticated USING (bucket_id = 'complaint-photos' AND EXISTS(staff_users match))`
19. `"Staff can upload resolution proof photos"` — `TO authenticated WITH CHECK (bucket_id = 'complaint-photos' AND EXISTS(staff_users match))`

## Dependencies
- **Migration 2:** `public.staff_users` (staff FK for village-scoped policy)
- **Migration 3:** `public.complaints` (complaint FK)
- **Supabase only:** `storage.buckets`, `storage.objects`, `storage.foldername()` — Supabase extensions
- **NOT valid** on plain PostgreSQL (would fail)

## Idempotency
- **Bucket upsert is idempotent** — `ON CONFLICT (id) DO UPDATE SET public = FALSE, ...`
- **Policies are NOT idempotent** — Second run fails on duplicate CREATE POLICY

## Destructive/Irreversible
- Bucket insert forces `public = FALSE` via `ON CONFLICT DO UPDATE` — on fresh project it only inserts (no data loss)
- Policy changes are reversible via REVOKE

## Missing Prerequisites
- **Supabase only:** This migration fails on plain PostgreSQL
- Requires `storage.buckets`, `storage.objects`, `storage.foldername()` extension objects

## Safe for Fresh Staging
- ✅ YES on Supabase

## Critical Notes
1. **Supabase-specific migration** — contains `INSERT INTO storage.buckets`, `ALTER TABLE ... ON storage.objects` which rely on Supabase's storage schema/functions
2. Bucket is created with `public = FALSE` and 5 MB limit, 5 allowed MIME types
3. Attachment metadata constraints enforce valid image MIME types and max 5MB size at DB level
4. Staff can read ANY photo in the bucket (village scoping not implemented at storage level — known issue)
5. The `storage.foldername()` function extracts the first path segment — used to scope uploads to `/{auth.uid}/`

## Audit Verification Queries (READ-ONLY)
```sql
-- Verify attachment metadata table
SELECT to_regclass('public.complaint_attachments') IS NOT NULL AS attachments_exists;

-- Verify constraints exist
SELECT constraint_name, constraint_type FROM information_schema.table_constraints WHERE table_name = 'complaint_attachments';

-- Verify bucket row (Supabase only)
SELECT id, name, public, file_size_limit, allowed_mime_types FROM storage.buckets WHERE id = 'complaint-photos';

-- Verify RLS on attachments
SELECT relname, relrowsecurity FROM pg_class WHERE relname = 'complaint_attachments';

-- Verify policies on attachments
SELECT polname, cmd, roles::text, qual::text FROM pg_policies WHERE schemaname = 'public' AND tablename = 'complaint_attachments' ORDER BY polname;
```