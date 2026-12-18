# GramReport (ग्रामतक्रार)

**Mobile-First Civic Grievance Redressal & Village Service Platform for Rural Gram Panchayats**

GramReport connects village residents and Gram Panchayat administration with a transparent, multilingual (`मराठी` / `हिन्दी` / `English`), offline-resilient complaint reporting, tracking, water supply scheduling, and staff governance web application backed by Supabase PostgreSQL, Row Level Security, private Storage, and Edge Functions.

[![CI Validation](https://github.com/LaxmikantRokade/gramreport/actions/workflows/ci.yml/badge.svg)](https://github.com/LaxmikantRokade/gramreport/actions/workflows/ci.yml)
![Status: Staging Verified](https://img.shields.io/badge/Status-Staging%20Verified-1E834B)
![React](https://img.shields.io/badge/React-19.3.1-0F3822?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7.0.2-165634?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.3.7-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4.3.5-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%2017%20%2B%20RLS-3ECF8E?logo=supabase&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-101%20Passing-1E834B)

---

## 1. Project Overview

Rural citizens in India often lack a structured, low-friction digital channel to report broken water pipelines, street lights, road damage, or sanitation issues to their Gram Panchayat and follow resolution progress without repeated office visits.

**GramReport** solves this by providing:
- **Simple Citizen Reporting & Opaque Tracking:** 48px+ tactile mobile controls, Marathi/Hindi/English UI switching, optional GPS/photo upload, and high-entropy `TRK-` tracking codes that keep citizen phone numbers and internal staff notes confidential.
- **Offline-First Resilience:** Local complaint drafts and queued submissions with idempotency keys (`IDEM-...`) remain safely stored on the visitor's device and never claim server receipt until confirmed by Supabase.
- **Role-Based Panchayat Operations:** Dedicated workspaces for **Panchayat Staff**, **Water Managers**, and **Panchayat Admins** enforced by PostgreSQL Row Level Security (RLS) and server-side Edge Functions.

---

## 2. Live Application

| Environment | Status | URL | Notes |
|---|---|---|---|
| **Staging / Preview (Supabase-Connected)** | Deployed & Verified | `<protected-staging-preview-url>` *(see project Vercel team `laxmikantrokades-projects`)* | Connected to Staging Supabase (`qzthsumimxdcgssywdoj`). Protected by Vercel `Standard Protection`. **Do not commit `_vercel_share` tokens or private bearer URLs into public docs.** Authorized reviewers can request a revocable Shareable Link from the project owner or sign in via Vercel team access. |
| **Interactive Demo Mode** | Public | [gramreport.vercel.app](https://gramreport.vercel.app) | Local browser `localStorage` demo only (`VITE_DATA_SOURCE=demo`). Contains zero Supabase credentials or backend persistence; not the live application. |
| **Official Production** | Not Yet Launched | — | Production Supabase (`ejpebuuingchdmffcpfn`) remains strictly untouched pending final launch approval. |

---

## 3. Screenshots & Demo Checklist

No sanitized GramReport application screenshots are currently checked into the repository. Use the checklist below to capture and add clean screenshots to `docs/screenshots/` before public showcasing (ensure **zero** real phone numbers, tracking tokens, Supabase keys, or `_vercel_share` query parameters appear in any image):

- [ ] Resident Home (`मराठी`, `हिन्दी`, `English` mobile viewports)
- [ ] New Complaint Intake Form & Offline Queue indicator
- [ ] Public Tracking View (`TRK-` 4-step timeline with Privacy Guarantee banner)
- [ ] Water Schedules & Village Updates Carousel
- [ ] Panchayat Staff / Admin Dashboard & Confidential Internal Notes split
- [ ] Admin Staff Provisioning & Audit Log view

---

## 4. Key Features

### Implemented Features
- **Explicit Dual Data Source (`demo` | `supabase`):** Defaults safely to `demo` and fails closed when `VITE_DATA_SOURCE=supabase` lacks valid credentials (`src/services/supabaseClient.ts`).
- **Guest & Resident Complaint Intake (`NewComplaintForm`):** 6 civic categories, 3 priority levels, ward/landmark selection, optional browser GPS, and photo attachment (`<= 2 MB`) routed through `submit-guest-complaint` (for unauthenticated guests) or authenticated RLS inserts.
- **Opaque Public Tracking (`TrackComplaint`):** Cryptographically hashed `TRK-<32 hex>` lookups via `get_public_complaint` / `get_public_timeline` PostgreSQL RPCs that strip phone numbers and internal notes.
- **Resident Account & Profile (`LoginPortal`, `ResidentProfile`):** Auth-backed login, session persistence, immediate complaint cache clearing on sign-out, and field-scoped profile editing (`name`, active `ward`, `preferredLanguage`) via `update-profile`.
- **Offline Queue & Idempotent Sync (`storage.ts`, `OfflineNoticeBar`):** Retries queued complaints safely without creating duplicates, preserves items on partial failures, and replaces temporary IDs with server-confirmed `#GR...` IDs.
- **Staff Triage & Confidential Internal Notes (`StaffDashboard`, `StaffComplaintDetail`):** Village-scoped complaint queue, department assignment, status transitions (`submitted` -> `reviewed` -> `in_progress` -> `resolved`), public progress messages, and staff-only internal notes.
- **Admin Staff Provisioning (`StaffManagement` + `admin-staff-provisioning`):** Village-scoped admin provisioning generating `GP-S-00xxx` IDs and one-time 12-character temporary passcodes, role/department edits, activation toggles, mandatory passcode replacement (`StaffPasscodeCard`), and append-only `staff_audit_logs`.
- **Multilingual UI (`src/i18n/translations.ts`):** `330`-key parity across **Marathi (`mr`)**, **Hindi (`hi`)**, and **English (`en`)** with `Noto Sans Devanagari`.
- **Private Photo Storage (`complaint-photos`):** Authenticated uploads validated server-side and viewed exclusively via short-lived (`3600s`) signed URLs.

### Partially Implemented Features
- **Ward, Village, Water Schedule, Announcement & Emergency Contact Management UI:** Live RLS reads are wired for `villages`, `wards`, `water_schedules`, and `village_updates` in Supabase mode; admin/water-manager write forms for creating/editing wards, villages, schedules, announcements, and emergency contacts still operate against local demo storage until dedicated server write endpoints are wired.

### Pending Features
- **Live Phone OTP Authentication & Account Recovery:** Disabled (`[auth.sms] enabled = false` in `supabase/config.toml`) pending commercial SMS gateway and India DLT registration; signup and recovery views honestly display a demo/unavailable notice without faking OTP verification.
- **Production Rollout:** Database bootstrap, SSL/CIDR hardening, secrets provisioning, and Vercel Production cutover on `ejpebuuingchdmffcpfn`.

---

## 5. User Roles

| Role | Access & Permissions | Enforcement Layer |
|---|---|---|
| **Resident** | View public village updates/schedules, submit complaints, view own complaints, update permitted profile fields (`name`, `ward`, `preferredLanguage`), and track via `TRK-` token. Cannot view internal staff notes or access `/staff` / `/admin` portals. | PostgreSQL RLS + M5 immutability triggers + `update-profile` allowlist + frontend route guards |
| **Panchayat Staff** | View complaints and confidential internal notes strictly within their assigned `village_id`, update statuses/departments, post public/internal updates, and rotate own passcode. Cannot provision/edit staff. | PostgreSQL RLS (`is_staff(village_id)`) + `update-profile` + frontend route guards |
| **Water Manager** | Access dedicated Water Supply Management Desk and water notices for their `village_id`. Restricted from general complaint triage and admin staff controls. | `is_water_manager()` + frontend route guards |
| **Panchayat Admin** | Full village-scoped complaint operations plus `StaffManagement` (`admin-staff-provisioning`), audit log inspection, and village-scoped admin screens. Blocked from cross-village operations or self-deactivation. | `is_panchayat_admin(village_id)` + Edge Function JWT/village checks + append-only `staff_audit_logs` |

---

## 6. Technology Stack

- **Frontend:** React `19.3.1`, TypeScript `7.0.2`, Vite `8.3.7`, Tailwind CSS `4.3.5`, `lucide-react` `1.71.0`, `canvas-confetti` `1.9.4`, `clsx` `2.1.1`
- **Backend & Data:** `@supabase/supabase-js` `2.119.0`, Supabase Auth, PostgreSQL `17` with RLS & `SECURITY DEFINER` RPCs, Supabase Private Storage, Supabase Edge Functions (Deno)
- **Testing & Tooling:** Vitest `5.1.2`, Testing Library (`@testing-library/react` `16.3.3`, `@testing-library/user-event` `14.6.13`, `@testing-library/jest-dom` `8.0.0`), `jsdom` `26.1.0`
- **Hosting:** Vercel (`vercel.json` security headers & SPA rewrites)

---

## 7. Architecture

```mermaid
flowchart TD
  Browser["Citizen / Staff Browser"] --> App["React UI (src/App.tsx + Components)"]
  App --> EnvGuard["supabaseClient.ts (VITE_DATA_SOURCE=demo | supabase)"]
  EnvGuard -- "demo" --> LocalStorage["storage.ts (localStorage + Offline Queue)"]
  EnvGuard -- "supabase" --> Adapters["complaintAdapters.ts & supabaseService.ts"]
  Adapters --> DB["Supabase PostgreSQL 17 (RLS + M1/M2/M5 RPCs)"]
  Adapters --> Bucket["Private Bucket: complaint-photos (Signed URLs)"]
  Adapters --> Fn["Supabase Edge Functions (JWT + Fail-Closed CORS)"]
```

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for detailed component, adapter, storage, and database boundaries.

---

## 8. Project Structure

```text
.
├── .github/workflows/ci.yml       # CI validation workflow (typecheck, Vitest, build, audit)
├── docs/                          # Architecture, deployment, environment & Supabase guides
│   ├── ARCHITECTURE.md
│   ├── DEPLOYMENT.md
│   ├── ENVIRONMENT_SETUP.md
│   └── SUPABASE_SETUP.md
├── public/                        # Static icons (gramreport.svg)
├── scripts/check-env.mjs          # Pre-build environment isolation & key safety guard
├── src/
│   ├── __tests__/                 # App smoke & auth/navigation guard tests
│   ├── components/
│   │   ├── admin/                 # StaffManagement, WardManagement, VillageManagement
│   │   ├── auth/                  # LoginPortal (Resident + Staff entry paths)
│   │   ├── common/                # Header, BottomNav, Badge, ErrorBoundary
│   │   ├── resident/              # Home, NewComplaintForm, TrackComplaint, Profile, Updates
│   │   ├── shared/                # OfflineNoticeBar, RoleSwitcherModal, VillageSelectorModal
│   │   ├── staff/                 # StaffDashboard, StaffComplaintDetail, StaffPasscodeCard
│   │   └── water/                 # WaterManagerDashboard, CreateEditWaterSchedule
│   ├── i18n/translations.ts       # Marathi / Hindi / English translations (330 keys each)
│   ├── services/                  # supabaseClient, supabaseService, complaintAdapters, storage, ids
│   └── types/index.ts             # Shared TypeScript interfaces
├── supabase/
│   ├── config.toml                # Supabase project/auth configuration
│   ├── functions/                 # submit-guest-complaint, admin-staff-provisioning, update-profile
│   ├── migrations/                # Ordered schema, RLS & M1/M2/M2b/M5 security migrations (1-11)
│   ├── verification/              # Pre/post migration SQL verification scripts & security audits
│   └── README.md
├── .env.example                   # Safe placeholder environment template
├── .vercelignore                  # Excludes env files, logs, docs & local tooling from Vercel
├── CHANGELOG.md
├── CONTRIBUTING.md
├── SECURITY.md
├── package.json
└── vercel.json                    # SPA rewrites and security headers
```

---

## 9. Installation & Local Development

### Prerequisites
- **Node.js** `20+` or `22+` and **npm**
- *(Optional)* Supabase CLI (`npx supabase`) if provisioning or inspecting your own Supabase backend

### Setup & Commands

```bash
# 1. Clone the repository
git clone https://github.com/LaxmikantRokade/gramreport.git
cd gramreport

# 2. Install dependencies cleanly
npm ci

# 3. Optional: copy env template (local dev defaults safely to demo mode without keys)
cp .env.example .env.development.local

# 4. Run development environment guard & start Vite dev server (port 3000)
npm run env:check:development
npm run dev
```

### Verification & Build Scripts

```bash
npm run typecheck             # TypeScript strict check (tsc --noEmit)
npm test                      # Vitest automated suite (15 files / 101 tests)
npm run build                 # Default Vite bundle
npm run build:staging         # Runs env:check:staging + vite build --mode staging
npm run build:production      # Runs env:check:production + vite build --mode production
npm audit --omit=dev          # Production dependency vulnerability check
```

---

## 10. Environment Configuration

GramReport uses [`.env.example`](./.env.example) as a placeholder template and enforces strict separation via [`scripts/check-env.mjs`](./scripts/check-env.mjs):

- **Demo Mode (`VITE_DATA_SOURCE=demo`):** Default safe mode. Uses browser `localStorage` only; does not require Supabase keys.
- **Supabase Staging (`VITE_DATA_SOURCE=supabase`):** Point `.env.staging.local` strictly to your staging Supabase URL and publishable key (`sb_publishable_...`).
- **Production (`npm run build:production`):** Guard verifies that production credentials never match staging references and rejects any `service_role` or `sb_secret_*` key in `VITE_*` variables.

See [docs/ENVIRONMENT_SETUP.md](./docs/ENVIRONMENT_SETUP.md) for the complete variable matrix.

---

## 11. Supabase Configuration

The backend schema spans **11 ordered migrations** (`20261110000001` through `20261112000003`) plus **3 JWT-protected Edge Functions** (`submit-guest-complaint`, `admin-staff-provisioning`, `update-profile`) and a private `complaint-photos` storage bucket.

- Staging (`qzthsumimxdcgssywdoj`) and Production (`ejpebuuingchdmffcpfn`) remain strictly isolated.
- Never run `supabase/schema.sql` to initialize a fresh database; apply `supabase/migrations/` in chronological order instead.

See [docs/SUPABASE_SETUP.md](./docs/SUPABASE_SETUP.md) and [`supabase/README.md`](./supabase/README.md).

---

## 12. Security

- **PostgreSQL RLS & M5 Hardening:** Every table enforces RLS policies; database triggers block resident modification of immutable columns (`is_verified`, `village_id`, `resident_id`, `phone`, `tracking_token`).
- **RBAC Route Guards & Server Enforcement:** Role checks are enforced both in PostgreSQL helper functions / Edge Functions and in UI route guards (`src/App.tsx`).
- **High-Entropy Tracking (`M1`/`M2`):** Public complaint lookup hashes 36-character `TRK-` tokens server-side and hides internal staff notes and reporter phone numbers.
- **Private Storage + Signed URLs:** Unauthenticated object requests are denied; authorized viewers receive 1-hour signed URLs.
- **Fail-Closed Edge Functions (`M2b`/`M3`/`M4`):** Validate caller JWTs before payload parsing, enforce exact-origin `ALLOWED_ORIGINS` CORS, and rate-limit guest submissions using salted server-side IP hashes (`PUBLIC_SUBMISSION_PEPPER`).

See [SECURITY.md](./SECURITY.md) for vulnerability reporting instructions.

---

## 13. Testing

Latest verified local checks (`main`):
- `npm run typecheck`: **PASS** (`exit 0`)
- `npm test` (Vitest): **PASS** (`15` test files, `101 / 101` tests passing)
- `npm run env:check:development`, `env:check:staging`, `env:check:production`: **PASS** (`exit 0`)
- `npm run build:staging`: **PASS** (`exit 0`)
- `npm audit --omit=dev`: **PASS** (`0` vulnerabilities)
- Translation key parity (`mr` / `hi` / `en`): **`330` / `330` / `330`**

---

## 14. Deployment

- **Demo Mode (`https://gramreport.vercel.app`):** Single authorized Vercel Production baseline running strictly in `VITE_DATA_SOURCE=demo` with zero backend secrets.
- **Staging Preview:** Deployed via `npx vercel deploy --environment preview` with Preview-only Staging environment variables and Vercel `Standard Protection`.
- **Production Deployment:** Pending full pre-launch checklist completion in [`GRAMREPORT_FINAL_COMPLETION_REPORT.md`](./GRAMREPORT_FINAL_COMPLETION_REPORT.md).

See [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md).

---

## 15. Roadmap

- [x] Bilingual/Trilingual UI (`mr`, `hi`, `en` with `330`-key parity)
- [x] Offline draft & idempotent sync queue (`storage.ts`)
- [x] Migrations `1–7` + `M1`, `M2`, `M2b`, `M5` applied and verified on Staging
- [x] Edge Functions (`submit-guest-complaint`, `admin-staff-provisioning`, `update-profile`) deployed & tested on Staging
- [x] Hosted Staging Preview deployment, CORS hardening & E2E browser QA
- [ ] Phone OTP authentication with commercial SMS gateway & India DLT templates
- [ ] Full DB write wiring for Admin Ward / Village / Announcement / Water Schedule CRUD
- [ ] GitHub repository publishing & CI verification
- [ ] Final Production Supabase & custom domain cutover

---

## 16. Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request.

---

## 17. License

No `LICENSE` file is currently attached to this repository *(default `package.json` metadata lists `"ISC"`, pending explicit repository licensing selection by the project owner)*. Please check with the maintainer before redistributing or deploying derivative works.

---

## 18. Contact & Project Links

- **Demo Application:** [https://gramreport.vercel.app](https://gramreport.vercel.app) *(Demo Mode only)*
- **Architecture & Setup Docs:** [`docs/`](./docs/)
- **Security Policy:** [`SECURITY.md`](./SECURITY.md)
- **GitHub Repository:** [https://github.com/LaxmikantRokade/gramreport](https://github.com/LaxmikantRokade/gramreport)
- **Issue Tracker:** [https://github.com/LaxmikantRokade/gramreport/issues](https://github.com/LaxmikantRokade/gramreport/issues)
- **Maintainer Profile:** [@LaxmikantRokade](https://github.com/LaxmikantRokade)
