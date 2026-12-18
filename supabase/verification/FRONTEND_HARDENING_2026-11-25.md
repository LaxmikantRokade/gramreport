# Frontend Hardening — 2026-11-25

**Scope:** application code, test tooling and documentation only.
**Database:** no migration was applied, no row was written, no backup was taken.
**Environment:** staging ref `qzthsumimxdcgssywdoj` was **not** contacted during
this work. Production `ejpebuuingchdmffcpfn` was never contacted.

This report supersedes the "no test framework installed" and "pre-auth lookup"
statements in [`FRONTEND_READINESS.md`](./FRONTEND_READINESS.md) for the items
listed below. The rest of that document remains the live-integration plan.

---

## 1. Verified results

Commands actually executed from the repository root:

| Check | Command | Result |
|---|---|---|
| Type check | `npx tsc --noEmit` | **PASS** (no output) |
| Unit tests | `npx vitest run` | **PASS — 27/27 tests, 5 files** |
| Production build | `npm run build` | **PASS** |
| Environment guard | `npm run env:check:staging` | **PASS** (run earlier; guard code updated, see §2.1) |

Build output after code splitting:

```
dist/assets/react-*.js       210.90 kB │ gzip: 65.85 kB
dist/assets/supabase-*.js    216.00 kB │ gzip: 55.68 kB
dist/assets/index-*.js       440.35 kB │ gzip: 85.66 kB
dist/assets/icons-*.js        27.08 kB │ gzip:  9.69 kB
dist/assets/vendor-*.js       10.56 kB │ gzip:  4.19 kB
```

The previous single ~899 kB chunk warning is gone.

**Not verified:** browser end-to-end run, real Supabase calls, RLS behaviour at
runtime, backup/restore. No claim is made for those.

---

## 2. Fixes applied

### 2.1 Live backend is now an explicit opt-in (HIGH)

**Problem:** credentials alone switched the app into live mode. Staging has
credentials while migrations 1–7 / M1 / M3–M6 are still NO-GO.

**Fix:** `VITE_DATA_SOURCE` (`demo` default, `supabase` opt-in) now gates
`isSupabaseConfigured` in `src/services/supabaseClient.ts`.
`getBackendStatus()` reports "credentials found but live calls disabled" in
demo mode. `scripts/check-env.mjs` rejects unknown values and refuses
`VITE_DATA_SOURCE=supabase` without real credentials. `.env.example` documents
the flag.

### 2.2 Tracking token is no longer a retry key (CRITICAL)

**Problem:** `storage.createComplaint` used the client idempotency key as the
`trackingToken`, and live tokens were `TRK-1234-422` (≈9000 values). A bearer
credential must not be predictable.

**Fix:** `src/services/ids.ts` generates `TRK-<32 lowercase hex>` (128 bits) via
Web Crypto, matching the M1 format. Idempotency keys are separate, stored in
`Complaint.idempotencyKey`, and used only for deduplication. The live service
also generates a 128-bit token before M1 replaces it server-side.

### 2.3 Guessable complaint IDs are no longer a public credential (HIGH)

**Problem:** `getPublicComplaintByIdOrToken` matched `#GR######` for anyone.
IDs come from a pool of 800 values, so enumeration exposed other residents'
complaints (name, description, ward, landmark, public updates).

**Fix:** token lookup remains the only credential-free route. ID lookup now
requires the owning resident (`reporterId === authUid`) or an authenticated
staff session. `getResidentComplaints()` returns `[]` when logged out instead
of falling back to the demo resident. The tracking screen's sample chips now
use tokens, not IDs.

### 2.4 Offline queue no longer loses data (HIGH)

**Problem:** `syncOfflineQueue` deleted the entire queue, including incomplete
drafts it had skipped. `syncOfflineQueueAsync` could drop entries without a
server confirmation. A 5 MB photo as base64 can exceed the localStorage quota
and throw during submit.

**Fix:**
- Incomplete drafts stay queued.
- Async sync keeps an item until the server confirms it (or reports duplicate).
- Queue entries are deduplicated by idempotency key.
- On quota failure, only the photo is dropped and the complaint text is kept;
  if even that fails, the form keeps the user's input and shows an inline
  error instead of navigating away.
- Queued offline submissions no longer show a fake `OFFLINE-1234` tracking
  token or a "Track" button; the confirmation screen says the real ID/token
  is issued after sending.

### 2.5 One idempotency key per form session (MEDIUM-HIGH)

The form now creates one key on mount (or reuses the saved draft's key) and
reuses it for online submit, offline queue and retries. Previously a network
failure generated a new key, allowing duplicates when the first request had
actually succeeded.

### 2.6 Duplicate insert race handled (MEDIUM)

If a concurrent retry wins the `client_submission_id` unique constraint, the
live service now re-reads the existing row and returns it as a duplicate
instead of an error. A photo uploaded before a failed insert is removed from
the private bucket.

### 2.7 Staff live login no longer reads before authenticating (MEDIUM-HIGH)

`signInStaff` previously selected from `staff_users` with the anon key before
login. Under RLS this always failed (staff directory is staff-only), and it
leaked account existence. It now authenticates first, then reads the caller's
own row by `auth_uid`, and signs out if the profile is missing or inactive.

### 2.8 Demo auth hardening (MEDIUM)

- Empty passcode no longer bypasses the demo account check.
- Changing the login phone now requires the current passcode.
- The session blob never stores `passwordHash` (seed, login, signup, profile
  update all strip it).
- `getCurrentResident()` strips legacy hashes written by older builds.

### 2.9 TrackComplaint uses the token-only RPC in live mode (MEDIUM)

Live tracking now calls `get_public_complaint` / `get_public_timeline` and
accepts only the 36-character `TRK-` token. Short `#GR` IDs are rejected for
public lookup. If M2 is not installed, the screen shows a clear notice instead
of reading localStorage or faking a result.

### 2.9a Guest intake is server-mediated (HIGH)

Signed-out submissions go through the `submit-guest-complaint` Edge Function
(M2b). The client compresses photos before sending, rejects validation and
rate-limit responses without retrying, and never falls back to a direct
anonymous table INSERT.

### 2.10 Accessibility and UX (MEDIUM)

- Complaint title/description/ward/landmark inputs are associated with their
  labels (`htmlFor`/`id`), expose `aria-invalid` and link error text with
  `aria-describedby`; errors use `role="alert"`.
- Back button and search input have accessible names.
- Clipboard copy falls back to `execCommand` when the async API is absent.
- Submit errors are inline (`role="alert"`) instead of `alert()`.

### 2.11 Test tooling (HIGH)

Added `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`,
`@testing-library/user-event`, `vitest.config.ts`, `src/test/setup.ts` and
`npm run test` / `test:watch` / `typecheck`.

Coverage added (27 tests):

- token format, uniqueness, separation from retry keys;
- complaint creation, retry deduplication, token/id separation;
- token-only public lookup, ownership rule for IDs, sign-out isolation;
- staff internal-note visibility;
- empty/wrong passcode rejection, session hash stripping, phone-change passcode;
- offline queue retention, deduplication, quota photo fallback, successful sync;
- data-URL → File conversion;
- live-mode opt-in, placeholder rejection, demo default;
- error-boundary fallback rendering;
- full `App` render smoke test in demo mode.

### 2.12 Resilience and mobile accessibility (MEDIUM)

- A top-level `ErrorBoundary` now shows a recoverable screen (with a reload
  action) instead of a blank page, without clearing saved data.
- The viewport no longer sets `maximum-scale=1` / `user-scalable=no`; pinch
  zoom is allowed (WCAG 1.4.4).
- `online`/`offline` browser events now update the app state, so the offline
  banner appears without manually using the demo switch.
- The missing `/vite.svg` favicon reference was replaced with a local
  `public/gramreport.svg`; a meta description was added.

### 2.13 Live reads and staff writes (HIGH)

- When `VITE_DATA_SOURCE=supabase`, `App` hydrates complaints, village updates
  and water schedules from the backend for the signed-in resident or staff
  user. The local demo store remains the fallback cache, and a failed live read
  leaves cached data visible instead of blanking the screen.
- Photo URLs are resolved with one batched `createSignedUrls` call per list,
  not one request per complaint. Only storage paths are persisted.
- Staff status/assignment/public-note/internal-note/resolution updates now go
  through `supabaseService.updateComplaintOnline`, which reads the caller's
  `staff_users` row first so audit events use server-verified identity. RLS
  still enforces village scope.
- The public token lookup in the demo layer mirrors the M2 contract: a
  non-owner, non-staff caller receives `sanitizeForPublic`, which strips name,
  phone, reporter id, idempotency key, coordinates, photo URLs, internal notes
  and assigned staff id.
- Signing in as one role clears the other role's local session; in live mode a
  Supabase session can only belong to one auth user.

---

## 3. Known issues not fixed in this pass

| Issue | Severity | Reason / next action |
|---|---|---|
| `complaints` SELECT policy is `USING (tracking_token IS NOT NULL)` | **CRITICAL (server)** | Any anon caller can read every complaint. **M2 is prepared** in `supabase/migrations/20261112000001_m2_public_tracking.sql` (not applied): it drops the policy, scopes child-table reads, and exposes only `get_public_complaint(token)` / `get_public_timeline(token)` RPCs with rate limiting. Apply only after M1/M1b and explicit approval. |
| Live tracking | Implemented, not live | `TrackComplaint` calls `get_public_complaint` / `get_public_timeline` through `supabaseService.getPublicComplaintByToken`. It stays inactive until `VITE_DATA_SOURCE=supabase` **and** M2 is applied. |
| Guest submission and guest photo metadata | Implemented, not deployed | M2b + `submit-guest-complaint` Edge Function provide the only anonymous write path. Client routes signed-out submissions through the function, compresses photos locally, and treats validation/rate-limit responses as non-retryable. Deploy after M2b. |
| Live resident sign-in by Resident ID | Blocked | Pre-auth `residents` lookup is RLS-denied. Needs server-side resolution (M3). Phone login also requires provisioned auth users. |
| Staff provisioning | Blocked | No staff auth users exist; auth-first login is implemented but cannot be exercised until M3/M4. |
| Child-row errors are ignored | Medium | A status event or attachment insert failure does not surface to the user. Complaint is still created; audit trail may be incomplete. Needs a warning/retry path. |
| Demo passcodes stored in plaintext localStorage | Low (demo only) | Clearly labelled demo accounts; live auth uses Supabase. Do not reuse demo data with real residents. |
| No CSP / security headers | Medium | Hosting configuration, not app code. Add at deploy time. |
| Unsplash demo images | Low | External network dependency in demo data. Replace with local assets before a low-bandwidth pilot. |

---

## 4. Files changed

```
.env.example
README.md
index.html
public/gramreport.svg                    (new)
package.json / package-lock.json
scripts/check-env.mjs
vite.config.ts
vitest.config.ts
src/test/setup.ts
src/App.tsx
src/main.tsx
src/components/common/ErrorBoundary.tsx (new)
src/components/common/__tests__/ErrorBoundary.test.tsx (new)
src/__tests__/App.smoke.test.tsx       (new)
src/types/index.ts
src/services/ids.ts                    (new)
src/services/supabaseClient.ts
src/services/supabaseService.ts
src/services/storage.ts
src/components/resident/NewComplaintForm.tsx
src/components/resident/ComplaintConfirmation.tsx
src/components/resident/TrackComplaint.tsx
src/services/__tests__/ids.test.ts             (new)
src/services/__tests__/storage.test.ts         (new)
src/services/__tests__/supabaseClient.test.ts  (new)
.opencode/skills/README.md                     (new)
supabase/verification/FRONTEND_HARDENING_2026-11-25.md (new)
```

No migration SQL file, no seed file and no `schema.sql` was modified.
