# Frontend Readiness Audit — GramReport

> **Revision 2026-11-25:** several items below are now out of date. Live mode
> is gated by `VITE_DATA_SOURCE`, staff login authenticates before reading,
> public ID lookup requires ownership, tracking tokens are 128-bit, the offline
> queue is loss-safe, and Vitest is installed with 25 passing tests. See
> [`FRONTEND_HARDENING_2026-11-25.md`](./FRONTEND_HARDENING_2026-11-25.md).
> The live-integration plan in sections 5–9 still applies.

**Status:** static code inspection only. No runtime test was executed.
No frontend source file was modified in this phase.
**Goal:** keep demo/localStorage mode working while documenting the smallest
path to a live Supabase UI after M1–M5.

Status labels: **COMPLETE**, **PARTIAL**, **MISSING**, **BLOCKED**,
**NOT VERIFIED**.

---

## 1. Data paths

| Path | Entry point | Behaviour |
|---|---|---|
| Demo / localStorage | `src/services/storage.ts` | All reads/writes use browser `localStorage`. Default when `isSupabaseConfigured = false` |
| Live write (complaints) | `storage.createComplaintAsync` → `supabaseService.createComplaintOnline` | Enabled only when `isSupabaseConfigured = true`; falls back to local on error |
| Live auth | `LoginPortal` → `supabaseService.signInResident` / `signInStaff` | Live only when configured; otherwise local demo accounts |
| Live reads | `supabaseService.fetch*` | **Defined but never called** |
| App state | `src/App.tsx` (`useEffect`) | Always loads villages, complaints, announcements, water schedules and updates from `storage` (localStorage) |

**Conclusion:** the app is still a local-first UI with three live operations
(login, complaint create, offline sync). Everything else is demo-only.

---

## 2. Feature matrix

| Feature | Demo | Live Supabase | Status |
|---|---|---|---|
| Village / ward selection | localStorage | Not wired | Demo COMPLETE; live MISSING |
| Resident sign-in (phone) | Demo accounts | Auth + `residents` row | COMPLETE |
| Resident sign-in (Resident ID) | Demo accounts | Pre-auth `residents` select is blocked by RLS | **BLOCKED** |
| Resident sign-up | Local account | Disabled (SMS gateway absent) | BLOCKED by design |
| Staff sign-in | Demo passcodes | Pre-auth `staff_users` select is blocked by RLS | **BLOCKED** |
| Role gating | `storage.isAdminStaff` | Role mapped from `staff_users` after login | PARTIAL |
| Complaint submission (resident) | localStorage | `insert` + child inserts | PARTIAL |
| Complaint submission (guest) | localStorage | INSERT policy denies anon (`auth.uid()` null) | **BLOCKED** (M2 Edge Function) |
| Photo upload | Data URL in localStorage | Private bucket + signed URL helpers | PARTIAL |
| Complaint tracking | localStorage lookup | No live lookup/RPC | MISSING (M2) |
| Resident complaint list | localStorage | `fetchResidentComplaints` exists, unused | PARTIAL |
| Staff complaint list | localStorage | `fetchStaffComplaints` exists, unused | PARTIAL |
| Staff status update | localStorage | No Supabase write | MISSING |
| Internal notes | localStorage | No live write/read | MISSING |
| Water schedules | localStorage | `fetchWaterSchedules` exists, unused; no writes | PARTIAL |
| Announcements / village updates | localStorage | `fetchVillageUpdates` exists, unused; no writes | PARTIAL |
| Offline queue | localStorage | Async sync uses live create path | PARTIAL |

---

## 3. Complaint submission flow (live)

`NewComplaintForm` → `storage.createComplaintAsync`:
1. If configured, call `supabaseService.createComplaintOnline`.
2. Insert `complaints` with a client-generated id/token (M1 trigger will
   overwrite both).
3. Read the returned row id; validate `^#GR[0-9]{6,}$`.
4. Insert `complaint_status_events` and `complaint_attachments` with the
   **server id**.
5. Store the mapped complaint in localStorage for the local UI.

**Static status:** the M1 transition fix is correct (server id used for
children; invalid id aborts).

**Runtime status:** NOT VERIFIED.

**Gaps:**
- Guest submission is denied by the current complaints INSERT policy
  (M2 Edge Function required).
- Child-insert errors are ignored (`await` without checking `error`).
- Photo storage path still embeds the client id (`uploadComplaintPhoto`
  receives `newId`); cosmetic, M2 aligns it.
- If the complaint insert succeeds but a child insert fails, the UI still
  reports success. Needs error propagation.

---

## 4. Tracking flow

`TrackComplaint.tsx` calls `storage.getPublicComplaintByIdOrToken(q)`,
which searches localStorage only. A complaint created live on the same
device is cached locally, so tracking appears to work; another device or a
cleared browser cannot find it.

**Required:** M2 Edge Function/RPC that takes the tracking token, validates
it server-side, rate-limits, and returns only the public projection.

**Status:** MISSING / blocked on M2.

---

## 5. Staff update flow

`StaffComplaintDetail` calls `storage.updateComplaintByStaff`, which mutates
localStorage and creates local events/public updates. There is no Supabase
write and no live refresh.

**Required:** a service method to `update` the complaint, insert status
events/internal notes/public updates, with RLS-backed role checks, then
refetch. Also an immutable-column trigger (M3/M4).

**Status:** MISSING.

---

## 6. Water schedules and announcements

`storage.getWaterSchedules/saveWaterSchedule/updateWaterScheduleStatus` and
`storage.getAnnouncements/saveAnnouncement/publishVillageUpdate` are local
only. Service read methods exist but are unused.

**Status:** live MISSING; demo COMPLETE.

---

## 7. Authentication details and blockers

| Flow | Implementation | Issue |
|---|---|---|
| Resident phone login | `signInWithPassword` with `resident.<phone>@gramreport.org` | Works only if the auth user exists; no live signup path |
| Resident ID login | Pre-auth `select` on `residents` by `resident_id` | RLS returns no row before login → "not found" |
| Resident signup | Explicitly disabled | SMS/OTP provider not configured |
| Staff login | Pre-auth `select` on `staff_users`, then auth email `staff.<id>@gramreport.org` | Pre-auth select is RLS-blocked → "staff account not found" |
| Staff provisioning | Not implemented | Staff auth users must be created manually |
| Sign-out | `supabase.auth.signOut()` exists | Not obviously wired into the UI logout path |

These are **functional blockers**, not just missing polish. They should be
fixed server-side (RPC/Edge Function) rather than by weakening RLS.

---

## 8. Required Vitest + React Testing Library coverage

No test framework is installed (no `test` script, no `vitest`, no RTL).
Do not install without separate approval. Priority order:

### P0 — safety-critical
1. `scripts/check-env.mjs`: staging rejects production ref; production
   rejects staging ref; secret/service-role key rejected; demo mode allowed
   only in development.
2. `storage.createComplaintAsync`: demo path unchanged; live path uses
   server-returned id; live error falls back safely; duplicate handled.
3. `supabaseService.createComplaintOnline`: malformed/missing returned id
   aborts child inserts; children use the server id; guest path behaviour.
4. `TrackComplaint`: malformed token, not found, found (demo); future live
   adapter.

### P1 — user-visible correctness
5. `LoginPortal`: resident phone success/failure, resident ID failure,
   staff success/failure, role-based tab visibility.
6. `OfflineNoticeBar` + `syncOfflineQueueAsync`: success, partial failure,
   queue retained, count reported.
7. `StaffComplaintDetail`: status update, resolution validation, role
   enforcement (demo), and future live service.
8. `CreateEditWaterSchedule` / `StaffAnnouncements`: create/update flows.

### P2 — regression
9. `App.tsx` tab gating for each role.
10. i18n key coverage for new error messages.
11. DB-level tests (pgTAP or a disposable Supabase branch) for RLS policies
    and M1 triggers — separate from Vitest.

**Suggested minimal setup (not executed):** `vitest`, `@testing-library/react`,
`@testing-library/user-event`, `jsdom`, plus a `test` script. Requires
explicit approval.

---

## 9. Smallest required implementation tasks after M1–M5

Ordered by dependency and risk. Each task should preserve demo mode.

### P0 — live pilot blockers
1. **Guest submission Edge Function** (`submit-complaint`): server-side
   validation, rate limiting, `service_role` only on the server, returns
   the created id/token. Update `createComplaintOnline` to call it for
   guests while residents can keep direct insert.
2. **Tracking Edge Function/RPC** (`get-public-complaint`): token input,
   constant-time lookup, rate limit, public projection only. Replace the
   local-only lookup in `TrackComplaint`.
3. **Live data bootstrap in `App.tsx`**: when configured, fetch complaints
   and related data from Supabase; keep localStorage as the demo/offline
   cache. Add `VITE_DATA_SOURCE` (`demo` | `supabase`) for explicit control.
4. **Staff live updates**: service method + UI call to update status,
   append events/public updates/internal notes; refetch after write.
5. **Fix pre-auth lookups**: move resident-ID and staff-ID resolution to
   server-side RPC/Edge Functions; do not relax `staff_users`/`residents`
   RLS.

### P1 — operational completeness
6. Water schedule live read/write.
7. Announcements/village updates live read/write.
8. Signed photo URL rendering + storage path alignment.
9. Persist the server-returned complaint into the local cache after offline
   sync; surface child-insert failures.
10. Wire `supabase.auth.signOut()` into the logout flow.

### P2 — quality
11. Error boundaries and retry/backoff for live reads.
12. Telemetry/audit hooks for failed writes.
13. Test suite from section 8.

---

## 10. Demo/localStorage preservation rules

- `storage.*` remains the default when credentials are absent.
- No live-only code path may throw in demo mode.
- Any new data source switch must default to demo.
- Do not delete demo seed data or demo accounts.
- Keep the existing `#GR######` id format and tracking UI.

**Status:** demo mode untouched by this audit.
