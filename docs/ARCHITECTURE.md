# GramReport Architecture

GramReport is a responsive React + TypeScript single-page application paired with either an explicit local Demo storage engine (`VITE_DATA_SOURCE=demo`) or a hardened Supabase backend (`VITE_DATA_SOURCE=supabase`).

## High-Level System Architecture

```mermaid
flowchart LR
  User["Citizen / Staff / Admin Browser"] --> UI["React 19 + Vite + Tailwind UI"]
  UI --> ClientCfg["supabaseClient.ts (Explicit VITE_DATA_SOURCE Guard)"]
  ClientCfg -- "demo" --> DemoStore["storage.ts (localStorage + Offline Queue)"]
  ClientCfg -- "supabase" --> LiveAdapters["complaintAdapters.ts & supabaseService.ts"]

  LiveAdapters -- "JWT + RLS Reads/Writes" --> PostgREST["Supabase PostgREST & PostgreSQL 17"]
  LiveAdapters -- "TRK- Hash Lookup RPC" --> RPC["get_public_complaint / get_public_timeline"]
  LiveAdapters -- "Signed Upload / Signed Read" --> Storage["Private Bucket: complaint-photos"]
  LiveAdapters -- "Guest Submit / Admin Provision / Profile Edit" --> Edge["Supabase Edge Functions"]
  Edge --> ServiceRole["Service Role Auth + DB + Audit Logs"]
```

## 1. Frontend Layer (`src/`)

- **Bootstrap & Guards (`src/App.tsx`):** Coordinates `currentRole` (`resident` vs `staff`), `currentTab` navigation guards, connectivity monitoring (`Online` / `Offline` sync notifications), strict live hydration, and immediate session/complaint cache clearing on sign-out.
- **Role-Segmented UI (`src/components/`):**
  - `resident/`: `ResidentHome`, `NewComplaintForm`, `TrackComplaint`, `ComplaintConfirmation`, `HeroUpdatesSection`, `VillageUpdatesPage`, `AnnouncementsView`, `ResidentProfile`.
  - `auth/`: `LoginPortal` with separate Resident and Staff entry paths (no public staff signup or role escalation).
  - `staff/`: `StaffDashboard`, `StaffComplaintDetail` (status updates, department assignment, public updates, confidential internal notes), `StaffAnnouncements`, `StaffPasscodeCard` (mandatory temporary passcode rotation).
  - `water/`: `WaterManagerDashboard`, `CreateEditWaterSchedule`.
  - `admin/`: `StaffManagement`, `WardManagement`, `VillageManagement`.
  - `common/` & `shared/`: `Header`, `BottomNav`, `ErrorBoundary`, `OfflineNoticeBar`, `VillageSelectorModal`, `RoleSwitcherModal`, `Badge`.
- **Internationalization (`src/i18n/translations.ts`):** Complete `330`-key parity across **Marathi (`mr`)**, **Hindi (`hi`)**, and **English (`en`)** with `Noto Sans Devanagari` + `Plus Jakarta Sans`.

## 2. Explicit Data Source & Adapter Layer (`src/services/`)

- **`supabaseClient.ts`:** Defaults safely to `demo` when unconfigured, rejects `service_role` or `sb_secret_*` keys if misconfigured into browser env vars, and fails closed (`supabase_unconfigured` / `invalid_config`) rather than silently falling back to demo fixtures when `VITE_DATA_SOURCE=supabase`.
- **`complaintAdapters.ts`:** Decouples `NewComplaintForm` and `TrackComplaint` from backend transport details, translating missing endpoints or throttles into typed `NOT_CONFIGURED` or `RATE_LIMITED` states.
- **`storage.ts`:** Manages local demo state, user preferences, and the resilient offline complaint queue (`syncOfflineQueueAsync`), enforcing stable idempotency keys (`IDEM-...`) and keeping drafts saved on-device until server confirmation replaces them with server-returned `#GR...` IDs.
- **`supabaseService.ts`:** Handles Supabase Auth login, RLS-protected queries, signed photo URLs (`3600s`), `TRK-` tracking normalization, and authenticated calls to the Edge Functions.

## 3. Database, Storage & Edge Functions (`supabase/`)

- **Database (`supabase/migrations/`):** PostgreSQL 17 with Row Level Security enabled across all exposed tables, immutable audit triggers (`M5`), hashed public tracking tokens (`M1`), and `SECURITY DEFINER` RPCs (`get_public_complaint`, `get_public_timeline`, `staff_users` role helpers).
- **Private Storage (`complaint-photos`):** Rejects anonymous/public object reads (`400`/denied); authenticated staff and owning residents obtain short-lived signed URLs (`createSignedUrl(..., 3600)`).
- **Edge Functions (`supabase/functions/`):**
  - `submit-guest-complaint`: Validates payload, checks village/ward existence, hashes client IP with `PUBLIC_SUBMISSION_PEPPER` (`5` submissions / `10 min`), validates photo size (`<= 2 MB`), and writes complaint + attachment atomically.
  - `admin-staff-provisioning`: Confirms caller JWT belongs to an active `panchayat_admin` in the target `village_id`, provisions Auth + `staff_users` (`GP-S-00xxx`), returns one-time temporary passcode once, enforces role/status rules, and logs append-only `staff_audit_logs`.
  - `update-profile`: Rejects privilege/immutable fields (`403 FORBIDDEN_FIELD`), verifies active ward in caller's village (`422`), updates allowed resident fields, or rotates staff passcodes after verifying the current passcode.

## 4. Hosting & Security Headers (`vercel.json`)

- Deployed to Vercel with SPA rewrite (`/(.*) -> /index.html`), strict security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`), and `.vercelignore` excluding local secret files, `.opencode`, and internal verification reports.
