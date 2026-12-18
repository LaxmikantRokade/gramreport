# Supabase Setup & Migration Guide

This guide summarizes how to provision a clean Supabase backend for **GramReport** using the checked-in SQL migrations and Edge Functions. See also [`supabase/README.md`](../supabase/README.md).

## 1. Environment Isolation

Two separate Supabase projects exist in the project's lifecycle:

| Environment | Project Reference | Purpose |
|---|---|---|
| **Staging** | `qzthsumimxdcgssywdoj` | Authorized integration & QA environment (`11/11` migrations & `3` Edge Functions active) |
| **Production** | `ejpebuuingchdmffcpfn` | Protected target — must never be modified without explicit backup/restore & deployment approval |

## 2. Ordered Database Migrations (`supabase/migrations/`)

Apply migrations sequentially in timestamp order (`1` through `11`). Do **not** execute `supabase/schema.sql` to bootstrap a database because it lacks post-7 grants and M1–M5 objects.

1. `20261110000001_villages_and_wards.sql` — `villages`, `wards`, seed villages/wards, read RLS.
2. `20261110000002_residents_and_staff.sql` — `residents`, `staff_users`, audit logs, `is_staff()`, `is_panchayat_admin()`, `is_water_manager()`.
3. `20261110000003_complaints_and_events.sql` — `complaints`, status events, public updates, confidential internal notes.
4. `20261110000004_water_schedules_and_updates.sql` — `water_schedules`, schedule audits, `village_updates`.
5. `20261110000005_storage_and_attachments.sql` — `complaint_attachments` table and private `complaint-photos` bucket policies.
6. `20261110000006_village_management.sql` — `villages.is_active` and `village_audit_logs`.
7. `20261110000007_grant_public_access.sql` — PostgREST schema/table/function grants paired with RLS.
8. `20261111000001_m1_secure_tracking_tokens.sql` — Cryptographic `tracking_token_hash` & server-side tracking token storage.
9. `20261112000001_m2_public_tracking.sql` — Sanitized `get_public_complaint(p_token)` & `get_public_timeline(p_token)` RPCs.
10. `20261112000002_m2b_guest_submission.sql` — `submission_rate_limits` and rate-limited server guest intake constraints.
11. `20261112000003_m5_security_hardening.sql` — Immutable resident/complaint column triggers, `REVOKE`/`GRANT` tightening, cross-village staff containment, and storage path scoping.

Verification SQL scripts are stored in `supabase/verification/` (`02_m1_post.sql`, `04_m2_post.sql`, `06_m2b_post.sql`, `07_m5_post.sql`, `verify_m2_schema.sql`).

## 3. Edge Functions & Secrets (`supabase/functions/`)

Set required server secrets cleanly on the target project (`--remote=<project-ref>`):

```bash
npx supabase secrets set --remote=<project-ref> --yes \
  PUBLIC_SUBMISSION_PEPPER='<generated-32-byte-secret>' \
  ALLOWED_ORIGINS='http://localhost:5173,https://your-app-origin.example'
```

Deploy all three functions with JWT verification **enabled** (never pass `--no-verify-jwt`):

```bash
npx supabase functions deploy submit-guest-complaint --remote=<project-ref>
npx supabase functions deploy admin-staff-provisioning --remote=<project-ref>
npx supabase functions deploy update-profile --remote=<project-ref>
```

## 4. Phone OTP / SMS Gateway Status

`supabase/config.toml` currently has `[auth.sms] enabled = false` and `enable_confirmations = false`. Without a commercial SMS provider and India DLT template approval, live resident OTP signup and recovery stay honestly labeled as unavailable/demo-only in the UI. To enable live OTP later:
1. Provision a supported SMS provider (e.g., Twilio / MSG91 / Textlocal / Vonage) with DLT templates.
2. Configure Phone Auth provider credentials in Supabase Dashboard (`Authentication -> Providers -> Phone`).
3. Enable phone confirmation and re-run live OTP verification tests before shipping.
