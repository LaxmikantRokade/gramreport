# Deployment Guide (Vercel & Environment Separation)

GramReport uses [Vercel](https://vercel.com) with strict environment isolation so Demo Mode, Staging, and Production never share database projects or credentials.

## Current Verified Deployment Topology

| Environment | Hosting Target | Data Source | Supabase Ref | Purpose |
|---|---|---|---|---|
| **Demo Baseline** | Vercel `Production` (`https://gramreport.vercel.app`) | `VITE_DATA_SOURCE=demo` | None (`0` Vercel Production env vars) | Public interactive UI demo using `localStorage` fixtures only |
| **Staging Preview** | Vercel `Preview` | `VITE_DATA_SOURCE=supabase` | `qzthsumimxdcgssywdoj` | Verified Supabase-connected Staging app (Vercel Standard Protection enabled; authorized sharing via Deployment Shareable Link or team login) |
| **Live Production** | *Not yet launched* | — | `ejpebuuingchdmffcpfn` | Strictly untouched until explicit production checklist sign-off |

> **Security rule:** Never copy Staging URLs, `_vercel_share` tokens, `.env.*.local` files, or `service_role` keys into Git commits, workflows, or client environment variables.

## Deploying to Vercel Preview (Staging)

1. Verify local checks pass before building:
   ```bash
   npm run typecheck
   npm test
   npm run env:check:staging
   npm run build:staging
   ```
2. Ensure Vercel **Preview** environment variables (never Production) contain:
   - `VITE_SUPABASE_URL` -> Staging URL (`qzthsumimxdcgssywdoj`)
   - `VITE_SUPABASE_PUBLISHABLE_KEY` -> Staging publishable key (`sb_publishable_...`)
   - `VITE_DATA_SOURCE` -> `supabase`
   - `VITE_SUPABASE_STORAGE_BUCKET` -> `complaint-photos`
3. Deploy strictly to Preview (never pass `--prod` for staging):
   ```bash
   npx vercel deploy --environment preview --yes
   ```
4. Add the resulting Preview HTTPS origin to Staging Supabase `ALLOWED_ORIGINS` (`supabase secrets set --remote=qzthsumimxdcgssywdoj --yes ALLOWED_ORIGINS=...`) and verify `OPTIONS` CORS preflight returns `204` while disallowed origins return `403`.

## Upload & Header Controls

- [`.vercelignore`](../.vercelignore) excludes `.env`, `.env.*` (except `.env.example`), `*.local`, `node_modules`, `dist`, `.opencode`, `supabase/verification`, and local markdown reports from Vercel build uploads.
- [`vercel.json`](../vercel.json) sets SPA rewrites (`/(.*) -> /index.html`) plus `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.

## Production Readiness Gate

Full pre-launch checklist steps (database backup + isolated PG 17 restore test, gateway SSL enforcement, network CIDR restrictions, ordered migrations `1–11`, distinct `PUBLIC_SUBMISSION_PEPPER`, initial admin provisioning, SMS/DLT setup, and domain pinning) are tracked in [`GRAMREPORT_FINAL_COMPLETION_REPORT.md`](../GRAMREPORT_FINAL_COMPLETION_REPORT.md).
