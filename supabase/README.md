# GramReport Supabase Backend Architecture & Migration Guide

This directory contains the production database migrations, Row Level Security (RLS) policies, and private photo storage specifications for **GramReport**.

---

## 1. Migration Sequence (`supabase/migrations/`)

Apply migrations in chronological order, or run the consolidated [`schema.sql`](./schema.sql) in the Supabase SQL Editor.

| Migration File | Description | Key Tables & Objects |
| :--- | :--- | :--- |
| `20261110000001_villages_and_wards.sql` | Villages and ward boundaries with seed data | `public.villages`, `public.wards` |
| `20261110000002_residents_and_staff.sql` | User profiles, role-gated staff, security helper functions, audit logs | `public.residents`, `public.staff_users`, `public.staff_audit_logs`, `public.ward_audit_logs`, `is_staff()`, `is_panchayat_admin()`, `is_water_manager()` |
| `20261110000003_complaints_and_events.sql` | Complaints with idempotency key, status events, public progress notes, private internal notes | `public.complaints`, `public.complaint_status_events`, `public.complaint_public_updates`, `public.complaint_internal_notes` |
| `20261110000004_water_schedules_and_updates.sql` | Water supply schedules, schedule audits, ward-wise village updates | `public.water_schedules`, `public.water_schedule_audits`, `public.village_updates` |
| `20261110000005_storage_and_attachments.sql` | Private photo storage bucket and attachment metadata | `public.complaint_attachments`, `storage.buckets ('complaint-photos')`, storage RLS |

---

## 2. Row Level Security (RLS) Access Matrix

| Role | Profile | Complaints | Internal Staff Notes | Water Schedules | Staff & Ward Admin |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Resident** | View & update own profile | View own complaints (`auth.uid()`); submit new | **DENIED** (Never exposed) | Read published schedules | **DENIED** |
| **Guest / Anonymous** | None | View status by exact tracking token only | **DENIED** | Read published schedules & updates | **DENIED** |
| **Panchayat Staff** | View resident directory in village | View & update complaints in village | Full read/write | Read published schedules | **DENIED** |
| **Water Manager** | View resident directory in village | View complaints | Read/write in village | Full create, reschedule, cancel | **DENIED** |
| **Panchayat Admin** | Full management in village | Full management | Full read/write | Full management | Create/edit staff, reset passcodes, manage wards, audit logs |

---

## 3. Photo Storage & Privacy Guarantees

* **Private Bucket**: `complaint-photos` is created with `public = false`. Direct unauthenticated URLs are blocked.
* **MIME & Size Enforcement**: Only `image/jpeg`, `image/png`, `image/webp`, `image/heic`, `image/heif` up to 5 MB are accepted.
* **Short-Lived Signed URLs**: When a resident or authorized staff member loads a complaint, the frontend requests an ephemeral signed URL (valid for 3600 seconds) via `supabase.storage.from('complaint-photos').createSignedUrl(path, 3600)`.
* **Credential Isolation**: No service-role key or private storage secret is ever bundled in browser client code. All client requests use the public anon key governed by PostgreSQL RLS.

---

## 4. Offline Queue & Idempotency Guarantees

* When offline, complaints are queued locally in `localStorage` with a unique `idempotencyKey` (`client_submission_id`).
* On reconnection, `storage.syncOfflineQueueAsync()` submits each queued item using `client_submission_id`.
* The server checks for existing records with that key. If a previous attempt succeeded before network dropped, the server returns the existing record without duplicating.
* Drafts are **retained** until the server confirms receipt with a 200 OK.

---

## 5. Applying Migrations to Supabase

### Option A: Supabase CLI (Recommended)
```bash
# 1. Login and link your remote project
npx supabase login
npx supabase link --project-ref your-project-id

# 2. Push all migrations
npx supabase db push
```

### Option B: Supabase Dashboard
1. Open your Supabase Dashboard at `https://supabase.com/dashboard/project/<your-project-id>`.
2. Go to the **SQL Editor**.
3. Copy the contents of `supabase/schema.sql` and click **Run**.
4. Check **Database -> Tables** to confirm all 12 tables and RLS policies are enabled.
5. Check **Storage -> Buckets** to confirm `complaint-photos` is created with `Private` visibility.

---

## 6. Connecting the Frontend App

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Populate the actual credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```
3. Restart the dev server (`npm run dev`) or build (`npm run build`).
4. The top header will automatically reflect:
   * **🟢 Supabase Live**: Real Supabase backend active with RLS.
   * **🟡 Local Demo Mode**: Fallback mode if credentials are omitted.
