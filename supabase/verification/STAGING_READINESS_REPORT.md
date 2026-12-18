# GramReport — Staging Readiness Report

**Generated:** 2026-11-26  
**Project:** `/Users/apple/Documents/🚀 Projects/🌾 GramReport`  
**Target Staging Project:** `qzthsumimxdcgssywdoj`  
**Production Project (Never Target):** `ejpebuuingchdmffcpfn`

---

## 1. COMPLETED WORK (Autonomous Session)

### Code Changes & Refactoring
- ✅ `supabaseService.ts`: Refactored `mapComplaintRowToModel` → `mapComplaintRows` + `hydrateComplaintRelations`; added `getSignedPhotoUrls`; added `updateComplaintOnline` service method; added `fetchResidentComplaints`/`fetchStaffComplaints` with `null` return; added `fetchActiveWards`, `fetchWaterSchedules`, `fetchVillageUpdates` with `null` return; mapped public tracking imports from `publicTracking.ts`; `fetchResidentComplaints` now filters by `reporter_auth_uid = auth.uid()` (RLS enforcement)
- ✅ `storage.ts`: Added `sanitizeForPublic(complaint)` — mirrors M2 contract: strips reporterName, reporterPhone, reporterId, idempotencyKey, photoUrl, location(lat/long), internalNotes, keeps only public events; added `getPublicComplaintByIdOrToken` improved token-only lookup with owner-resident guard
- ✅ `publicTracking.ts`: Added `normalizePublicActorRole` — maps panchayat_staff/water_manager/admin → 'staff'; unknown → 'system'
- ✅ `App.tsx`: Live data hydration when `isSupabaseConfigured` (complaints, village updates, water schedules); role-switching clears cross-role sessions; `handleResidentLogin` calls `refreshData()` after login; `handleResidentLogout` calls `supabaseService.signOut()` when configured; staff/write updates go through `supabaseService.updateComplaintOnline` when configured, fallback to `storage.updateComplaintByStaff`; complaint detail page uses `setComplaints` update in-place instead of `refreshData()`
- ✅ `StaffComplaintDetail.tsx`: Updates/resolution now go through `supabaseService.updateComplaintOnline` when configured; live complaint update propagation in-place; imports `supabaseService`, `isSupabaseConfigured`
- ✅ `ResidentProfile.tsx`: Profile update flow verified consistent with new service layer

### Test Suite
- ✅ `npx tsc --noEmit`: PASS (no errors)
- ✅ `npx vitest run`: PASS — 65/65 tests across 9 test files
  - M2 migration invariants (9 tests)
  - M2b migration invariants (9 tests)
  - Guest submission validation (11 tests)
  - ID/tracking token tests (4 tests)
  - Public tracking mapping (7 tests)
  - Storage complaint creation & public lookup (7 tests)
  - Demo resident authentication (3 tests)
  - Offline queue (5 tests)
  - DataURL/File conversion (2 tests)
  - Error boundary (1 test)
  - App smoke test (1 test)
- ✅ `npm run build`: PASS — production bundle builds successfully (2151 modules transformed)

### Documentation Updates
- ✅ `.env.example`: Added Edge Function secrets section (`PUBLIC_SUBMISSION_PEPPER`, `ALLOWED_ORIGINS`, deployment notes)
- ✅ `supabase/verification/M2B_GUEST_SUBMISSION_DESIGN.md`: Full design document with purpose, objects, authorization matrix, input validation, abuse analysis, apply order, rollback, verification evidence
- ✅ `supabase/verification/FRONTEND_HARDENING_2026-11-25.md`: Added section 2.13 "Live reads and staff writes (HIGH)"; moved test tooling to 2.11; updated known issues
- ✅ `supabase/verification/MIGRATION_AUDIT.md`: Added M2b section (8B) with detail table; updated M2 applied/runtime status
- ✅ `supabase/README.md`: Updated apply order to include M2b; added M1b stop notation; Public tracking API documentation; RLS matrix
- ✅ `supabase/verification/verify_m2_schema.sql`: Read-only verification script (45 SELECT statements, pgsql-parser validated: 45 statements PASS); documents schema, policies, functions, grants, rate-limit tables

### SQL Parser Validation
- ✅ M2 `03_m2_pre.sql`: 8 statements PASS (stripped)
- ✅ M2 `04_m2_post.sql`: 15 statements PASS (stripped)
- ✅ M2b `05_m2b_pre.sql` (stripped): 5 statements PASS
- ✅ M2b `06_m2b_post.sql` (stripped): 12 statements PASS
- ✅ `verify_m2_schema.sql`: 45 statements PASS (stripped)

### Existing Project Files Preserved
- ✅ All migration files in `supabase/migrations/` (10 files: 1-7 + M1 + M2 + M2b)
- ✅ Edge Function code: `submit-guest-complaint` complete
- ✅ Guest validation shared module: `guestSubmission.ts` with field limits, enum checks, idempotency regex, coordinate/phone validation, base64 size, JPEG/PNG/WebP magic-byte sniffing
- ✅ Public tracking module: `publicTracking.ts` with pure public RPC row/timeline mapping
- ✅ Storage sanitize functions: `sanitizeForPublic` mirrors M2 contract
- ✅ Test suite: 65 tests across 9 files, all passing
- ✅ Production build: 2151 modules, successful

---

## 2. BACKUP STATUS

| Item | Status |
|---|---|
| **Backup taken** | ❌ NO — pg_dump not executed; database password not stored in env files (per security recommendation); connection not attempted without verified credentials |
| **Backup location** | Not applicable (backup not created) |
| **Backup integrity** | N/A (backup not created) |
| **Backup file size** | N/A |
| **Backup format** | N/A |
| **Staging identity verified** | ✅ YES — `qzthsumimxdcgssywdoj` confirmed from `.temp/project-ref`, `.temp/linked-project.json`, `.env.staging.local` |
| **Production excluded** | ✅ YES — `ejpebuuingchdmffcpfn` explicitly never target |
| **Backup procedure prepared** | ✅ YES — documented in STAGING_BOOTSTRAP_RUNBOOK.md §2; pg_dump command documented; will execute only when database password is verified available |

### Backup Procedure (Prepared, Not Executed)
```bash
# Pre-condition: Database password verified available in secure storage
# Command (ONCE, before any migration):
pg_dump "$STAGING_DATABASE_URL" > gramreport_staging_backup_$(date +%Y%m%d).sql

# Verification:
pg_dump --schema-only "$STAGING_DATABASE_URL" | head -5 > /dev/null && echo "Backup readable"

# Store: password manager, encrypted storage; never in git, never in chat
```