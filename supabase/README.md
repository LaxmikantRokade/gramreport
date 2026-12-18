# GramReport Supabase Backend Architecture & Migration Guide

This directory contains the production database migrations, Row Level Security (RLS) policies, and private photo storage specifications for **GramReport**.

---

## 1. Migration Sequence (`supabase/migrations/`)

Apply migrations in chronological order, one file at a time. Do **not** run the consolidated [`schema.sql`](./schema.sql) as a bootstrap: it is a reference only and lacks migration 7 grants and the M1 objects.

| Migration File | Description | Key Tables & Objects |
| :--- | :--- | :--- |
| `20261110000001_villages_and_wards.sql` | Villages and ward boundaries with seed data | `public.villages`, `public.wards` |
| `20261110000002_residents_and_staff.sql` | User profiles, role-gated staff, security helper functions, audit logs | `public.residents`, `public.staff_users`, `public.staff_audit_logs`, `public.ward_audit_logs`, `is_staff()`, `is_panchayat_admin()`, `is_water_manager()` |
| `20261110000003_complaints_and_events.sql` | Complaints with idempotency key, status events, public progress notes, private internal notes | `public.complaints`, `public.complaint_status_events`, `public.complaint_public_updates`, `public.complaint_internal_notes` |
| `20261110000004_water_schedules_and_updates.sql` | Water supply schedules, schedule audits, ward-wise village updates | `public.water_schedules`, `public.water_schedule_audits`, `public.village_updates` |
| `20261110000005_storage_and_attachments.sql` | Private photo storage bucket and attachment metadata | `public.complaint_attachments`, `storage.buckets ('complaint-photos')`, storage RLS |
| `20261110000006_village_management.sql` | Village activation and admin audit logs | `public.village_audit_logs`, `villages.is_active` |
| `20261110000007_grant_public_access.sql` | PostgREST schema/table/function grants (RLS still applies) | `anon`, `authenticated` grants and default privileges |
| `20261111000001_m1_secure_tracking_tokens.sql` | Server-authoritative 128-bit tracking tokens and complaint IDs | `generate_tracking_token()`, `next_complaint_id()`, M1 triggers |
| `20261112000001_m2_public_tracking.sql` | **Privacy fix:** removes anonymous complaint reads; adds token-scoped RPCs and rate limiting | `get_public_complaint(text)`, `get_public_timeline(text)`, `private.public_tracking_rate_limit` |
| `20261112000002_m2b_guest_submission.sql` | **Guest intake:** service-role-only atomic creation, submission rate limit, Edge Function support | `create_guest_complaint(...)`, `consume_public_submission_attempt(text)`, `private.public_submission_rate_limit` |

> **M1, M2 and M2b are not part of the 1–7 bootstrap.** Apply them only after
> the bootstrap Go/No-Go, with separate approval, in this order:
> 1–7 → M1 → M1b (`legacy_tokens = 0`) → M2 → M2b. See
> [`verification/M2_PUBLIC_TRACKING_DESIGN.md`](verification/M2_PUBLIC_TRACKING_DESIGN.md)
> and [`verification/M2B_GUEST_SUBMISSION_DESIGN.md`](verification/M2B_GUEST_SUBMISSION_DESIGN.md).

---

## 2. Row Level Security (RLS) Access Matrix

| Role | Profile | Complaints | Internal Staff Notes | Water Schedules | Staff & Ward Admin |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Resident** | View & update own profile | View own complaints (`auth.uid()`); submit new | **DENIED** (Never exposed) | Read published schedules | **DENIED** |
| **Guest / Anonymous** | None | **No direct table access.** Track only through `get_public_complaint(token)` / `get_public_timeline(token)` | **DENIED** | Read published schedules & updates | **DENIED** |
| **Panchayat Staff** | View resident directory in village | View & update complaints in village | Full read/write | Read published schedules | **DENIED** |
| **Water Manager** | View resident directory in village | View complaints | Read/write in village | Full create, reschedule, cancel | **DENIED** |
| **Panchayat Admin** | Full management in village | Full management | Full read/write | Full management | Create/edit staff, reset passcodes, manage wards, audit logs |

> The matrix above is the **target after M2**. Before M2, the anonymous
> complaints policy is `USING (tracking_token IS NOT NULL)` and therefore
> exposes every complaint. Do not enable live traffic before M2 is applied.

### 2A. Public tracking API (M2)

The tracking token is the only public credential. It is a 128-bit value
formatted as `TRK-<32 lowercase hex>` and is sent in the RPC **body**, never
in a URL query string.

```ts
// One complaint
const { data: complaint, error } = await supabase.rpc('get_public_complaint', {
  p_token: token,
});

// Public timeline: public status events + public progress updates
const { data: timeline } = await supabase.rpc('get_public_timeline', {
  p_token: token,
});
```

- Invalid, unknown or legacy tokens return an empty result, not a different
  error, so the endpoint cannot be used as a token oracle.
- Both RPCs are limited to **60 requests per minute per client key**. The
  limiter stores only a SHA-256 hash of the client IP and a one-minute
  counter in `private.public_tracking_rate_limit`.
- The RPCs return **no** reporter name/phone, auth UID, coordinates, photo
  paths, internal notes or staff IDs.
- `#GR######` complaint IDs are not accepted by the public RPC. They remain
  available only to the owning resident or village staff through normal RLS.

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

> **Do not run `supabase db push` in this repository.**
> The migrations directory contains M1, M2 and M2b
> (`20261111000001_m1_secure_tracking_tokens.sql`,
> `20261112000001_m2_public_tracking.sql`,
> `20261112000002_m2b_guest_submission.sql`). `db push` would apply 1–7 **and**
> all three hardening migrations in one shot. Each needs separate explicit
> approval plus its own pre/post verification. Apply migrations one file at
> a time instead.

> **Do not bootstrap from `supabase/schema.sql`.**
> It is a consolidated reference only: it has no migration 7 `GRANT` /
> default-privilege statements and no M1 objects, so a database created
> from it will return PostgREST permission errors.

### Option A — SQL Editor, one file at a time (recommended)
1. Open the intended project's SQL Editor (staging:
   `qzthsumimxdcgssywdoj`) and confirm the project name/ref first.
2. Apply these files **in order**, one file per run, wrapping each in
   `begin; … commit;`:
   * `20261110000001_villages_and_wards.sql`
   * `20261110000002_residents_and_staff.sql`
   * `20261110000003_complaints_and_events.sql`
   * `20261110000004_water_schedules_and_updates.sql`
   * `20261110000005_storage_and_attachments.sql`
   * `20261110000006_village_management.sql`
   * `20261110000007_grant_public_access.sql`

   **Stop here.** M1, M2 and M2b are separate, approval-gated steps:
   * M1: `20261111000001_m1_secure_tracking_tokens.sql`
   * M1b: prove `legacy_tokens = 0`
   * M2: `20261112000001_m2_public_tracking.sql`
   * M2b: `20261112000002_m2b_guest_submission.sql` (then deploy the
     `submit-guest-complaint` Edge Function)
3. Verify after each file with
   [`verification/STAGING_BOOTSTRAP_RUNBOOK.md`](verification/STAGING_BOOTSTRAP_RUNBOOK.md).
4. Check **Database → Tables** to confirm **15** tables (not 12) and that
   RLS is enabled on all of them.
5. Check **Storage → Buckets** to confirm `complaint-photos` exists with
   `Private` visibility.

### Option B — CLI, one file at a time
```bash
# The CLI link metadata must already point at staging
cat supabase/.temp/project-ref        # expected: qzthsumimxdcgssywdoj

# Apply exactly one file per transaction (requires psql)
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -1 \
  -f supabase/migrations/20261110000001_villages_and_wards.sql
# … repeat through 20261110000007, verifying after each file
```

Never run `db push`, `db reset`, or the seed step against staging.

---

## 6. Connecting the Frontend App

1. Create a **mode-specific** env file (all are gitignored):
   * `.env.development.local` for `npm run dev`
   * `.env.staging.local` for `npm run build:staging`
   * `.env.production.local` for `npm run build:production`

   Do not use a shared `.env.local`; it is loaded in every mode and is the
   easiest way to point staging at production.
2. Populate the public values (never secrets):
   ```env
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
3. Validate the target, then run the dev server or build:
   ```bash
   npm run env:check:staging   # or development / production
   npm run dev                 # or npm run build:staging
   ```

   See [`../STAGING_CONFIGURATION.md`](../STAGING_CONFIGURATION.md) for the
   full environment setup and guard behaviour.
4. The top header will automatically reflect:
   * **🟢 Supabase Live**: Real Supabase backend active with RLS.
   * **🟡 Local Demo Mode**: Fallback mode if credentials are omitted.
