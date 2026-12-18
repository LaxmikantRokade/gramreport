# M2b — Guest complaint submission (design & threat model)

Status: **prepared, NOT APPLIED / NOT DEPLOYED**.
Migration: `supabase/migrations/20261112000002_m2b_guest_submission.sql`.
Edge Function: `supabase/functions/submit-guest-complaint/index.ts`.
Shared validation: `supabase/functions/_shared/guestSubmission.ts`.

---

## 1. Why this exists

Migrations 1–7 allow complaints to be inserted only by an authenticated user.
M2 tightens that policy to `reporter_auth_uid = auth.uid()`. A signed-out
citizen therefore cannot write to `public.complaints` directly, and that is
intentional.

GramReport still needs a guest path: a citizen can file a complaint before
creating an account, then use the 128-bit tracking token to follow it.

M2b adds exactly one controlled write path:

```
Browser (no session)
  → POST /functions/v1/submit-guest-complaint
      → validate payload + magic bytes
      → hashed-IP rate limit (5 / 10 min)
      → upload photo to private bucket (service role)
      → create_guest_complaint(...)  (one transaction)
          → complaint + initial public event + attachment metadata
  → 200 { complaint, isDuplicate }
```

There is **no anonymous INSERT policy**. The database function is executable
only by `service_role`.

---

## 2. Objects created

| Object | Purpose | Grants |
|---|---|---|
| `private.public_submission_rate_limit` | hashed client key + 10-minute counter | none (RLS on; no anon/auth grants) |
| `public.consume_public_submission_attempt(text)` | internal limiter, 5 attempts / 10 min | `service_role` only |
| `public.create_guest_complaint(...)` | atomic complaint + event + attachment insert | `service_role` only |

Both functions are `SECURITY DEFINER` with `set search_path = ''` and fully
schema-qualified references.

---

## 3. Authorization matrix

| Caller | Direct `INSERT` | `create_guest_complaint` | `consume_public_submission_attempt` | Read rate-limit table |
|---|---|---|---|---|
| `anon` | DENIED (RLS) | DENIED | DENIED | DENIED |
| `authenticated` | own row only (M2 policy) | DENIED | DENIED | DENIED |
| `service_role` | allowed (bypasses RLS) | ALLOWED | ALLOWED | ALLOWED |
| Edge Function | uses `service_role` | ALLOWED | ALLOWED | ALLOWED |

---

## 4. Input validation (two layers)

The Edge Function and the SQL function both enforce:

| Field | Rule |
|---|---|
| `villageId` | `^[a-z0-9][a-z0-9-]{0,99}$`, must satisfy the FK |
| `category` | `road, water, electricity, waste, cleanliness, other` |
| `priority` | `normal, high, urgent` |
| `title` | 5–255 characters after trim |
| `description` | 10–5000 characters after trim |
| `ward` | 1–100 characters |
| `landmark` | optional, ≤255 characters |
| `reporterName` | optional, ≤255; defaults to `नागरिक (Guest)` |
| `reporterPhone` | optional, exactly 10 digits after normalisation |
| `idempotencyKey` | `^[A-Z]{2,16}-[0-9]{10,}-[0-9a-f]{32}$` |
| `latitude` / `longitude` | optional, valid WGS-84 ranges |
| photo | JPEG/PNG/WebP, magic bytes must match, ≤2 MB decoded, path `guest/<uuid>.<ext>` |

The client additionally downscales to 1600 px and re-encodes to JPEG before
sending (`src/services/images.ts`). This keeps the base64 body under the
Edge Function limit and keeps offline drafts inside `localStorage` quota.

---

## 5. Abuse and privacy analysis

| Risk | Control |
|---|---|
| Spam / flood | 5 submissions per 10 minutes per hashed client key; HTTP 429 (`PT429`) |
| IP spoofing to rotate the key | right-most `X-Forwarded-For` only, then `x-real-ip`, then `cf-connecting-ip` |
| Raw IP retention | never stored; SHA-256(IP + server pepper + namespace) |
| Duplicate submissions on retry | client idempotency key + `UNIQUE(client_submission_id)` + atomic replay check |
| Reading someone else's complaint via a guessed idempotency key | replay only returns rows with `reporter_auth_uid IS NULL`; resident rows raise `23505` |
| Malicious file upload | magic-byte sniffing, MIME allowlist, 2 MB cap, private bucket, random path |
| Orphaned photos | uploaded photo is deleted when the database insert fails or the request is a replay |
| Oversized request body | `content-length` cap 3.5 MB and decoded photo cap 2 MB |
| Cross-site abuse | `ALLOWED_ORIGINS` allowlist; production must not use `*` |
| PII leak to the public | public tracking still uses M2 RPCs, which omit name/phone/coordinates/photos/internal notes |
| SQL injection | parameterised PostgREST RPC + strict regex/length checks |
| Function misuse by anon | no `EXECUTE` grant to `anon`/`authenticated`; asserted in the migration |

Residual risks:

- A determined attacker with many IPs can still create up to 5 complaints per
  IP per 10 minutes. Add a global daily cap or CAPTCHA if abuse appears.
- The Edge Function depends on `PUBLIC_SUBMISSION_PEPPER`. Rotating it resets
  all rate-limit buckets.
- Photo content is not scanned for malware. The bucket is private and served
  through short-lived signed URLs, but a moderation step is still advisable.
- There is no email/SMS verification for guests. The tracking token is the only
  proof of ownership.

---

## 6. Apply order

1. Migrations 1–7 (bootstrap Go/No-Go).
2. M1 (`20261111000001_m1_secure_tracking_tokens.sql`).
3. M1b: prove `legacy_tokens = 0`.
4. M2 (`20261112000001_m2_public_tracking.sql`).
5. **M2b** (`20261112000002_m2b_guest_submission.sql`).
6. Deploy `submit-guest-complaint` with JWT verification **enabled**.
7. Set Edge Function secrets:
   - `PUBLIC_SUBMISSION_PEPPER` (long random, ≥32 bytes)
   - `ALLOWED_ORIGINS` (exact production + staging origins, comma-separated)
8. Enable `VITE_DATA_SOURCE=supabase` only after M2/M2b and the function pass
   their post-checks.

Pre-check: `supabase/verification/05_m2b_pre.sql` (read-only).
Post-check: `supabase/verification/06_m2b_post.sql` (catalog + transactional
smoke test, all rolled back).

---

## 7. Rollback

1. Disable/remove the Edge Function first (otherwise guest submissions fail
   with 404 and are surfaced to the user).
2. Run the rollback block from the migration header:
   `drop function public.create_guest_complaint(...)`,
   `drop function public.consume_public_submission_attempt(text)`,
   `drop table private.public_submission_rate_limit`.
3. No complaint rows are deleted. Existing guest complaints remain readable by
   staff and by their tracking token through M2.

---

## 8. Verification evidence (static only)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npx vitest run` | PASS — 9 files / 65 tests, including guest validation, image byte and M2b invariant tests |
| `npm run build` | PASS — production bundle builds |
| Migration SQL parsed with `pgsql-parser` | PASS — 18 statements |
| `05_m2b_pre.sql` / `06_m2b_post.sql` parsed with `pgsql-parser` after stripping psql meta-commands | PASS — 5 and 12 statements |
| Runtime apply / RLS / Edge Function deploy | **NOT DONE** (needs approval, staging credentials and Supabase CLI) |
