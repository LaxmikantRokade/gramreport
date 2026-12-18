# Security Policy

## Supported Environments

GramReport enforces strict isolation between local Demo Mode, Staging (`qzthsumimxdcgssywdoj`), and Production (`ejpebuuingchdmffcpfn`). Security fixes are actively maintained on the `main` branch and validated against Staging before any Production rollout approval.

## Reporting a Vulnerability

If you discover a security issue in GramReport (for example: Row Level Security bypass, privilege escalation, cross-village data leakage, tracking token exposure, or exposed credentials):

1. **Do not open a public GitHub issue** with exploit payloads, internal tokens, service-role keys, or live resident/staff data.
2. **Do not test exploits against Production (`ejpebuuingchdmffcpfn`)** or real citizen accounts.
3. Report the finding privately to the repository maintainer (**Laxmikant Rokade**, via private GitHub contact or repository email configured in Git history) including:
   - Affected file, migration, Edge Function, or UI flow.
   - Steps to reproduce cleanly in Demo Mode or an isolated local Supabase environment.
   - Observed vs expected security boundary behavior.

## Built-in Security Safeguards

- **PostgreSQL Row Level Security (RLS) & Immutability Triggers (`M5`):** Residents only access their own profile and complaints; staff and admins are scoped to their authorized `village_id` and active role; internal staff notes remain isolated from residents and public tracking.
- **Opaque High-Entropy Tracking Tokens (`M1` / `M2`):** Public tracking requires the full `TRK-<32 hex>` token hashed server-side via `get_public_complaint(p_token)` and never exposes citizen phone numbers or internal notes.
- **Server-Side Edge Functions (`M2b`, `M3`, `M4`):** Privileged actions (`submit-guest-complaint`, `admin-staff-provisioning`, `update-profile`) validate JWTs, roles, and allowed fields server-side with fail-closed CORS (`ALLOWED_ORIGINS`) and IP-hashed rate limiting.
- **Private Photo Storage (`M5` / Migration 5):** `complaint-photos` is a private bucket served only via short-lived signed URLs (`3600s` expiry).
- **Environment Guard (`scripts/check-env.mjs`):** Blocks cross-environment misconfigurations and rejects `service_role` or `sb_secret_*` keys in `VITE_*` browser builds.
