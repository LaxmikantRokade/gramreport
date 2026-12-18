# Changelog

All notable changes to **GramReport** recorded from verified repository history and staging milestones.

## Unreleased (Staging Hardened & GitHub-Ready)

### Added
- **Migrations `M1`, `M2`, `M2b`, `M5`** in `supabase/migrations/` implementing hashed `TRK-` tracking tokens, sanitized `get_public_complaint` / `get_public_timeline` RPCs, rate-limited guest submission (`submit-guest-complaint`), storage path validation, and immutable resident/complaint protections.
- **Server-Side Admin & Profile Edge Functions (`M3`, `M4`):**
  - `supabase/functions/admin-staff-provisioning`: admin-only staff creation (`GP-S-00xxx`), role/department edits, activation toggles, one-time temporary passcode reset, and append-only audit logging (`staff_audit_logs`).
  - `supabase/functions/update-profile`: field-scoped resident profile editing and authenticated staff passcode rotation (`StaffPasscodeCard`).
- **Dual-Mode Client & Offline Adapters:** Explicit `VITE_DATA_SOURCE=demo | supabase` switching (`src/services/supabaseClient.ts`), fail-closed `NOT_CONFIGURED` / `RATE_LIMITED` adapters (`src/services/complaintAdapters.ts`), offline queue sync with server-confirmed IDs and idempotency keys (`src/services/storage.ts`), and `scripts/check-env.mjs` environment validation.
- **Automated Test Suite & Verification:** Expanded Vitest coverage to `15` test files (`101` tests), verified `330 / 330 / 330` translation parity across `mr` / `hi` / `en`, added `vercel.json` security headers and SPA rewrites, and completed hosted Vercel Staging Preview QA.
- **GitHub & Repository Documentation:** Added `.github/workflows/ci.yml`, `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, and structured guides under `docs/`.

### Fixed
- Cleared private resident/staff complaint cache immediately on sign-out and in signed-out visitor mode (`src/App.tsx`).
- Restored authenticated Staff/Water Manager dashboard views across browser page reloads (`src/App.tsx`).
- Localized the post-save profile confirmation banner using the newly saved `preferredLanguage` (`src/components/resident/ResidentProfile.tsx`).
- Normalized canonical `TRK-` lookup casing (`src/services/supabaseService.ts`), fixed Water Desk header contrast and `375px` mobile header fit (`src/components/common/Header.tsx`, `src/components/staff/StaffDashboard.tsx`, `src/components/water/WaterManagerDashboard.tsx`), and removed `'1234'` placeholders from live Supabase mode (`src/components/auth/LoginPortal.tsx`).

---

## Verified Git Commit History (`2026-11-10`)

- `06f360d` — `feat(auth)`: enforce truthful unverified demo labeling for resident signup without real SMS OTP
- `953f095` — `fix(auth)`: update email domain to `gramreport.org` and add migration 7 for public table grants
- `8feef65` — `fix(db)`: use PostgreSQL `gen_random_uuid()` in pending migrations and align RLS policies
- `5e8e9f1` — `chore(config)`: configure Supabase client to read `VITE_SUPABASE_PUBLISHABLE_KEY`
- `152e5c4` — `feat(admin)`: add village management with immutable ID, usage stats, and audit logging
- `4134721` — `feat`: prepare GramReport for Supabase backend with migrations, RLS, private photo storage, and dual-mode client
- `80a7622` — `feat`: add secure Staff Management and Ward/Area Management for Panchayat Admins
- `db6cc6e` — Implement account and role-based login system with resident signup, recovery, staff provisioning, RLS schema, and route guards
- `461a0a3` — Polish GramReport resident views: home hero, complaint submission, confirmation, tracking privacy, and updates filtering
- `4f1518a` — Enhance complaint tracking with latest progress banner, local demo alerts, date filters, and validation
- `6df21b5` — Update README with Water Schedule and Village Updates feature documentation
- `3a4afe7` — Add Water Schedule & Village Updates feature with Water Manager role, home hero carousel, management dashboard, and audit trail
- `047236c` — Update complaint form photo section with separate camera and gallery actions, validation, and preview controls
- `bc6f1aa` — Add `.gitignore` and remove `node_modules` and `dist` from tracking
- `5f98a26` — Initial commit: Complete GramReport mobile-first application
