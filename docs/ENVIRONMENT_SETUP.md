# Environment Configuration Guide

GramReport separates local development, Staging, and Production strictly through Vite mode files and [`scripts/check-env.mjs`](../scripts/check-env.mjs).

## Tracked vs Untracked Files

| File | Tracked in Git | Purpose |
|---|---|---|
| `.env.example` | Yes | Placeholder template only — never add real keys |
| `.env.development.local` | No (ignored) | Optional local dev overrides (`npm run dev`) |
| `.env.staging.local` | No (ignored) | Staging Supabase config (`npm run build:staging`) |
| `.env.production.local` | No (ignored) | Production build config (`npm run build:production`) |
| `.env.local` | No (ignored) | Loaded in all Vite modes — avoid mixing environments here |

## Required & Optional Frontend Variables (`VITE_*`)

| Variable | Demo Mode | Staging / Live Mode | Description |
|---|---|---|---|
| `VITE_DATA_SOURCE` | `demo` | `supabase` | Explicit opt-in. Defaults to `demo`; never silently falls back from `supabase` to `demo`. |
| `VITE_SUPABASE_URL` | Omit or placeholder | `https://<project-ref>.supabase.co` | Public Supabase API URL (`qzthsumimxdcgssywdoj` for Staging, `ejpebuuingchdmffcpfn` for Production). |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Omit or placeholder | `sb_publishable_...` | Public publishable key protected by PostgreSQL RLS. Legacy `VITE_SUPABASE_ANON_KEY` also works. **Never use `service_role` or `sb_secret_*`.** |
| `VITE_SUPABASE_STORAGE_BUCKET` | `complaint-photos` | `complaint-photos` | Private Supabase Storage bucket name for complaint photos. |

## Environment Guard (`scripts/check-env.mjs`)

Run the guard before building or deploying to prevent cross-environment leaks:

```bash
npm run env:check:development
npm run env:check:staging
npm run env:check:production
```

What `check-env.mjs` enforces:
- Staging builds must reference only `qzthsumimxdcgssywdoj` and fail if `ejpebuuingchdmffcpfn` appears.
- Production builds must reference only `ejpebuuingchdmffcpfn` and fail if `qzthsumimxdcgssywdoj` appears.
- Rejects any `service_role` or `sb_secret_*` key in `VITE_*` variables.
- Fails closed when `VITE_DATA_SOURCE=supabase` has placeholder or missing credentials.

## Server-Side Edge Function Secrets (Never `.env*`)

Set server secrets strictly via Supabase CLI or Dashboard (`supabase secrets set`), never with `VITE_`:

- `PUBLIC_SUBMISSION_PEPPER` (`>= 32` random bytes, distinct per environment, hashes client IP for rate limiting)
- `ALLOWED_ORIGINS` (comma-separated exact HTTPS/localhost origins for fail-closed CORS; never `*` in staging or production)
