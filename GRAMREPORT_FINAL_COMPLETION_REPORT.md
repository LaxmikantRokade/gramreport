# 🌾 GramReport — Final Staging Launch & Release Readiness Report

## 1. Project Folder & Environment Identity
- **Project Folder:** `/Users/apple/Documents/🚀 Projects/🌾 GramReport`
- **Git Branch & Base Commit:** `main` (`06f360d`, all pre-existing user changes preserved)
- **Staging Supabase (Authorized & Live):** `qzthsumimxdcgssywdoj` (`GramReport Staging`, `ap-northeast-2`, PostgreSQL `17.11`)
- **Production Supabase (Strictly Untouched):** `ejpebuuingchdmffcpfn` — zero connections, zero queries, zero migrations, zero deploys.

---

## 2. Task Completion Matrix

| Phase / Workstream | Classification | Evidence & Notes |
|---|---|---|
| Baseline Backups (`pre` & `post`) & Isolated PG 17 Restores | **COMPLETED AND VERIFIED** | Encrypted `AES-256-GCM` archives in `/Users/apple/.gramreport-dr-backups/staging/` (`pre`: `3.54s`, `post`: `0.64s`) |
| Database Gateway SSL & CIDR Lockdown | **COMPLETED AND VERIFIED** | SSL enforcement `true`; `PGSSLMODE=disable` rejected; CIDR restricted to `<restricted-operator-cidr>/32` (`IPv6: []`) |
| Ordered Migrations `1–7`, `M1`, `M2`, `M2b`, `M5` | **COMPLETED AND VERIFIED** | `11 / 11` applied to `qzthsumimxdcgssywdoj`; all 5 post-verification SQL scripts passed (`EXIT=0`) |
| Edge Function `submit-guest-complaint` (`v2`, JWT enabled) | **COMPLETED AND VERIFIED** | Fail-closed CORS + `cf-connecting-ip` rate-limit fix; live `401`/`403`/`422`/`200`/idempotency/`429` verified |
| **Phase B:** Live Supabase Mode (`.env.staging.local`) | **COMPLETED AND VERIFIED** | `VITE_DATA_SOURCE=supabase` set cleanly in `.env.staging.local`; production env untouched; `env:check:staging` PASS |
| **Phase D (M3):** Admin Staff Provisioning | **COMPLETED AND VERIFIED** | `admin-staff-provisioning` (`v2`) deployed + `StaffManagement.tsx` wired + `staffProvisioning.test.ts` (`5/5`) + live matrix PASS |
| **Phase E (M4):** Resident & Staff Profile Edit | **COMPLETED AND VERIFIED** | `update-profile` (`v2`) deployed + `ResidentProfile.tsx` & `StaffPasscodeCard.tsx` wired + `profileUpdate.test.ts` (`4/4`) + live matrix PASS |
| **Phase C:** Real-Browser Live Staging QA | **COMPLETED AND VERIFIED** | Verified on both local `vite preview --mode staging` AND hosted Vercel Preview `https://gramreport-er0qwna0g-laxmikantrokades-projects.vercel.app` (`5/5` checklist groups PASS) |
| **Phase G & H:** UI/UX, i18n, Accessibility & QA Suite | **COMPLETED AND VERIFIED** | `tsc --noEmit` PASS; Vitest `15` files / `101/101` PASS; `npm audit --omit=dev` `0` vulns; `330/330/330` i18n parity |
| **Phase F:** Phone OTP Authentication (`Twilio`/`MSG91`) | **BLOCKED / REQUIRES USER ACTION** | Disabled (`[auth.sms] enabled = false`); honest UI fallback preserved; requires external SMS/DLT credentials & billing |
| **Phase A:** Vercel Demo Baseline + Staging Preview | **COMPLETED AND VERIFIED (HOSTED STAGING QA PASS)** | Demo baseline `https://gramreport.vercel.app` (`dpl_HghNGCNRJhHimfJfEzcyDD1PzPDQ`) live HTTP `200`; Staging Preview `https://gramreport-er0qwna0g-laxmikantrokades-projects.vercel.app` (`READY`), Staging `ALLOWED_ORIGINS` & `5/5` hosted browser QA PASS (protected by Vercel Authentication for authorized team sessions) |
| **Phase J:** Production Rollout (`ejpebuuingchdmffcpfn`) | **NOT STARTED / REQUIRES USER APPROVAL** | Production readiness checklist prepared below; production Supabase & live prod app remain untouched |

---

## 3. Vercel Deployments, Edge CORS & Production Safety Statement (Phase A)

### A. Initial Demo Mode Baseline (Single Authorized `--prod` Deployment)
- **Vercel Project & Team:** `gramreport` (`prj_e19QYVQug0ZKOUZxqrEqlPjjvYW8`) under `laxmikantrokades-projects` (`team_3CCu0NAwOLjD2zDjCaaboOes`, Hobby plan)
- **Deployment ID:** `dpl_HghNGCNRJhHimfJfEzcyDD1PzPDQ` (`target: "production"`, `readyState: "READY"`)
- **Deployment URL:** `https://gramreport-mxdmjhooc-laxmikantrokades-projects.vercel.app`
- **Production Alias:** `https://gramreport.vercel.app`
- **Environment Isolation:** Vercel Production environment has **0 environment variables** (`ZERO_PRODUCTION_ENV_VARS: OK`); built explicitly with `VITE_DATA_SOURCE=demo`.
- **Bundle & Live HTTP Verification:**
  - HTTP `200` on `https://gramreport.vercel.app/`, title `GramReport - ग्राम तक्रार निवारण प्रणाली`.
  - Built JS asset (`/assets/index-BmLMM18E.js`) verified to contain **0** `ejpebuuingchdmffcpfn`, **0** `qzthsumimxdcgssywdoj`, **0** `sb_secret_`, and **0** `sb_publishable_` strings (`PROD_DEMO_BASELINE_ZERO_CREDENTIALS_VERIFIED`).
  - Live browser check (`f8feaa4f-1491-436f-9582-dceff104ca3b`) verified Demo Mode UI indicators (`Local Demo Mode`, `GR-U-000108`, `Sample Demo Record`), Marathi/English switch, `Account` / `Track` / `Updates` / `Home` navigation, **0** `*.supabase.co` network requests, and **0** JS console errors. (Note: sample `#GR250398` external Unsplash thumbnail `images.unsplash.com/photo-1541888946425-d0fbb186f5f7` logged `net::ERR_BLOCKED_BY_ORB`.)

### B. Hosted Staging Preview (`--environment preview`, Staging Supabase `qzthsumimxdcgssywdoj`)
- **Latest Staging Preview URL:** `https://gramreport-er0qwna0g-laxmikantrokades-projects.vercel.app` (`target: "preview"`, `readyState: "READY"`; supersedes earlier Preview `dpl_DFsZNjQdkdrNxeSMQNeWeWSbEHX6` after deploying hosted QA bug fixes)
- **Preview-Only Environment Variables Configured:** `VITE_SUPABASE_URL` (staging `qzthsumimxdcgssywdoj`), `VITE_SUPABASE_PUBLISHABLE_KEY` (staging publishable key), `VITE_DATA_SOURCE=supabase`, `VITE_SUPABASE_STORAGE_BUCKET=complaint-photos`. Zero Production variables and zero service-role secrets.
- **Upload & Bundle Security Checks:**
  - `.vercelignore` excludes `.env`, `.env.*` (`!.env.example`), `*.local`, `node_modules`, `dist`, `.opencode`, `supabase/verification`, and `*.md` (`!README.md`); upload manifest excludes `.env.local` / `.env.production.local` / `.env.staging.local`.
  - Built staging `dist/assets/*.js` verified to reference staging ref `qzthsumimxdcgssywdoj` with zero Production refs (`0`), zero full `sb_secret_*` tokens (`0`), and zero `"service_role"` literals (`0`).
- **Staging Edge Function CORS (`ALLOWED_ORIGINS`):**
  - Updated on `qzthsumimxdcgssywdoj` only (`http://localhost:5173`, `http://127.0.0.1:4173`, `http://localhost:4173`, `https://gramreport-9xh8x3ktu-laxmikantrokades-projects.vercel.app`, `https://gramreport-er0qwna0g-laxmikantrokades-projects.vercel.app`).
  - Preflight check across all 3 Edge Functions (`submit-guest-complaint`, `admin-staff-provisioning`, `update-profile`): Preview origin returned `204` with `Access-Control-Allow-Origin: https://gramreport-er0qwna0g-laxmikantrokades-projects.vercel.app`; disallowed origin `https://evil.example` returned `403` (`Access-Control-Allow-Origin: None`); unauthenticated `POST` returned `401`.

### C. Hosted Staging Browser QA Results (`https://gramreport-er0qwna0g-laxmikantrokades-projects.vercel.app`)
- **Status:** **PASS (`5/5` checklist groups verified after Vercel browser authentication; 0 JS console errors; all Supabase requests directed exclusively to `qzthsumimxdcgssywdoj.supabase.co`)**
  1. **Initial Load, Responsive & i18n (`mr`/`hi`/`en`):** `Supabase Live` active, Desktop (`1280x800` -> width `1274px`) and Mobile (`375x812` -> width `369px`) passed with `0` horizontal overflow, and `मराठी`/`हिन्दी`/`English` switching verified cleanly.
  2. **Resident Fix Verification & Privacy:** Signed in as `GR-U-990001` (`9999900001`), saved language change via `update-profile` (`200 OK`) and verified the save banner immediately rendered in Hindi (`"प्रोफ़ाइल सफलतापूर्वक अपडेट हो गई!"`), verified `#GR250446` showed `प्रगति पर` (`In Progress`) + `"QA public update"` with `"QA internal note - staff only"` absent from UI & network responses, and verified **Sign Out** immediately cleared `My Complaints` to `0` before reload.
  3. **Admin Reload Fix, Manage Staff Audit & Admin Views:** Signed in as `GP-S-90001`, reloaded page (`page.reload()`) and confirmed the app stayed on `Admin Controls` / `Complaint Queue (1)`, verified `GP-S-90002` + audit log entry in `Staff Audit Log (Append-Only)`, verified `Manage Wards`, `Manage Villages`, `Announcement Management`, and `Water Supply Management Desk` loaded without errors, and verified immediate state clearing on **Sign Out**.
  4. **Provisioned Staff Passcode Rotation & RBAC:** Signed in as `GP-S-90002` with temporary passcode, completed mandatory replacement via `StaffPasscodeCard` (`update-profile` `200 OK`), re-authenticated with the new passcode, verified internal note visibility for Staff, and verified `/#admin` route guard blocked non-Admin staff even across reloads.
  5. **Public Tracking (`TRK-307df97aa43355e6d7a65e8c226b387c`):** Verified signed-out public lookup displays `In Progress` and `"QA public update"` while `"QA internal note - staff only"` never appears. *(Browser file upload prompt for `qa-complaint.png` timed out waiting for user consent in the earlier pass; private `complaint-photos` bucket upload `200`, unauthenticated public GET `400` denial, and signed URL `200` retrieval were verified via authenticated Staging API checks, and all synthetic QA records were cleaned up afterward.)*

### D. Hosted Issues Fixed During This Cycle
1. **Immediate Logout State Clearing (`src/App.tsx`):** Cleared `complaints`, `selectedComplaintForDetail`, and `storage.replaceLiveComplaintsCache([])` immediately on Resident/Staff sign-out and in the signed-out visitor branch so private complaints never linger on screen until reload.
2. **Staff Reload Restoration (`src/App.tsx`):** Initialized `currentRole` and `currentTab` from `storage.getCurrentStaffSession()` when no resident session is active so page reload keeps authenticated Staff/Admin/Water Managers on their dashboard.
3. **Post-Save Profile Toast Language (`src/components/resident/ResidentProfile.tsx`):** Derived the profile save confirmation banner from the newly saved `preferredLanguage` rather than the pre-save `lang` render prop.

### D. Production Safety Statement
- **Production Supabase (`ejpebuuingchdmffcpfn`):** Completely untouched — zero connections, zero queries, zero schema/RLS changes, zero secrets read or modified, zero Edge Function deploys.
- **Vercel Production (`https://gramreport.vercel.app`):** Contains strictly the single authorized Demo Mode baseline (`dpl_HghNGCNRJhHimfJfEzcyDD1PzPDQ`) with `0` Vercel Production environment variables and `0` Supabase credentials or network requests. No further `--prod` deployments were executed.

---

## 4. Live Supabase Configuration Status (`qzthsumimxdcgssywdoj`) — Phase B
- **Env Guard Summary (`npm run env:check:staging`):**
  - Project ref `qzthsumimxdcgssywdoj` verified for staging (`production` check still targets `ejpebuuingchdmffcpfn` with `VITE_DATA_SOURCE=demo`).
  - Public key type: `sb_publishable_*` (zero `service_role` or `sb_secret_*` keys in `src/` or `dist/`).
  - `.env.staging.local`: `VITE_DATA_SOURCE=supabase` (live calls enabled, zero silent fallback to demo fixtures).
- **Deployed Staging Edge Functions (all `ACTIVE`, version `2`, JWT enabled):**
  - `submit-guest-complaint` (`M2b` public submission + photo upload + rate limiting)
  - `admin-staff-provisioning` (`M3` server-side staff provisioning, updates, status & temporary passcode reset)
  - `update-profile` (`M4` field-scoped resident profile update & authenticated staff passcode rotation)

---

## 5. Browser Testing Results (`http://localhost:4173/` -> Live Staging `qzthsumimxdcgssywdoj`) — Phase C
Real-browser E2E testing ran across three passes using ephemeral synthetic staging accounts (all QA complaints `#GR250443`–`#GR250445`, generated staff `GP-S-00043`, audit logs, and test auth users were verified and deleted afterward):

- **Landing, Villages, Wards, Schedules & Updates:** PASS (3 active villages loaded; active `shirur-rural` wards loaded from Supabase; Marathi/Hindi/English switch verified).
- **Guest Submission & `TRK-`/`trk-` Public Tracking:** PASS (resolved canonical token check bug in `supabaseService.getPublicComplaintByToken`; verified both uppercase `TRK-...` and lowercase `trk-...` execute `get_public_complaint` / `get_public_timeline` RPCs `200 OK` with timeline and zero PII/internal notes).
- **Resident Auth, M4 Profile Edit & Authenticated Submit:** PASS (login without demo shortcuts; edited Resident Name, active Ward & Preferred Language via `update-profile` `200 OK`; submitted `#GR250444`).
- **Staff Triage, Internal Notes & Dashboard Sync:** PASS (fixed `App.tsx` `refreshData()` / `storage.replaceLiveComplaintsCache()` bug so status `'in_progress'`, assigned department, internal note, and timeline persist across views without stale cache flash; fixed dark-gradient card heading contrast on `StaffDashboard` & `WaterManagerDashboard` and added direct `Sign Out` button to Water Desk).
- **M3 Staff Provisioning & M4 Mandatory Passcode Replacement:** PASS (Panchayat Admin provisioned `GP-S-00043` via `admin-staff-provisioning`, one-time temporary passcode displayed once, staff logged in, `StaffPasscodeCard` prompted mandatory replacement via `update-profile`, re-login with new passcode succeeded).
- **Offline Queue -> Online Sync & Deduplication:** PASS (queued `"Browser QA Offline Retry"` while `Offline` without claiming receipt; reconnected `Online`; synced once with idempotency key producing `#GR250445` with zero duplicates).
- **Mobile `375x812` Responsiveness & Security Guards:** PASS (fixed `Header.tsx` overflow so all header items stay within `<= 375px`; `"Sign In"` localized across `en`/`mr`/`hi`; staff/admin routes blocked when signed out).

---

## 6. M3 & M4 Implementation Summary (Phases D & E)
- **M3 (`supabase/functions/_shared/staffProvisioning.ts`, `supabase/functions/admin-staff-provisioning/index.ts`, `StaffManagement.tsx`):**
  - Verifies caller JWT before payload validation (`401` on invalid/anon token), checks `public.staff_users` (`is_active = true`, `role = 'panchayat_admin'` -> `403` for residents, regular staff, water managers), enforces `caller.village_id === requestedVillageId` (`403`), blocks self-deactivation/self-role-change (`403`), validates active village (`422`), rejects exact duplicate staff (`409`), creates Auth user via `auth.admin.createUser`, assigns next `GP-S-00xxx`, returns random 12-char `temporaryPasscode` once, rolls back Auth user on DB failure, and writes append-only `staff_audit_logs`.
- **M4 (`supabase/functions/_shared/profileUpdate.ts`, `supabase/functions/update-profile/index.ts`, `ResidentProfile.tsx`, `StaffPasscodeCard.tsx`):**
  - Verifies caller JWT (`401`), rejects any payload carrying immutable/privilege fields (`role`, `villageId`, `residentId`, `staffId`, `isVerified`, `isActive`, `phone`, `authUid`, `mustChangePasscode` -> `403 FORBIDDEN_FIELD`), verifies selected ward is active in caller's village (`422`), updates permitted resident fields (`name`, `ward`, `preferredLanguage`), and for staff passcode changes verifies `currentPasscode` against GoTrue before calling `auth.admin.updateUserById` and clearing `must_change_passcode = false` + logging audit entry.

---

## 7. Phone OTP Status & Provider Setup Requirements (Phase F)
- **Status:** **BLOCKED — EXTERNAL SMS CREDENTIALS & BILLING REQUIRED** (`[auth.sms] enabled = false`, `[auth.sms.twilio] enabled = false` in `supabase/config.toml`; zero SMS secrets configured on `qzthsumimxdcgssywdoj`; UI truthfully displays SMS OTP pending notice instead of simulating verification).
- **Supported Providers in Supabase Auth:** Twilio (`twilio` / `twilio_verify`), MessageBird (`messagebird`), Textlocal (`textlocal`), Vonage (`vonage`).
- **Required Configuration When Provider Is Authorized:**
  1. Provision commercial SMS account & sender ID / DLT registration (required in India for OTP SMS templates).
  2. In Supabase Dashboard -> Authentication -> Providers -> Phone: enable Phone provider, select provider (e.g., Twilio), configure `Account SID`, `Messaging Service SID`, `Auth Token` (`SUPABASE_AUTH_SMS_TWILIO_AUTH_TOKEN`), OTP expiry (`60–300s`), and rate limits.
  3. Enable phone confirmation (`enable_confirmations = true`) and remove test OTP bypasses before launch.
  4. Execute live OTP tests: request, SMS delivery, valid verify, invalid/expired rejection, resend cooldown, rate limit, session persistence, and phone-change flow in `ResidentProfile.tsx`.

---

## 8. Security Verification Summary
- **`service_role` / `sb_secret_` in frontend `src/` or built `dist/`:** Zero exposed secrets (present only as explicit client-side rejection guards in `supabaseClient.ts` and `scripts/check-env.mjs`).
- **`npm audit --omit=dev`:** `found 0 vulnerabilities` (`EXIT=0`).
- **Live DB/Edge Security Verified on `qzthsumimxdcgssywdoj`:**
  - `anon` table SELECT blocked on complaints, residents, staff, and internal notes (`401`/`403`).
  - M5 immutable column triggers block resident tampering with `is_verified`/`village_id`/`resident_id`/`phone`.
  - Cross-village Admin (`hiware-bazar`) blocked from reading or provisioning in `shirur-rural` (`0` rows / `403`).
  - All 3 Edge Functions enforce fail-closed CORS (`ALLOWED_ORIGINS`), JWT validation before input parsing, and zero hardcoded `'1234'` demo passcodes in live mode.

---

## 9. Automated Checks & Build Results (Latest Post-Edit Run)
- `npm run typecheck` (`tsc --noEmit`): **PASS** (`EXIT=0`)
- `npm test` (`vitest run`): **PASS** — **`15` test files passed, `101 / 101` tests passed**, `0` failed, `0` skipped (includes `AuthAndNavigation.test.tsx` `5/5`, `staffProvisioning.test.ts` `5/5`, `profileUpdate.test.ts` `4/4`, `publicTracking.test.ts` `8/8`)
- `npm run env:check:development` / `env:check:staging` / `env:check:production`: **PASS** (`EXIT=0`)
- `npm run build:staging`: **PASS** (`EXIT=0`)
- `src/i18n/translations.ts` key parity (`mr` / `hi` / `en`): **`330` / `330` / `330`** (`0` missing or extra keys)

---

## 10. Known Limitations & Remaining External Dependencies
1. **Vercel Preview Deployment Protection (Intentional Access Control):** `https://gramreport-er0qwna0g-laxmikantrokades-projects.vercel.app` is live (`● Ready`) and passed `5/5` hosted browser QA when accessed by an authenticated Vercel account (`laxmikantrokade`); unauthenticated public visitors encounter Vercel Deployment Protection unless Preview Protection is explicitly changed in Vercel Project Settings.
2. **SMS / Phone OTP Disabled:** Live resident OTP signup, recovery, and phone-number change remain disabled until commercial SMS/DLT credentials are funded and enabled in Supabase Auth.
3. **Demo-Only Secondary Modules:** Live RLS reads work for `villages`, `wards`, `water_schedules`, `village_updates`, `complaints`, `staff_users`, and `staff_audit_logs`, while admin writes for Wards/Villages/Announcements/Emergency Contacts/Water Schedules still use `localStorage` demo methods until dedicated write endpoints/UI wiring are added if desired.
4. **Managed Backups / PITR & Operator IP CIDR:** Managed PITR requires a Supabase paid plan; staging direct DB `psql` access is locked to `<restricted-operator-cidr>/32`.
5. **Minor Browser Sign-Out Abort Notice:** On immediate view transition during `supabase.auth.signOut()`, browser devtools logs one cancelled `POST /auth/v1/logout?scope=global` (`net::ERR_ABORTED`) without impacting functional logout (`awaited` cleanly in UI handler).

---

## 11. Production Deployment Readiness Checklist (Phase J — NO PRODUCTION CHANGES EXECUTED)
Before authorizing any change to **Production (`ejpebuuingchdmffcpfn`)** or Production Vercel:

- [ ] **P0 — Baseline Backup & PITR:** Enable Supabase Pro + PITR on `ejpebuuingchdmffcpfn` AND take a verified pre-migration `pg_dump` custom archive + SHA-256 + isolated PG 17 restore test BEFORE running any SQL on production.
- [ ] **P0 — Database Security & Network Config:** Enable gateway SSL enforcement (`ssl-enforcement update --remote=ejpebuuingchdmffcpfn --enable-db-ssl-enforcement`), restrict DB CIDRs (`network-restrictions update`), and remove any temporary operator CIDRs once migrations complete.
- [ ] **P0 — Apply Verified Migrations `1–11` Strictly in Order:** Execute `20261110000001` through `20261112000003` atomically one file per transaction under `SET LOCAL ROLE postgres`, sync `supabase_migrations.schema_migrations`, and run all 5 post-verification scripts (`02_m1_post.sql`, `04_m2_post.sql`, `06_m2b_post.sql`, `07_m5_post.sql`, `verify_m2_schema.sql`).
- [ ] **P1 — Deploy Production Edge Functions & Secrets:** Generate a distinct 32-byte `PUBLIC_SUBMISSION_PEPPER` for production, set `ALLOWED_ORIGINS` strictly to production origin(s) (never `*` or localhost), and deploy `submit-guest-complaint`, `admin-staff-provisioning`, and `update-profile` with JWT verification enabled (`--remote=ejpebuuingchdmffcpfn`).
- [ ] **P1 — Provision Initial Super-Admin & Villages/Wards:** Create initial verified Panchayat Admin(s) server-side in production Auth + `staff_users` and populate active villages/wards.
- [ ] **P1 — Configure Production SMS OTP & Redirect URLs:** Configure commercial SMS gateway (`[auth.sms]`) + DLT templates if phone OTP signup is required, and pin Supabase Auth `Site URL` + `Redirect URLs` to the production domain.
- [ ] **P2 — Environment & Vercel Production Gate:** Update production hosting env (`VITE_SUPABASE_URL` -> `ejpebuuingchdmffcpfn`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_DATA_SOURCE=supabase`), run `npm run env:check:production` and `npm run build:production`, verify `vercel.json` headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), and verify rollback procedure (`git` tag + DB restore point).
