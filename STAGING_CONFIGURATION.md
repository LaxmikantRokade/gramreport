# Staging Environment Configuration — GramReport

**Status:** configuration documentation only.
No SQL was executed, no migration was applied, no database was connected,
and nothing was deployed.

This guide covers the frontend/public configuration for local development,
staging and production. Database migration steps are separate and require
explicit approval.

Related documents:

- `supabase/verification/STAGING_BOOTSTRAP_RUNBOOK.md` — fresh-DB plan,
  ordered commands, database password/connection guide
- `supabase/verification/MIGRATION_AUDIT.md` — migrations 1–7 audit
- `supabase/verification/M1_STAGING_RUNBOOK.md` — M1 procedure
- `supabase/verification/M1_EXECUTION_RECORD.md` — M1 result template
- `supabase/verification/FRONTEND_READINESS.md` — live-UI gaps

---

## 1. Project identities

| Environment | Project ref | API URL | Notes |
|---|---|---|---|
| **Production** | `ejpebuuingchdmffcpfn` | `https://ejpebuuingchdmffcpfn.supabase.co` | Never modify without separate approval |
| **Staging** | `qzthsumimxdcgssywdoj` | `https://qzthsumimxdcgssywdoj.supabase.co` | `ap-northeast-2` (Seoul), Nano, Healthy |
| **Local** | — | `http://127.0.0.1:54321` | `npx supabase start` (optional) |

Project refs are public identifiers, not secrets. API keys and database
passwords are **not** recorded in this repository.

---

## 2. Which files hold configuration

| File | Tracked in git? | Purpose |
|---|---|---|
| `.env.example` | **Yes** | Placeholders and documentation only |
| `.env.development.local` | No | Local dev (`npm run dev`) |
| `.env.staging.local` | No | Staging build (`npm run build:staging`) |
| `.env.production.local` | No | Production build (`npm run build:production`) |
| `.env.local` | No | Loaded in **every** mode — avoid it |

`.gitignore` ignores `.env`, `.env.*` and `*.local`, and re-allows only
`.env.example`. Real values can never be committed by accident.

### Vite load order (last one wins)

```
.env  <  .env.local  <  .env.[mode]  <  .env.[mode].local
```

Because `.env.local` applies to **all** modes, leaving production
credentials there is the most likely way to mispoint a staging build.
Use mode-specific `.local` files only.

---

## 3. Public vs secret

| Variable / value | Public? | Where it belongs |
|---|---|---|
| `VITE_SUPABASE_URL` | Yes | Mode-specific env file |
| `VITE_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`) | Yes (RLS-protected) | Mode-specific env file |
| `VITE_SUPABASE_ANON_KEY` (legacy JWT) | Yes (RLS-protected) | Mode-specific env file |
| `VITE_SUPABASE_STORAGE_BUCKET` | Yes | Mode-specific env file |
| Database password | **No** | Password manager only |
| `service_role` key / `sb_secret_…` | **No** | Server-side only |
| `SUPABASE_ACCESS_TOKEN` | **No** | CLI environment / password manager |
| SMTP, Twilio, OTP provider credentials | **No** | Supabase Dashboard secrets |

Every `VITE_*` value is compiled into the browser bundle. Anything secret
placed there is effectively published.

---

## 4. Required frontend variables

Only two values are required today. `src/services/supabaseClient.ts`
reads the URL and the publishable key (with `VITE_SUPABASE_ANON_KEY` as a
legacy fallback). If either is missing or still a placeholder, the app
runs in local demo mode.

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_<from-dashboard>
```

`VITE_DATA_SOURCE` is reserved for the later live-mode integration phase;
current code does not read it yet.

---

## 5. Setup steps (operator, manual)

> Never paste real keys, passwords or connection strings into chat, a
> ticket, or git. Copy values directly from the Supabase Dashboard.

### Step 0 — Production `.env.local` (DONE)

The old `.env.local` pointed at the **production** project. It has been
renamed to `.env.production.local`, byte-for-byte unchanged, so it is now
loaded only during production builds. `.env.local` no longer exists.

Verify only that the files exist (do not print their contents):

```bash
ls -la .env*
```

### Step 1 — Local demo mode (no backend)

No env file needed. With no credentials the app runs in localStorage demo
mode.

### Step 2 — Local development against staging

Create `.env.development.local`:

```env
VITE_SUPABASE_URL=https://qzthsumimxdcgssywdoj.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_<staging-publishable-key>
VITE_SUPABASE_STORAGE_BUCKET=complaint-photos
```

Then run `npm run env:check:development` and `npm run dev`.

### Step 3 — Staging build

`.env.staging.local` is present and pins the staging URL
(`https://qzthsumimxdcgssywdoj.supabase.co`) together with the staging
publishable key (`sb_publishable_…`, a public value). Never put a database
password, `service_role` key or `sb_secret_…` in this file.

`npm run env:check:staging` passes for this configuration (verified
2026-11-14). Then:

```bash
npm run env:check:staging
npm run build:staging
```

`build:staging` runs the guard first and refuses to build on a mismatch.

### Step 4 — Production build

Create `.env.production.local` with the production URL and publishable
key. Then:

```bash
npm run env:check:production
npm run build:production
```

Deployment is out of scope here and needs separate approval.

---

## 6. Mispointing guard

`scripts/check-env.mjs` resolves the same env files Vite would use and
**fails the build** when:

- a staging build resolves the production project ref (and vice versa);
- a live mode has no URL or key;
- the URL is not a `<ref>.supabase.co` host (localhost allowed only in
  development);
- `VITE_SUPABASE_PUBLISHABLE_KEY` contains `sb_secret_…` or a
  `service_role` JWT — a privileged key must never reach the browser.

```bash
npm run env:check:development
npm run env:check:staging
npm run env:check:production
```

The guard prints the mode, project ref and key type only — never the key
value. It performs no network or database access.

Limitation: publishable keys are opaque, so the guard cannot prove that a
key belongs to the same project as the URL. Confirm the pair in the
Supabase Dashboard once per environment.

---

## 7. Current repository hazards (fix before any staging work)

1. ~~**`.env.local` points at production.**~~ **Resolved:** it was renamed
   to `.env.production.local`, which is only loaded for production builds.
   `.env.staging.local` now exists with the staging URL and publishable
   key; `npm run env:check:staging` passes.
2. ~~**The Supabase CLI is linked to production.**~~ **Resolved locally:**
   `supabase/.temp/project-ref` now contains `qzthsumimxdcgssywdoj`. The
   link command exited non-zero with `environment: unverified` because no
   database password was supplied; the project metadata is staging.
   Re-verify before every CLI operation:

   ```bash
   cat supabase/.temp/project-ref   # must show qzthsumimxdcgssywdoj
   ```

   **Never run `supabase db push`.** It would apply M1 along with 1–7.
   Use the file-by-file plan in
   [`supabase/verification/STAGING_BOOTSTRAP_RUNBOOK.md`](./supabase/verification/STAGING_BOOTSTRAP_RUNBOOK.md).
3. **`supabase/config.toml` references `./seed.sql`, which does not exist.**
   `npx supabase db reset` will fail locally until the seed file is added
   or the reference is removed. This is pre-existing and was not changed.
4. **No git remote is configured**, so nothing is pushed automatically.

---

## 8. Staging project setup checklist (Dashboard)

These are settings, not migrations. Do them before the first staging run:

- [ ] Confirm the project is `qzthsumimxdcgssywdoj`, region `ap-northeast-2`,
      plan Nano, status Healthy.
- [ ] Store the **staging** database password in the team password manager.
      It is not stored yet — do not attempt a database connection before
      this is confirmed.
- [ ] Record the staging project URL and publishable key in the password
      manager (public values, but keep them paired correctly).
- [ ] Authentication → URL Configuration: set Site URL to the staging
      frontend origin (or `http://localhost:3000` during local testing)
      and add matching redirect URLs.
- [ ] Authentication → Providers: keep Phone OTP disabled until an SMS
      provider is configured. Configure email as needed.
- [ ] Confirm migrations 1–7 have **not** been applied yet; applying them
      is a separate, approved step.
- [ ] Do not apply M1 until the staging runbook and checklist are followed.

---

## 9. Verification commands (no database access)

```bash
# Confirm real env files are ignored
git check-ignore -v .env.staging.local .env.production.local

# Confirm only the template is tracked
git ls-files | grep -E '(^|/)\.env'

# Validate the resolved configuration for a mode
npm run env:check:staging

# Build only (no deploy)
npm run build:staging
```

`.env.staging.local` is present with the staging URL and publishable key,
so `env:check:staging` passes. The guard binds the URL to
`qzthsumimxdcgssywdoj` and rejects production refs; it cannot prove that an
opaque publishable key belongs to the same project, so confirm the pair in
the Dashboard once. No secret values are recorded in this repository.

---

## 10. Safety rules

- No migrations or SQL are run as part of environment configuration.
- No database connection is made until the staging password is securely
  stored and a separate approval is given.
- Production settings and secrets are never modified or printed.
- `service_role`, `sb_secret_…`, database passwords and access tokens are
  never placed in `VITE_*` variables or committed.
