# M2 — Public Tracking RPCs and Complaint Privacy Fix

**Status:** design + migration file prepared. **NOT APPLIED.**
No database was contacted. No migration was executed. No row was written.
**Target migration:** `supabase/migrations/20261112000001_m2_public_tracking.sql`
**Depends on:** migrations 1–7, M1, and M1b (`legacy_tokens = 0`).

---

## 1. The vulnerability being fixed

Migration 3 created this policy on `public.complaints`:

```sql
CREATE POLICY "Anyone can view complaint status by exact tracking token"
    ON public.complaints FOR SELECT
    USING (tracking_token IS NOT NULL);
```

`tracking_token` is `NOT NULL` on every row, so the predicate is always true.
Any caller with the public anon key could run:

```ts
supabase.from('complaints').select('*')
```

and receive **every complaint** — name, phone, description, ward, landmark,
staff assignment, resolution note and internal identifiers. The policy name
described the intended behaviour, but the expression did not implement it.
Filtering by token in the browser does not help: the rows were already sent.

Two sibling policies had the same class of defect:

| Table | Old policy | Effect |
|---|---|---|
| `complaint_status_events` | `USING (is_public = TRUE)` | Any anon caller could read every public event for every complaint |
| `complaint_public_updates` | `USING (TRUE)` | Any anon caller could read every public update |

The child tables leak complaint IDs and narrative even if `complaints` is
fixed. M2 must close all three paths, not only the first one.

---

## 2. Threat model

| Actor | Capability | Must not be able to |
|---|---|---|
| Anonymous visitor | Public anon key, no JWT | List complaints, read another resident's complaint by ID, read internal notes, enumerate status events |
| Token holder | One valid `TRK-<32 hex>` token | Use that token to read any other complaint; see reporter phone/name, coordinates, photos, internal notes |
| Resident (authenticated) | Own JWT | Read another resident's complaint, forge a complaint attributed to someone else, forge status events on another complaint |
| Staff (authenticated) | Staff JWT | Read/write complaints outside their village; read another village's events; act before `is_active` |
| Attacker with scripts | Many requests | Brute-force tokens, enumerate IDs, exhaust the database through the tracking endpoint |

**Non-goal:** hiding data from the database owner, `service_role`, or a
compromised server. Those are trusted by definition.

---

## 3. Design

### 3.1 Token is the only public credential

The public route accepts exactly one value: a 128-bit token in the format

```text
^TRK-[0-9a-f]{32}$
```

- Uppercase input is normalised to lowercase.
- Any other value returns an empty result set. The response shape and timing
  are the same for malformed, unknown and legacy tokens.
- The short `#GR######` complaint ID is **not** a public credential. It is
  only available to the owning resident or village staff through normal RLS.
- The token is sent in the JSON body of a PostgREST RPC call, never in a URL
  query string, so it is less likely to appear in access logs or Referer
  headers.

### 3.2 Two SECURITY DEFINER RPCs

Both functions are `SECURITY DEFINER` with `SET search_path = ''` and fully
schema-qualified references. They read the tables as the definer, so `anon`
never needs table `SELECT`.

#### `public.get_public_complaint(p_token text)`

Returns at most one row:

| Column | Notes |
|---|---|
| `id` | Complaint reference, shown to the token holder |
| `village_id` | Public village identifier |
| `category`, `priority`, `status` | Workflow fields |
| `title`, `description`, `ward`, `landmark` | The complaint itself |
| `assigned_department`, `assigned_staff_name` | Public accountability fields |
| `resolution_note` | Public resolution text |
| `created_at`, `updated_at` | Timestamps |

Deliberately **not** returned: `reporter_name`, `reporter_phone`,
`reporter_auth_uid`, `latitude`, `longitude`, `photo_storage_path`,
`resolution_photo_storage_path`, `assigned_staff_id`, internal notes,
attachment metadata.

#### `public.get_public_timeline(p_token text)`

Returns a unified, chronological list capped at 500 rows:

| Column | Source |
|---|---|
| `entry_kind` | `event` or `update` |
| `entry_id` | UUID of the source row |
| `event_type` | Status event type, or `public_note` for an update |
| `actor_name`, `actor_role` | Public author fields |
| `description` | Event description or update message |
| `created_at` | Source timestamp |

Only `complaint_status_events.is_public = TRUE` events and
`complaint_public_updates` rows are returned. Internal notes are never
included.

### 3.3 Rate limiting

A private table stores only a **hashed client key**, the one-minute window and
a counter:

```text
private.public_tracking_rate_limit
  client_hash text
  window_start timestamptz
  attempt_count integer
  primary key (client_hash, window_start)
```

- Limit: **60 attempts per minute per client key**.
- Both RPCs consume one attempt before validating the token, so an attacker
  cannot use response differences to learn whether a token exists.
- The raw IP is never stored. The key is
  `sha256(ip || '|gramreport-public-tracking-v1')`.
- `X-Forwarded-For` is read from the **right-most** entry, because proxies
  append the peer they observed; the left-most entry is client-controlled and
  spoofable. `X-Real-IP` and `CF-Connecting-IP` are fallbacks.
- Rows older than 10 minutes are pruned opportunistically (2% of calls).
- Exceeding the limit raises SQLSTATE `PT429`, which PostgREST maps to HTTP
  429. The message does not mention the token.

**Limitations:** IP-based limiting is best-effort. A distributed attacker or
a client that can forge the trusted proxy headers can spread requests across
keys. The primary protection against enumeration is the 128-bit token space;
rate limiting protects availability. A global circuit breaker and CAPTCHA are
future work.

### 3.4 Policy changes

| Table | Change |
|---|---|
| `complaints` | Drop the token-only SELECT policy. Keep resident-own and staff-village policies. Replace the insert policy with `reporter_auth_uid = auth.uid()` so a caller cannot attribute a complaint to someone else. |
| `complaint_status_events` | Drop public-read-all and any-staff-read-all. Add resident-own public read and staff-village read. Inserts: village staff may add any event; the owning resident may add only the initial `submitted` event. |
| `complaint_public_updates` | Drop public-read-all and any-staff-insert. Add complaint-scoped read and village-staff insert. |

The public RPCs still return public events/updates to a token holder even
though `anon` has no direct table access.

### 3.5 Grants

- `anon` loses `SELECT` on `complaints`, `complaint_status_events`,
  `complaint_public_updates`, `complaint_attachments` and
  `complaint_internal_notes`.
- `anon` and `authenticated` get `EXECUTE` on the two public RPCs only.
- The internal limiter is revoked from `PUBLIC`, `anon` and `authenticated`.
- The `private` schema and table are revoked from `PUBLIC`, `anon` and
  `authenticated`.
- The migration's post-condition block fails the migration if any of these
  invariants is false.

Defence in depth: even if a future policy is written incorrectly, `anon`
cannot read the complaint tables directly because the table privilege is
gone.

---

## 4. Authorization matrix after M2

| Action | Anonymous | Resident (own) | Resident (other) | Village staff | Other-village staff |
|---|---|---|---|---|---|
| Track by token (RPC) | Yes | Yes | Yes (token is the grant) | Yes | Yes |
| Read complaint row by ID | No | Yes | No | Yes (own village) | No |
| Read public events | No direct table access | Yes (own, public) | No | Yes (own village) | No |
| Read internal notes | No | No | No | Yes (own village) | No |
| Insert complaint | No | Yes (own uid) | No | Yes (own uid) | Yes (own uid) |
| Insert `submitted` event | No | Yes (own complaint) | No | Yes | Yes (own complaint) |
| Insert other event | No | No | No | Yes (own village) | No |
| Insert public update | No | No | No | Yes (own village) | No |
| Update complaint | No | No | No | Yes (own village) | No |

---

## 5. Apply order and gates

M2 is **not** part of the 1–7 bootstrap. The required order is:

1. Backup + verified restore point.
2. Apply and verify migrations 1–7.
3. Apply and verify M1.
4. Apply M1b (or otherwise prove `legacy_tokens = 0`).
5. Run `03_m2_pre.sql` (read-only) and record the output.
6. Obtain explicit approval for M2 (DDL/ACL changes).
7. Apply `20261112000001_m2_public_tracking.sql` as a single transaction.
8. Run `04_m2_post.sql` (catalog checks + transactional smoke test).
9. Only then wire the frontend tracking screen to the RPCs.

**Hard preflight in the migration:**

- All five complaint tables exist.
- `extensions.digest(text, text)` exists.
- `auth.uid()` and `public.is_staff(text)` exist.
- Every `tracking_token` matches `^TRK-[0-9a-f]{32}$`; otherwise the
  migration aborts with a count of legacy tokens.
- The migration role can bypass RLS or owns all three read tables with
  `FORCE ROW LEVEL SECURITY` off.

**Do not** run M2 before M1b. The RPC only accepts 128-bit tokens; legacy
`TRK-1234-422` values would stop working, and silently breaking tracking is
worse than a clear gate.

---

## 6. Verification

### 6.1 Static checks (run now)

```bash
npx vitest run src/services/__tests__/m2Migration.test.ts
```

The test asserts that the migration:

- drops the leaky policy and contains no token-only predicate;
- defines both RPCs as `SECURITY DEFINER` with an empty `search_path`;
- revokes the internal limiter and grants only the public RPCs;
- removes anon `SELECT` on every complaint table;
- keeps the rate-limit table private and RLS-protected;
- never returns reporter PII, coordinates, photos or internal notes;
- contains no destructive statement against complaint data;
- refuses legacy tokens;
- calls the limiter in both RPCs;
- replaces the public child-table policies;
- scopes complaint inserts to `auth.uid()`.

The outer SQL was also parsed with `pgsql-parser` (PostgreSQL 17 grammar):
**42 statements parsed, 0 syntax errors.** PL/pgSQL bodies are not executed
by that parser, so runtime validation still requires a database.

### 6.2 Read-only preflight

`supabase/verification/03_m2_pre.sql` reports:

- complaint-table existence and row counts;
- legacy token count (must be 0);
- current policies on the three tables;
- anon/authenticated table privileges;
- function privileges and `proconfig`;
- presence of `extensions.digest`, `auth.uid()`, `public.is_staff(text)`.

### 6.3 Transactional post-check

`supabase/verification/04_m2_post.sql` runs in one transaction and rolls
back. It checks:

- the token policy is gone and no token-only predicate remains;
- the RPCs are `SECURITY DEFINER`, `search_path` empty, correct grants;
- anon has no table `SELECT`;
- the private table exists with RLS and no public grants;
- a real complaint can be looked up by token and returns no PII columns;
- a wrong token returns zero rows;
- the timeline returns public events/updates but not internal notes;
- the 61st request in a window returns `PT429`;
- anon can call the RPC but cannot `SELECT` the table directly.

No row persists after the rollback.

---

## 7. Why not fix the policy in place?

The project rule is that migrations 1–7 and M1 are immutable. Rewriting
history would make already-applied databases diverge from the repository and
would not help environments that already ran migration 3. A new, additive
migration is the only safe correction. The old policy is dropped by name, so
the fix is explicit and reviewable.

---

## 8. Rollback

Apply only with approval, in a transaction:

```sql
-- 1. Remove the new API.
drop function if exists public.get_public_timeline(text);
drop function if exists public.get_public_complaint(text);
drop function if exists public.consume_public_tracking_attempt();

-- 2. Remove private rate-limit storage.
drop table if exists private.public_tracking_rate_limit;
drop schema if exists private;

-- 3. Restore the migration-3 read policies exactly.
drop policy if exists "Residents can read public events of their own complaints"
  on public.complaint_status_events;
drop policy if exists "Staff can read all events in their village"
  on public.complaint_status_events;
drop policy if exists "Village staff or owning resident can insert status events"
  on public.complaint_status_events;

create policy "Public status events are readable"
  on public.complaint_status_events for select using (is_public = true);
create policy "Staff can view all status events"
  on public.complaint_status_events for select using (public.is_staff());
create policy "Staff and system can insert status events"
  on public.complaint_status_events for insert
  with check (public.is_staff() or auth.uid() is not null);

drop policy if exists "Public updates are readable with the complaint"
  on public.complaint_public_updates;
drop policy if exists "Village staff can insert public updates"
  on public.complaint_public_updates;

create policy "Public updates are readable by everyone"
  on public.complaint_public_updates for select using (true);
create policy "Staff can insert public updates"
  on public.complaint_public_updates for insert
  with check (public.is_staff());

drop policy if exists "Authenticated users can submit their own complaints"
  on public.complaints;
create policy "Authenticated users can submit complaints"
  on public.complaints for insert
  with check (reporter_auth_uid = auth.uid() or auth.uid() is not null);

create policy "Anyone can view complaint status by exact tracking token"
  on public.complaints for select using (tracking_token is not null);

-- 4. Restore the migration-7 grants.
grant select on table public.complaints               to anon;
grant select on table public.complaint_status_events  to anon;
grant select on table public.complaint_public_updates to anon;
grant select on table public.complaint_attachments    to anon;
grant select on table public.complaint_internal_notes to anon;
```

Rolling back re-opens the vulnerability. Treat it as an emergency-only
operation and restore the backup instead if data integrity is in doubt.

---

## 9. Residual risks and out of scope

| Risk | Status |
|---|---|
| Public complaint photos | Not exposed by M2. They need a signed-URL Edge Function that checks the token, plus a separate privacy review. |
| Guest complaint submission | Still denied by RLS for `anon`. Requires an Edge Function with the service role and strict validation/rate limiting. |
| Legacy weak tokens | Hard-gated. M1b must retire them before M2. |
| IP spoofing / distributed rate-limit bypass | Best-effort per-IP limit. 128-bit tokens remain the main defence. Add a global circuit breaker later. |
| `SECURITY DEFINER` helper functions from migrations 1–3 lack `search_path` | Existing issue; M2 uses fixed `search_path` for its own functions. M5 should harden the helpers. |
| Storage policy "Authorized staff can read complaint photos" is not village-scoped | Existing issue; M4/M5. |
| No CAPTCHA / proof-of-work | Future abuse-control layer; not a substitute for RLS. |
| Token in client analytics/logs | The app must never log the token. Send it only in the RPC body. |
| Multi-village admins | M6. M2 staff policies are village-scoped. |

---

## 10. Files

```text
supabase/migrations/20261112000001_m2_public_tracking.sql   (new)
supabase/verification/M2_PUBLIC_TRACKING_DESIGN.md           (new)
supabase/verification/03_m2_pre.sql                          (new)
supabase/verification/04_m2_post.sql                         (new)
src/services/__tests__/m2Migration.test.ts                   (new)
supabase/verification/MIGRATION_AUDIT.md                     (updated)
supabase/README.md                                           (updated)
supabase/verification/STAGING_BOOTSTRAP_RUNBOOK.md           (updated)
```

No migration 1–7 or M1 file was modified.
