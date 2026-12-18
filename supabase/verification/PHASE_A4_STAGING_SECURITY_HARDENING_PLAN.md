# GramReport — Phase A4: Advanced Staging Security Hardening & Database Readiness Plan

**Document Date (IST):** 2026-12-18  
**Phase & Mode:** **Phase A4 — Planning, Inspection & Documentation ONLY** (Zero remote edits, zero SQL writes, zero migrations, zero deploys)  
**Verified Project Folder:** `/Users/apple/Documents/🚀 Projects/🌾 GramReport`  
**Git Branch & HEAD:** `main` at `06f360d` (`feat(auth): enforce truthful unverified demo labeling for resident signup without real SMS OTP`)  
**Target Environment (Staging Only):** `GramReport Staging` — ref `qzthsumimxdcgssywdoj` (`ap-northeast-2` / Seoul, `ACTIVE_HEALTHY`)  
**Prohibited Environment (Production):** `ejpebuuingchdmffcpfn` (`ap-southeast-1`) — **Strictly untouched and never contacted**

---

## 1. Executive Summary & Readiness Verdict

**Staging Migration Readiness Verdict:** **NOT SAFE FOR MIGRATION TODAY — CONDITIONALLY SAFE AFTER PREREQUISITES `A4.1`–`A4.5`**

Read-only runtime inspection during [Phase A3 V2](./PHASE_A3_RUNTIME_SECURITY_AUDIT_V2.md) verified that **GramReport Staging (`qzthsumimxdcgssywdoj`)** is `ACTIVE_HEALTHY`, running **PostgreSQL 17.11**, and **genuinely fresh** (`0` public tables, `0` custom functions, `0` RLS policies, `0` Auth users, `0` Storage buckets/objects, `0` deployed Edge Functions, `0` applied CLI migrations).

However, staging is **not safe to bootstrap or expose to live traffic** until five structural blockers are closed:
1. **Zero Backup / Recovery Coverage (`CRITICAL`):** `supabase backups list` confirms `backups: null` and `pitr_enabled: false`, and no verified `pg_dump` exists.
2. **Gateway SSL Enforcement Disabled (`HIGH`):** `ssl-enforcement.currentConfig.database` is `false`, allowing unencrypted direct Postgres wire connections despite `ssl = on` inside Postgres.
3. **Unrestricted Database Network CIDRs (`MEDIUM-HIGH`):** `network-restrictions` allow `0.0.0.0/0` and `::/0`.
4. **Permissive `pg_default_acl` + Missing `rls_auto_enable` (`HIGH`):** Both `postgres` and `supabase_admin` default ACLs in `public` automatically grant `arwdDxtm` on tables, `rwU` on sequences, and `EXECUTE` (`X`) on functions to `anon` and `authenticated`, and `rls_auto_enable` is absent from `pg_event_trigger`.
5. **Unwritten / Unapplied Security Hardening Migrations (`CRITICAL`):** Applying existing migrations `1–7`, `M1`, `M2`, and `M2b` alone leaves **unremediated RLS and `SECURITY DEFINER` gaps** (missing `SET search_path = ''` on helper functions, cross-village access on `complaint_internal_notes` and `storage.objects`, unrestricted `complaint_attachments` insert, mutable privileged columns on `residents` and `complaints`, and cross-village `'shirur-rural'` admin privileges).

---

## 2. Project Discovery, Scope & Isolation

### 2.1 Repository Inspection Snapshot
- **Directory Verified:** `/Users/apple/Documents/🚀 Projects/🌾 GramReport` (`package.json` present)
- **Local Working Tree Preserved:** All modified files (frontend Phase B2 hardening, `App.tsx`, services, components, `README.md`) and untracked directories (`supabase/verification/`, `supabase/functions/`, `supabase/migrations/20261111*`–`20261112*`, `.opencode/`, `scripts/`, `vercel.json`, tests) were left **100% untouched**.
- **Environment Files Verified (Names Only, Zero Secrets Printed):** `.env.example` (template), `.env.staging.local` (gitignored), `.env.production.local` (gitignored). Protected by [`scripts/check-env.mjs`](../../scripts/check-env.mjs).
- **Supabase CLI Local Link Verification:**
  - `supabase/.temp/project-ref`: `qzthsumimxdcgssywdoj`
  - `supabase/.temp/linked-project.json`: `ref = "qzthsumimxdcgssywdoj"`, `name = "GramReport Staging"`
  - `supabase/.temp/postgres-version`: `17.11.0.018`
  - `npx supabase projects list --output json`: confirms `qzthsumimxdcgssywdoj` (`ACTIVE_HEALTHY`, `linked: true`) vs `ejpebuuingchdmffcpfn` (`INACTIVE`, `linked: false`).

### 2.2 Mandatory Source Documents & Evidence Classification

> **Documentation Gap Note:** No files literally named `PHASE_A1_*`, `PHASE_A2_*`, or findings numbered `F1–F16` exist in this repository. The authoritative prior security design and audit trail consists of [`MIGRATION_AUDIT.md`](./MIGRATION_AUDIT.md) (defects `D1–D8`), [`MIGRATION_1_SAFETY_AUDIT.md`](./MIGRATION_1_SAFETY_AUDIT.md)–[`MIGRATION_7_SAFETY_AUDIT.md`](./MIGRATION_7_SAFETY_AUDIT.md), [`M1_STATUS.md`](./M1_STATUS.md), [`M2_PUBLIC_TRACKING_DESIGN.md`](./M2_PUBLIC_TRACKING_DESIGN.md), [`M2B_GUEST_SUBMISSION_DESIGN.md`](./M2B_GUEST_SUBMISSION_DESIGN.md), [`PHASE_A3_RUNTIME_SECURITY_AUDIT.md`](./PHASE_A3_RUNTIME_SECURITY_AUDIT.md), and [`PHASE_A3_RUNTIME_SECURITY_AUDIT_V2.md`](./PHASE_A3_RUNTIME_SECURITY_AUDIT_V2.md).

| Evidence Class | Verified Facts in This Plan |
|---|---|
| **Runtime-Verified (Staging `qzthsumimxdcgssywdoj`, 2026-12-18)** | PG `17.11`, `transaction_read_only = on`, `supabase_read_only_user`, `0` public tables/views/sequences/functions/policies, `0` storage policies/buckets, `0` auth users, `0` Edge Functions, `10` unapplied local migrations, `pg_roles`/`pg_auth_members`/`pg_default_acl`/`pg_event_trigger`, `backups: null`, `pitr_enabled: false`, `walg_enabled: true`, `wal_level = logical`, `archive_mode = on`, `ssl = on`, `ssl-enforcement.database = false`, CIDRs `0.0.0.0/0` & `::/0`. |
| **Static Source-Code Verified** | Exact DDL, RLS policies, function definitions, grants, triggers, and validation logic across `supabase/migrations/20261110000001`–`20261112000002`, `supabase/schema.sql`, `supabase/config.toml`, `supabase/functions/submit-guest-complaint/index.ts`, `supabase/functions/_shared/guestSubmission.ts`, and `.env.example`. |
| **Assumptions / External Operator State** | Staging DB password storage state (previously unconfirmed per `STAGING_BOOTSTRAP_RUNBOOK.md` §1); Vercel/hosting egress IP stability; Supabase billing tier (Nano/free vs Pro for automated backups/PITR). |
| **Unverified / Blocked Items** | Production project state (`ejpebuuingchdmffcpfn` — prohibited); live runtime behavior of unapplied migrations `1–7`, `M1`, `M2`, `M2b`; actual restore test timing/execution. |

---

## 3. Phase A3 Baseline Summary

- **Database Freshness (`PASS` for empty staging):** `0` custom objects in `public` or `private`; `supabase_migrations.schema_migrations` absent; platform prerequisites (`auth.uid()`, `extensions.gen_random_bytes`, `extensions.digest`, `storage.foldername`) installed and verified.
- **Role Hygiene (`PASS` on API roles):** `anon`, `authenticated`, and `authenticator` (`NOINHERIT`) lack `SUPERUSER`, `CREATEDB`, `CREATEROLE`, `BYPASSRLS`, and `public` schema `CREATE`. `postgres` (`BYPASSRLS=true`, non-super) owns database `postgres` and inherits `pg_database_owner` (`UC` on `public`). `service_role` has `BYPASSRLS=true`.
- **Default ACL Risk (`WARNING`):** Both `postgres` and `supabase_admin` default ACLs in `public` grant `arwdDxtm` (tables), `rwU` (sequences), and `X` (functions) to `anon` and `authenticated`; `rls_auto_enable` is absent.
- **Backup & Transport (`FAIL`):** `backups: null`, `pitr_enabled: false`, no verified `pg_dump`, `ssl-enforcement.database = false`, and CIDRs `0.0.0.0/0` + `::/0`.

---

## 4. Workstream A — Database SSL Hardening

### 4.1 Current Status & Gateway vs. PostgreSQL Distinction
- **Runtime Evidence (A3 V2):** PostgreSQL `current_setting('ssl')` is `"on"`, **but** `npx supabase --experimental ssl-enforcement get --project-ref qzthsumimxdcgssywdoj --output json` returned `{"appliedSuccessfully": true, "currentConfig": {"database": false}}`.
- **Technical Distinction:**
  - **PostgreSQL `ssl = on`** only means the server *supports* TLS when requested (`hostssl`), leaving `hostnossl` (plaintext TCP startup/auth) permitted unless explicitly blocked.
  - **Supabase Gateway SSL Enforcement (`database: true`)** enforces TLS at the database ingress/pg_hba boundary so unencrypted PostgreSQL wire connections (e.g., `sslmode=disable` or MITM TLS downgrade) are **rejected outright**.
  - **Data API / Auth / Storage / Edge Functions (HTTPS on port 443)** are unaffected by PostgreSQL wire SSL enforcement (`ssl-enforcement`), because those terminate HTTPS at Kong/edge gateways and communicate with Postgres internally.

### 4.2 Risks of `database: false`
- Administrative tools, `psql` scripts, backup jobs (`pg_dump`), or Supavisor/direct Postgres clients misconfigured with `sslmode=prefer` or `sslmode=disable` could transmit **the staging database password, SQL queries, PII, or tokens over plaintext** or suffer active TLS downgrade attacks on untrusted networks.

### 4.3 Configuration Methods & Compatibility
- **Dashboard Path (Primary Recommended):** Supabase Dashboard → **GramReport Staging (`qzthsumimxdcgssywdoj`)** → **Project Settings → Database → SSL Configuration → Enforce SSL on incoming connections** (`ON`).
- **Official CLI Alternative (Verified via `supabase --experimental ssl-enforcement update --help`):**
  ```bash
  npx supabase --experimental ssl-enforcement update \
    --remote=qzthsumimxdcgssywdoj \
    --enable-db-ssl-enforcement
  ```
  - *Required scoped token permission:* `database_ssl_config_write` (note: `--experimental` flag is required in CLI v3.7.0).
- **Client Compatibility & Connection String Implications:**
  - **Browser / Vite App (`@supabase/supabase-js`):** Uses HTTPS (`https://qzthsumimxdcgssywdoj.supabase.co`). Fully compatible; zero browser impact.
  - **Supabase Edge Functions (`supabase-js`):** Uses internal HTTPS/service endpoint. Compatible.
  - **Direct DB (`db.<ref>.supabase.co:5432`) & Supavisor Pooler (`*.pooler.supabase.com:5432 / :6543`):** PostgreSQL clients (`psql`, `pg_dump`, migration scripts) MUST connect with `sslmode=require` (or `sslmode=verify-full` + Supabase Root CA certificate downloaded from Dashboard). Clients using `sslmode=disable` or legacy `PGSSLMODE=allow` will fail cleanly once enforced.
  - **Direct vs. Pooler Note:** Transaction pooler (`6543`) requires TLS client-to-pooler as well once SSL enforcement is enabled; always test both direct (admin/migrations/`pg_dump`) and pooler paths if used.

### 4.4 Safe Implementation, Verification & Rollback Sequence
1. **Pre-Change Check:** Run `npx supabase --experimental ssl-enforcement get --project-ref qzthsumimxdcgssywdoj --output json` and record baseline (`database: false`).
2. **Client Compatibility Check:** Audit all local operator scripts (`STAGING_BOOTSTRAP_RUNBOOK.md`) and `.pgpass` / shell snippets to ensure `sslmode=require` (or `verify-full`) is explicitly appended to any `STAGING_DATABASE_URL`.
3. **Backup Prerequisite:** Confirm no long-running jobs or active test suites are connected (staging currently has `0` app data). Complete Phase A4.1 first if any non-empty state exists.
4. **Apply Change (Manual Approval Required):** Enable via Dashboard or `ssl-enforcement update --enable-db-ssl-enforcement`.
5. **Post-Change Verification:**
   - Control plane: `ssl-enforcement get` must show `"currentConfig": { "database": true }` and `"appliedSuccessfully": true`.
   - Encrypted acceptance test (read-only CLI / `psql`): `psql "postgresql://...?sslmode=require"` executes `SELECT ssl, version FROM pg_stat_ssl WHERE pid = pg_backend_pid();` expecting `ssl = true`.
   - Plaintext rejection test (proving enforcement): `psql "postgresql://...?sslmode=disable"` **must fail** with an SSL-required connection rejection error (`pg_hba.conf rejects connection ... no encryption` or SSL error).
   - Edge/API sanity: verify `npx supabase db query --remote=qzthsumimxdcgssywdoj --read-only "SELECT 1;"` still succeeds.
6. **Failure Detection & Rollback:** If a required migration/backup client cannot connect after enabling TLS, fix its `sslmode=require` / CA cert first. Emergency rollback only if blocked on an unpatchable client: Dashboard toggle OFF or `npx supabase --experimental ssl-enforcement update --remote=qzthsumimxdcgssywdoj --disable-db-ssl-enforcement`.

---

## 5. Workstream B — Database Network Restrictions

### 5.1 Current Exposure Analysis
- **Runtime Evidence (A3 V2):** `network-restrictions get` returned `"dbAllowedCidrs": ["0.0.0.0/0"]`, `"dbAllowedCidrsV6": ["::/0"]` (`applied_at: 2026-12-18T04:00:12.153394+00:00`, `"entitlement": "allowed"`).
- **Important Supabase Architectural Clarification:** `network-restrictions` restricts **PostgreSQL wire connections** (direct host port `5432` and Supavisor pooler ports `5432`/`6543`). It does **NOT** block Supabase **Kong REST API (PostgREST)**, **Supabase Auth**, **Supabase Storage**, or **Edge Functions** on port `443` — nor does it block Supabase Dashboard SQL Editor internal routing.

### 5.2 Network Access Matrix

| Access Source | Connection Type | IP Stable? | Needs Direct DB / Pooler? | Can Use HTTPS Supabase API Instead? | Required CIDR / Strategy | Risk Without Restriction | Validation Method |
|---|---|---|---|---|---|---|---|
| **Resident / Staff Browsers (Vite App)** | HTTPS (`443`) to Data API / Auth / Storage | No (dynamic rural mobile IPs) | **No** | **Yes** (exclusively PostgREST + RPC + Edge Functions) | None in Postgres CIDRs (blocked from DB port) | High if DB creds leaked; browsers never need port `5432`/`6543` | Browser requests succeed with `0` DB CIDRs for public |
| **Vercel / Static Frontend Hosting** | Static CDN + HTTPS client calls | N/A (client-side SPA) | **No** | **Yes** | None in Postgres CIDRs | None if no SSR server connects directly to Postgres | Preview/staging SPA loads Data API after restriction |
| **Supabase Edge Functions (`submit-guest-complaint`)** | Internal Supabase HTTP (`SUPABASE_URL`) → RPC | Managed Supabase infra | **No** (`supabase-js` HTTP/PostgREST) | **Yes** | Internal control plane traffic bypasses external DB CIDR | N/A | Invoke staging Edge Function after restriction |
| **Operator Admin Workstation (Migrations / `psql` / `pg_dump`)** | Direct Postgres (`5432`) or Session Pooler (`5432`) | Often dynamic ISP IP | **Yes** (for `psql`/`pg_dump`), or Dashboard SQL Editor | Partially (CLI `db query` / Dashboard SQL Editor avoid local CIDR dependency for reads, **not** `pg_dump`) | Exact verified operator `/32` IPv4 (or `/128` IPv6) during active maintenance window only; remove or tighten when idle | **High** brute-force/credential-stuffing exposure on `0.0.0.0/0` | Test `psql` / `pg_dump` from operator `/32`, then test timeout from non-allowlisted external network |
| **CI/CD Runners (GitHub Actions etc.)** | Currently build/test only (`vitest`, `tsc`, `vite build`) | Dynamic unless self-hosted / static NAT | **No** (no DB writes in CI) | N/A | Do **not** whitelist GitHub dynamic IP ranges; keep CI offline from DB | Broad IP range allowlists negate restriction | Verify CI checks stay unit/offline-only |
| **Supabase Management CLI (`supabase db query --read-only`)** | Supabase Management API (`api.supabase.com` HTTPS) | Platform managed | **No** (API-proxied) | **Yes** | Platform-managed | Protected by `SUPABASE_ACCESS_TOKEN` + MFA | Confirm `supabase db query --remote=qzthsumimxdcgssywdoj --read-only` works while external DB CIDRs are locked |

### 5.3 Staged Restriction Plan & Rollback
1. **Inventory Legitimate DB Clients:** Confirm whether operator runs `pg_dump` and one-file-at-a-time migrations via **Dashboard SQL Editor + temporary operator `/32`** or **temporary allowlist window**.
2. **Identify Real Operator Egress IP (Never Guess):** Have operator query their live public IPv4/IPv6 at execution time; never hardcode guesses.
3. **Restrict Staging Only (`qzthsumimxdcgssywdoj`):** Either lock to **empty list / minimal `127.0.0.1/32` deny-all** when no direct `psql`/`pg_dump` session is active (relying on Dashboard SQL Editor & Management CLI), **or** set exact `<OPERATOR_PUBLIC_IP>/32` via Dashboard or:
   ```bash
   npx supabase --experimental network-restrictions update \
     --remote=qzthsumimxdcgssywdoj \
     --db-allow-cidr "<EXACT_OPERATOR_IPV4>/32"
   ```
   *(Replace broad `0.0.0.0/0` and `::/0`; do not use `--append` when removing open defaults.)*
4. **Verify Services:** Confirm PostgREST API calls, Auth, Storage, `supabase db query --read-only`, and allowlisted `pg_dump` succeed while a non-allowlisted host is rejected at TCP/network layer.
5. **Emergency Recovery & Rollback:** Dashboard **Project Settings → Database → Network Restrictions** remains accessible even if external DB access is locked out. Rollback if a legitimate pipeline is blocked: add the verified CIDR or temporarily restore `0.0.0.0/0` via Dashboard / `network-restrictions update --db-allow-cidr "0.0.0.0/0" --db-allow-cidr "::/0"` while re-auditing client IPs.

---

## 6. Workstream C — Backup & Disaster Recovery Plan

### 6.1 Verified Platform Capabilities & `pg_dump` Scope Boundaries
- **Current Staging Telemetry (A3 V2):**
  - `backups list`: `backups: null`, `physical_backup_data: {}`, `pitr_enabled: false`, `walg_enabled: true`, `region: "ap-northeast-2"`.
  - Postgres settings: `wal_level = logical`, `archive_mode = on`.
  - **Gap:** On Supabase Nano/free tier, physical automated backups and PITR require Pro/paid add-ons; `walg_enabled: true` is metadata only and gives **zero** restore capability today.

#### What `pg_dump` Does and Does NOT Back Up
| Component | Captured by Standard `pg_dump` (`-Fc`)? | Required Supplement Strategy |
|---|---|---|
| `public.*` & `private.*` schemas, tables, rows, constraints, triggers, RLS policies, functions, indexes | **YES** | Included in custom-format `pg_dump --format=custom` |
| `supabase_migrations.schema_migrations` table | **YES** (when `--schema` is not filtered to `public` only) | Include `--schema=public --schema=private --schema=supabase_migrations` or full logical dump excluding platform-owned internals, **or** record `supabase migration list --linked` |
| `auth.users`, `auth.identities`, Auth schema rows | ⚠️ **Partial / Risky on restore** (`auth` is Supabase-managed) | Export user mapping / `auth` data cleanly only on Pro backups or authorized service-role export script; never inject raw `auth` schema DDL across Supabase versions |
| **Roles & Cluster Globals (`CREATE ROLE`, `ALTER DEFAULT PRIVILEGES`, DB passwords)** | **NO** (`pg_dump` is single-DB; globals require `pg_dumpall --globals-only`, often restricted on managed DBs) | Document `pg_roles` / `pg_default_acl` snapshots via read-only SQL (as done in A3 V2) |
| **Storage Object Binaries (`complaint-photos`)** | **NO** (`storage.objects` holds metadata only; file bytes live in S3 object store) | Independent object sync/backup script using Supabase Storage API (`service_role` in secure CI/operator vault) to encrypted bucket/archive |
| **Storage Buckets & `storage.objects` RLS Policies** | ⚠️ Bucket rows/policies live in `storage` schema | Reconstruct idempotently via migration 5 (`20261110000005`) + read-only verification snapshot |
| **Edge Function Source & Validation** | **NO** | Tracked in Git (`supabase/functions/`); record exact commit hash alongside DB dump |
| **Supabase Project Settings, Auth Providers, Edge Secrets (`PUBLIC_SUBMISSION_PEPPER`, `ALLOWED_ORIGINS`)** | **NO** | Document secret *names*, rotation dates, and non-secret config in password manager / IaC checklist (never plaintext values in Git) |

### 6.2 Recommended Staging & Pre-Production Backup Policy
- **Backup Options:**
  - *Option 1 (Paid/Pro Staging Upgrade — Recommended before beta traffic):* Enable Supabase Managed Daily Backups + **PITR** (`pitr_enabled: true`) in `ap-northeast-2` for granular point-in-time recovery.
  - *Option 2 (Mandatory Baseline on Current Nano Tier):* Automated/scheduled + pre-migration **custom-format `pg_dump`** (`--format=custom --compress=9 --no-owner --no-privileges`) plus schema-only DDL companion (`--schema-only`) + SHA-256 checksum.
- **Targets & Controls:**
  - **Frequency:** Before **every** migration batch (`pre-bootstrap`, `pre-M1`, `pre-M2`, `pre-M2b`, `pre-M5`) + daily once test resident data exists.
  - **Retention:** Keep last 7 daily snapshots + last 4 pre-migration milestone snapshots (never stored inside the Git repository).
  - **Encryption at Rest & Storage Location:** Encrypt dumps locally (`age` or GPG / AES-256 encrypted vault / private encrypted object storage bucket) with RBAC restricted to Project Admin & DR Lead. Never store inside workspace, `.env*`, or cloud-sync folders unencrypted.
  - **Naming Convention:** `gramreport_staging_<milestone>_<YYYYMMDDTHHMMSSZ>.dump` + `.sha256` + `.manifest.json`.
  - **Integrity Checks:** Mandatory `pg_restore --list <file>.dump >/dev/null` + `shasum -a 256 -c <file>.dump.sha256` immediately after creation.
  - **Staging Target Objectives:** **RPO ≤ 24h** (≤ 0 data loss pre-migration via manual checkpoint; ≤ 5 min if PITR enabled); **RTO ≤ 2 hours**.
  - **Restore Testing Cadence:** Before initial production readiness sign-off and quarterly (or after every major schema migration).

#### Example Backup Inventory Table (Template — Zero Backups Executed Yet)
| Backup ID | Target Ref | Type / Scope | Encryption | Checksum (SHA-256) | Retention Until | Last Restore Test |
|---|---|---|---|---|---|---|
| `gramreport_staging_pre_bootstrap_YYYYMMDDTHHMMSSZ.dump` | `qzthsumimxdcgssywdoj` | Custom `pg_dump` + schema + manifests | AES-256 / `age` encrypted vault | `<pending>` | Milestone + 30d | **NOT TESTED** |
| `gramreport_staging_storage_YYYYMMDD.tar.enc` | `qzthsumimxdcgssywdoj` | `complaint-photos` object sync (future) | AES-256 encrypted | `<pending>` | Rolling 14d | **NOT TESTED** |

### 6.3 Isolated Restore Verification Plan (10-Step Protocol)
1. **Acquire Authorized Snapshot:** Retrieve encrypted dump + `.sha256` + manifest (`git` commit hash, `supabase/.temp/postgres-version`) from vault.
2. **Verify Integrity:** Decrypt and verify `shasum -a 256 -c` and `pg_restore --list`.
3. **Provision Isolated Target:** Restore into a **disposable local Supabase stack** (`npx supabase start`, PG 17 matching staging) or an **isolated scratch staging branch** — **never** over active staging without explicit rollback decision and **never** near production (`ejpebuuingchdmffcpfn`).
4. **Restore Database Schema & Data:** Run ordered migrations / `pg_restore` against the disposable DB (`ON_ERROR_STOP=1`) and record duration.
5. **Validate Schema & Object Parity:** Verify all 15 `public` + 2 `private` tables, triggers (`trg_m1_*`), sequences, indexes, and functions exist.
6. **Validate Record Counts:** Compare complaint, resident, staff, ward, village, attachment, and audit row counts against the manifest.
7. **Validate Roles & Privileges:** Re-run A3 role, `pg_default_acl`, table grant, and function `EXECUTE` checks (confirm `anon` has no `SELECT` on complaints and no `EXECUTE` on `create_guest_complaint`).
8. **Validate RLS Isolation:** Run transactional negative tests as `anon` and cross-village `authenticated` JWTs to confirm RLS enforcement survived restore.
9. **Validate Storage Separately:** Verify `complaint-photos` bucket (`public = false`), object count parity, and signed URL generation against restored metadata paths.
10. **Validate App Connectivity & Sign-off:** Point local dev build against the restored test DB, test read/track/submit flows, and document exact **elapsed RTO**, errors, and Go/No-Go sign-off.

---

## 7. Workstream D — Default ACL Hardening

### 7.1 PostgreSQL Default Privilege Mechanics Observed on Staging
Phase A3 V2 observed live `pg_default_acl` entries on `qzthsumimxdcgssywdoj` for `schema_name = 'public'` under **TWO separate owner roles**:
1. **`owner_role = postgres`:**
   - Tables (`r`): `{postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}`
   - Sequences (`S`): `{postgres=rwU/postgres,anon=rwU/postgres,authenticated=rwU/postgres,service_role=rwU/postgres}`
   - Functions (`f`): `{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}`
2. **`owner_role = supabase_admin`:**
   - Identical permissive defaults on `public` (and `graphql`, `graphql_public`; plus `storage` for `postgres`).

**Critical PostgreSQL Rule Distinction:**
- **`pg_default_acl` is keyed by `(defaclrole, defaclnamespace, defaclobjtype)`**: Changing default privileges as `postgres` (`ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ...`) alters **only future objects created by `postgres`**. It does **NOT** change defaults for objects created by `supabase_admin` (nor does it revoke privileges on **already-existing** objects — existing objects keep their `relacl`/`proacl` until explicit `REVOKE` runs!).
- **Authority Boundary (`postgres` vs `supabase_admin`):** On hosted Supabase, `postgres` is **non-superuser** (`rolsuper = false`). `postgres` **cannot** run `ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin` (unless granted membership with `SET ROLE supabase_admin`, which managed Supabase restricts!). Furthermore, Migration 7 (`20261110000007_grant_public_access.sql:9-11`) explicitly re-adds `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ... TO anon, authenticated`.
- **No `rls_auto_enable` Safety Net:** `pg_event_trigger` on staging confirmed `rls_auto_enable` is **absent**. Any table created in `public` without immediate `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` exposes all rows to `anon` and `authenticated` for `SELECT, INSERT, UPDATE, DELETE, TRUNCATE`!

### 7.2 Default ACL Remediation Matrix

| Object Type | Current Runtime Default Risk | Intended Access Model | Proposed Remediation (Pending Approval) | Verification Query / Check |
|---|---|---|---|---|
| **Tables** | `postgres` & `supabase_admin` auto-grant `arwdDxtm` (incl. `TRUNCATE`, `DELETE`, `REFERENCES`, `TRIGGER`, `MAINTAIN`) to `anon` & `authenticated` | `service_role` full access; `anon` & `authenticated` only least-privilege `SELECT`/`INSERT`/`UPDATE` on explicitly permitted tables (never `TRUNCATE`/`DELETE`/`TRIGGER`/`MAINTAIN`, zero `anon` `SELECT` on complaints) | 1) Keep RLS enabled + policy-checked on **all** 15+ tables. 2) Do **not** perpetuate broad `ALTER DEFAULT PRIVILEGES GRANT ALL` (`Migration 7:9`) for `postgres` beyond bootstrap, or replace with an M5 hardening migration that runs `ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;` + explicit per-table `GRANT`s (e.g. `villages`, `wards`, `water_schedules`, `village_updates` for `anon`; RLS-protected `residents`, `complaints`, etc. `SELECT/INSERT/UPDATE` only for `authenticated`). 3) Keep internal rate-limit/private tables in `private` schema with `REVOKE ALL`. | `SELECT defaclrole::regrole, defaclacl FROM pg_default_acl WHERE defaclnamespace = 'public'::regnamespace AND defaclobjtype = 'r';` + per-table `has_table_privilege('anon', ...)` matrix |
| **Sequences** | `postgres` & `supabase_admin` auto-grant `rwU` (`SELECT`, `UPDATE`, `USAGE`) to `anon` & `authenticated` | `service_role` & table-owner `SECURITY DEFINER` generators only; `anon` should never read `last_value` or mutate `complaints_id_seq` | 1) Run `ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;`. 2) Explicitly `REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;` (preserving M1's `complaints_id_seq` lockdown) and grant `USAGE` only if a non-definer table ever needs serial insert by `authenticated`. | `has_sequence_privilege('anon', 'public.complaints_id_seq', 'USAGE') = false` and `SELECT` on `pg_default_acl` (`objtype = 'S'`) |
| **Functions** | `postgres` & `supabase_admin` auto-grant `EXECUTE` (`X`) to `anon` & `authenticated` (plus PostgreSQL's built-in `PUBLIC` `EXECUTE` default for newly created functions!) | Strict opt-in `EXECUTE`: internal helpers/triggers/`M2b` = `service_role` (or owner) ONLY; M2 tracking RPCs = `anon, authenticated, service_role` only; RLS helper predicates scoped safely | 1) Run `ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;`. 2) In every migration creating a function (and retroactively in M5), explicitly `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon, authenticated;` immediately after `CREATE FUNCTION`, then `GRANT EXECUTE ...` only to exact intended roles. 3) Verify M5 revokes unneeded `anon` `EXECUTE` on `is_panchayat_admin` / trigger functions while keeping `auth.*` / `extensions.*` / `storage.*` platform helpers intact. | `has_function_privilege('PUBLIC', p.oid, 'EXECUTE')` / `'anon'` / `'authenticated'` across all `public` & `private` functions |

*Platform Limitation Note:* If Supabase-managed `supabase_admin` defaults in `public` ever need modification, that requires Supabase platform privileges; our defense relies on controlling `postgres` defaults (the role running migrations) plus placing explicit `REVOKE`/`GRANT` statements in every migration and isolating internal tables inside schema `private`.

---

## 8. Workstream E — RLS & Future Schema Security Audit

Direct source review of `20261110000001` through `20261112000002` and `supabase/functions/submit-guest-complaint/index.ts` establishes the complete future schema (`15` `public` tables, `2` `private` tables, `1` private Storage bucket + `storage.objects`) and reveals **both previously known defects (`D1–D8`) and additional unresolved schema security gaps (`E-01`–`E-14`)**:

### 8.1 Security Findings Register (Static Migration & Edge Function Audit)

| ID | File & Exact Lines | Severity | Exploitability / Vector | Impact | Proposed Remediation | Required Verification / Test |
|---|---|---|---|---|---|---|
| **E-01 (`D2`)** | `20261110000003_complaints_and_events.sql:91-93` | **CRITICAL** | Anon client executes `supabase.from('complaints').select('*')` because `USING (tracking_token IS NOT NULL)` is always true | Exposes **every** complaint row (citizen names, 10-digit phones, GPS lat/long, descriptions, tracking tokens) | Closed by **M2** (`20261112000001:435-442`): drops policy, revokes `anon SELECT`, serves tracking via `get_public_complaint(token)` | Static `m2Migration.test.ts` + runtime `anon SELECT` privilege check (`false`) |
| **E-02 (`D3/D4`)** | `20261110000003_complaints_and_events.sql:113-132` | **HIGH** | Any anon reads all public events/updates; any authenticated user inserts `complaint_status_events` on any `complaint_id`; any staff inserts `complaint_public_updates` cross-village | Cross-complaint data leak + forged complaint timeline entries | Closed by **M2** (`20261112000001:466-551`) | Runtime `04_m2_post.sql` + cross-village/resident negative insert test |
| **E-03 (NEW)** | `20261110000003_complaints_and_events.sql:136-139` | **HIGH** | Staff user in Village A reads/writes/deletes `complaint_internal_notes` belonging to Village B because policy calls `public.is_staff()` with **no `village_id` argument** — **M2 did NOT fix this table!** | Cross-village internal note disclosure & tampering (staff privilege boundary violation) | In **M5**, replace `"Internal notes are accessible exclusively to authorized staff"` with village-scoped `SELECT`/`INSERT`/`UPDATE` checking `EXISTS (SELECT 1 FROM public.complaints c WHERE c.id = complaint_id AND public.is_staff(c.village_id))` (omit unnecessary `DELETE`) | Runtime negative test: Village A staff queries Village B internal notes → `0` rows / insert denied |
| **E-04 (NEW)** | `20261110000005_storage_and_attachments.sql:60-62` | **HIGH** | Any authenticated user runs `INSERT INTO complaint_attachments (complaint_id, storage_path, ...)` referencing **any** `complaint_id` (even another resident's or village's) because `WITH CHECK (auth.uid() IS NOT NULL)` omits ownership/staff checks | Attachment spoofing, linking malicious/arbitrary paths onto other citizens' complaints | In **M5**, tighten `INSERT` `WITH CHECK` to `uploader_auth_uid = auth.uid()` AND (`c.reporter_auth_uid = auth.uid()` OR `public.is_staff(c.village_id)`) | Runtime negative test: Resident B attempts attachment insert on Resident A's complaint → RLS violation (`42501`) |
| **E-05 (`D5`)** | `20261110000005_storage_and_attachments.sql:84-105` | **HIGH** | Active staff in Village A reads or uploads resolution photos in `storage.objects` (`complaint-photos`) for **any** village because policy checks only `is_active = TRUE` in `staff_users` | Cross-village private complaint photo exposure & unauthorized proof upload | In **M5**, scope `storage.objects` staff `SELECT`/`INSERT` via folder convention or join to `complaint_attachments` / `complaints` proving `public.is_staff(c.village_id)` | Runtime negative test: Village A staff attempts signed URL / download of Village B photo → denied |
| **E-06 (`D6/D7`)** | `20261110000002_residents_and_staff.sql:81-116` & `000007:7,11` | **HIGH** | `is_staff`, `is_panchayat_admin`, `is_water_manager` are `SECURITY DEFINER` **without `SET search_path = ''`** and callable by `anon` via default grants | Search-path hijacking risk on privileged role predicates; unnecessary `anon` oracle calls (`is_staff(village)` etc.) | In **M5**, recreate all three with `SECURITY DEFINER SET search_path = ''` + `pg_catalog.`/schema-qualified references; review `REVOKE` from `PUBLIC`/`anon` (keep `authenticated` where RLS policies evaluate them) | `pg_proc.proconfig` check (`search_path=""`) on **every** `SECURITY DEFINER` function in DB |
| **E-07 (NEW)** | `20261110000002_residents_and_staff.sql:136-139` | **HIGH** | Resident `UPDATE` policy `USING (auth_uid = auth.uid()) WITH CHECK (auth_uid = auth.uid())` imposes no column lock | Signed-in resident can execute `UPDATE residents SET is_verified = true, resident_id = 'GR-U-000001', village_id = '...'` bypassing verification/identity integrity | In **M5**, add a `BEFORE UPDATE` trigger enforcing `is_verified`, `resident_id`, `auth_uid`, and `phone` (until OTP/verified flow) immutability for non-admin callers | Negative test: authenticated resident tries `UPDATE residents SET is_verified = true` → blocked/error |
| **E-08 (NEW)** | `20261110000003_complaints_and_events.sql:106-109` | **MEDIUM-HIGH** | Staff `UPDATE` policy on `complaints` has no immutable-column guard | Staff could mutate `id`, `tracking_token`, `client_submission_id`, `reporter_auth_uid`, or move `village_id` out of their jurisdiction | In **M5**, add `BEFORE UPDATE` trigger ensuring `id`, `tracking_token`, `client_submission_id`, `reporter_auth_uid`, and `village_id` remain immutable across `UPDATE` | Negative test: staff update changing `tracking_token` or `village_id` → fails cleanly |
| **E-09 (NEW)** | `20261110000004_water_schedules_and_updates.sql:89-95` | **MEDIUM** | `water_schedule_audits` `SELECT` and `INSERT` use un-scoped `public.is_staff()` (ignoring `village_id` via `schedule_id` join, and letting non-water-manager staff write schedule audits) | Cross-village audit tampering and overly broad role write access | In **M5**, join `water_schedules ws ON ws.id = schedule_id` and enforce `is_staff(ws.village_id)` (`SELECT`) and `is_water_manager(ws.village_id)` (`INSERT`) | Runtime role test confirming Village B staff / regular staff permissions match matrix |
| **E-10 (NEW)** | `20261110000006_village_management.sql:33-63` | **MEDIUM-HIGH** | Policies on `villages` & `village_audit_logs` allow `is_panchayat_admin('shirur-rural') OR is_panchayat_admin()` | Any Panchayat Admin (or `shirur-rural` admin) can create/rename/deactivate **any** village across the platform | Documented demo-era design; before production multi-tenant rollout, replace with dedicated `platform_admin` role or server-only Edge Function (`service_role`) | Verify multi-village boundary policy before enabling multi-village live onboarding |
| **E-11 (NEW)** | `supabase/functions/submit-guest-complaint/index.ts:33` | **MEDIUM** | `allowAllOrigins = configuredOrigins.length === 0 \|\| configuredOrigins.includes('*')` | If `ALLOWED_ORIGINS` Edge secret is omitted on staging/production deploy, function silently permits cross-origin browser requests (`*`) | Fail closed if `ALLOWED_ORIGINS` is unset in non-local environment, or mandate secret check before deploy | Deploy checklist asserts non-empty exact origin list + CORS rejection test for disallowed origin |
| **E-12** | `20261112000001_m2_public_tracking.sql:258` | **LOW / INFO** | `consume_public_tracking_attempt()` uses hardcoded static salt `'\|gramreport-public-tracking-v1'` (whereas M2b uses server secret `PUBLIC_SUBMISSION_PEPPER`) | Offline dictionary reversal of hashed IPs is trivial if `private.public_tracking_rate_limit` rows were ever dumped | Acceptable short-lived (10m retention) limiter; optionally migrate to Vault/server pepper in future hardening | Verify `private` schema & rate-limit table have `0` grants to `anon`/`authenticated` |
| **E-13** | All tables (`FORCE ROW LEVEL SECURITY`) | **INFO / VERIFY** | None of migrations `1–6` enable `FORCE ROW LEVEL SECURITY` | Intentional: `M1` triggers & `M2`/`M2b` `SECURITY DEFINER` RPCs run as `postgres` (table owner/`BYPASSRLS`). However, non-owner app roles never bypass RLS | Verify `pg_roles` so **only** `postgres`, `service_role`, `supabase_admin`, and `supabase_read_only_user` hold `rolbypassrls = true` | Phase A3 role audit + A4.8 regression assertion |
| **E-14 (`D1`)** | `20261110000001`–`000006` (`CREATE POLICY`) | **MEDIUM (Ops)** | 41+ `CREATE POLICY` statements lack `DROP POLICY IF EXISTS` / idempotency | Re-running a partially applied migration fails cleanly with error, requiring inspection | Enforce `ON_ERROR_STOP=1` per-file transactions; never edit committed history blindly | Verified in [`MIGRATION_AUDIT.md`](./MIGRATION_AUDIT.md) |

---

## 9. Workstream F — Future Migration Order & Dependencies

### 9.1 Verified Local Migration Sequence (`supabase/migrations/`)
1. `20261110000001_villages_and_wards.sql`
2. `20261110000002_residents_and_staff.sql`
3. `20261110000003_complaints_and_events.sql`
4. `20261110000004_water_schedules_and_updates.sql`
5. `20261110000005_storage_and_attachments.sql`
6. `20261110000006_village_management.sql`
7. `20261110000007_grant_public_access.sql`
8. `20261111000001_m1_secure_tracking_tokens.sql` (`M1`)
9. *(Operational Gate Only — No SQL file in `supabase/migrations/`)*: **M1b** (`legacy_tokens = 0` check via [`03_m2_pre.sql`](./03_m2_pre.sql))
10. `20261112000001_m2_public_tracking.sql` (`M2`)
11. `20261112000002_m2b_guest_submission.sql` (`M2b`)
12. *(Planned — **NOT YET WRITTEN**)*: **M5 Security Hardening Migration** (fixes `E-03`–`E-09` + default ACL cleanup + helper `search_path`)

### 9.2 Critical Dependency Analysis: Why Order Matters & When M5 Must Run
- **Dependency Chain Verification:**
  - `0002` depends on `0001.villages`. `0003` depends on `0001.villages` + `0002.is_staff()`. `0004` depends on `0001.villages` + `0002.is_staff()` / `is_water_manager()`. `0005` depends on `0002.staff_users` + `0003.complaints` + Supabase `storage` extension. `0006` depends on `0001.villages` + `0002.is_panchayat_admin()`. `0007` grants baseline PostgREST access across objects created in `0001–0006`.
  - `M1` (`20261111000001`) depends on `0003.complaints` + `extensions.gen_random_bytes` + role `BYPASSRLS`.
  - `M2` (`20261112000001`) explicitly asserts (`lines 94–134`) that `0003` + `0005.complaint_attachments` + `extensions.digest` + `0002.is_staff(text)` exist AND `legacy_tokens = 0` (`M1b`).
  - `M2b` (`20261112000002`) explicitly asserts (`lines 75–131`) that `M2` RPCs (`get_public_complaint`, `get_public_timeline`), `M1` triggers (`trg_m1_assign_complaint_id`, `trg_m1_secure_tracking_token`), and `extensions.digest` exist.
- **Why Naive Pause After `1–7` or `M2b` Is Unsafe Without M5 & Strict Gating:**
  - **Defect Window (`0003` → `M2`):** Running `1–7` and leaving staging open with `VITE_DATA_SOURCE=supabase` exposes leaky `D2–D4` policies. **Correction:** Keep `VITE_DATA_SOURCE=demo` (no public users) and restrict network CIDRs while running the ordered migration chain in one controlled maintenance window up through **`M2` + `M2b` + `M5`**.
  - **Why M5 Must Run *After* `1–7`, `M1`, `M2`, `M2b` (Not Before):** M5 hardens `0002` helper functions (`is_staff`, `is_panchayat_admin`, `is_water_manager`), fixes `0003` (`complaint_internal_notes`, `complaints` immutable triggers), `0004` (`water_schedule_audits`), `0005` (`complaint_attachments`, `storage.objects`), and cleans up `0007`'s `ALTER DEFAULT PRIVILEGES`. Because `M2` and `M2b` depend on the existing schemas and `M2` drops/replaces `0003` policies by exact name, running **M5 after `M2b`** guarantees zero conflict with `M2`'s preflight/post-condition assertions and leaves `public` schema default privileges clean at the end of bootstrap! (The Edge Function `submit-guest-complaint` is deployed **last**, after `M2b` + `M5`, with `ALLOWED_ORIGINS` & `PUBLIC_SUBMISSION_PEPPER` set first.)

```mermaid
flowchart TD
    A["A4.1–A4.4: Backup + SSL Enforce + CIDR Restrict"] --> B["0001: villages & wards"]
    B --> C["0002: residents, staff & helpers"]
    C --> D["0003: complaints & events (D2–D4 leaky until M2)"]
    D --> E["0004: water schedules & updates"]
    E --> F["0005: storage bucket & attachments"]
    F --> G["0006: village management"]
    G --> H["0007: PostgREST grants & default ACLs"]
    H --> I["M1: triggers, sequence & 128-bit TRK tokens"]
    I --> J["M1b Gate: 03_m2_pre.sql confirms legacy_tokens = 0"]
    J --> K["M2: closes D2–D4, private rate limit, public RPCs"]
    K --> L["M2b: create_guest_complaint & submission limiter"]
    L --> M["M5 (To Be Authored): E-03..E-09 fixes + revoke default ACLs"]
    M --> N["A4.7: Set secrets + deploy submit-guest-complaint Edge Function"]
    N --> O["A4.8: Post-hardening validation & RLS negative suite"]
```

### 9.3 Per-Migration Verification & Rollback Matrix
| Step | File / Artifact | Preconditions | Validation | Rollback Strategy | Approval Required |
|---|---|---|---|---|---|
| **1–6** | `20261110000001`–`000006` | Staging backup verified; `SSL=on`; CIDR locked; empty DB | Individual `MIGRATION_1..6_SAFETY_AUDIT.md` SQL checks (`15` tables, `relrowsecurity=t`, `45` policies, `complaint-photos` `public=false`) | Reverse `DROP TABLE` / restore pre-bootstrap `pg_dump` | Explicit Migration Approval |
| **7** | `20261110000007` | Migrations `1–6` verified | `has_table_privilege('anon', ...)` / `MIGRATION_7_SAFETY_AUDIT.md` | `REVOKE` Migration 7 grants + default ACLs | Explicit Migration Approval |
| **8 (`M1`)** | `20261111000001` | `01_m1_pre.sql` PASS (`gen_random_bytes`, role `BYPASSRLS`) | `02_m1_post.sql` PART A & rollback PART B PASS | `DROP TRIGGER` + `DROP FUNCTION` + `DROP SEQUENCE` (header block lines 66–72) | Separate Explicit M1 Approval |
| **9 (`M1b`)** | Read-only gate (`03_m2_pre.sql`) | `M1` verified | `legacy_tokens = 0` and `null_tokens = 0` | Read-only (none needed) | Gate verification sign-off |
| **10 (`M2`)** | `20261112000001` | `03_m2_pre.sql` GO | `04_m2_post.sql` + `verify_m2_schema.sql` (`anon SELECT = false`) | Emergency §8 block (`M2_PUBLIC_TRACKING_DESIGN.md`) or DB restore | Separate Explicit M2 Approval |
| **11 (`M2b`)** | `20261112000002` | `05_m2b_pre.sql` GO (`M1` triggers + `M2` RPCs) | `06_m2b_post.sql` (`create_guest_complaint` `service_role` only) | Disable Edge Function first, then `DROP FUNCTION` / rate-limit table | Separate Explicit M2b Approval |
| **12 (`M5`)** | *New file to author in separate change* | `M2b` verified | `proconfig` `search_path=""` on all definers, cross-village `internal_notes` / `storage.objects` negative tests, clean `pg_default_acl` | Transactional rollback / restore pre-M5 snapshot | Code Review + Explicit Approval |
| **13 (EF)** | `submit-guest-complaint` | `M2b` + `M5` live; `PUBLIC_SUBMISSION_PEPPER` & `ALLOWED_ORIGINS` set | HTTP `422`/`403`/`429`/`200` smoke checks with JWT enabled | `supabase functions delete submit-guest-complaint` | Explicit Edge Deploy & Secret Approval |

---

## 10. Workstream G — Security Validation & Monitoring Framework

### 10.1 Mandatory Post-Hardening Validation Checklist (Run After Every Migration)
1. **Project Identity:** Verify `.temp/project-ref`, `env:check:staging`, and target banner equal `qzthsumimxdcgssywdoj` (never `ejpebuuingchdmffcpfn`).
2. **SSL Enforcement:** `ssl-enforcement get` returns `database: true`; `sslmode=disable` connection fails.
3. **Network Restrictions:** `network-restrictions get` confirms zero `0.0.0.0/0` or `::/0` open entries.
4. **Role & `BYPASSRLS` Parity:** `anon`, `authenticated`, `authenticator` have `rolbypassrls = false`, `rolsuper = false`, `rolcanlogin` false (except `authenticator`).
5. **Default ACL Audit:** `pg_default_acl` for `postgres` in `public` grants **no** table/sequence/function privileges to `anon`/`PUBLIC`.
6. **Table & Sequence Privileges:** `anon` has `SELECT = false` on `complaints`, `complaint_status_events`, `complaint_public_updates`, `complaint_attachments`, `complaint_internal_notes`, and `USAGE = false` on `complaints_id_seq` and `private.*`.
7. **Function `SECURITY DEFINER` & `search_path`:** Zero `SECURITY DEFINER` functions in `public`/`private` have missing or non-empty `search_path` (`proconfig` must contain `search_path=`).
8. **Function `EXECUTE` Matrix:** Only `get_public_complaint` and `get_public_timeline` allow `anon`; `create_guest_complaint`, `consume_public_submission_attempt`, `consume_public_tracking_attempt`, and `M1` triggers/generators deny `PUBLIC`/`anon`/`authenticated`.
9. **RLS Coverage:** Every table in `public` and `private` has `relrowsecurity = true`; zero policies contain `tracking_token IS NOT NULL` or `USING (TRUE)` on private/complaint tables.
10. **Storage Privacy:** `storage.buckets ('complaint-photos')` has `public = false`, `5242880` byte limit, 5 image MIMEs; unauthenticated HTTP fetch returns 400/401/403; Village A staff cannot read Village B photos (post-M5).
11. **Auth Config Verification:** Confirm email confirmation is **enabled** (not disabled), phone OTP remains disabled/labeled until real provider configured, and Auth Redirect URLs match only staging origin(s).
12. **Edge Function Authorization:** Verify JWT check enabled (no `--no-verify-jwt`), `ALLOWED_ORIGINS` exact-matched (no `*`), `PUBLIC_SUBMISSION_PEPPER` set, and payload >3.5MB / fake MIME rejected.
13. **Backup & Restore:** Latest dump checksum passes and isolated restore test record is current.

### 10.2 Recommended Monitoring & Alert Signals (Configure Later)
- **Repeated `PT429` / Authorization Failures:** Track Postgres logs & Edge Function logs (`status 429`, `403`, `42501` RLS errors) for token brute-force or cross-tenant probing.
- **Unusual Anonymous Reads / Role Changes:** Alert on any `anon` table grant change, `GRANT`/`REVOKE`/`ALTER ROLE`, or unexpected `supabase_migrations` mutation.
- **Cross-Village / Privilege Escalation Probes:** Alert on `23505` idempotency hijack attempts on resident rows (`create_guest_complaint`) or `staff_audit_logs` modifications.
- **Storage & Backup Health:** Alert on `complaint-photos` upload spikes (`>2MB` / magic-byte rejections) and missed scheduled backup/checksum failures.

---

## 11. Workstream H — Prioritized Risk Register

| Risk ID | Description & Phase Scope | Evidence | Component | L | I | Severity | Remediation | Owner / Approval | Verification Criteria |
|---|---|---|---|---|---|---|---|---|---|
| **R-01** | **No backups or PITR on staging** *(Immediate Blocker)* | `backups: null`, `pitr_enabled: false` (A3 V2 §8) | Staging DB (`qzthsumimxdcgssywdoj`) | High | Critical | **Critical** | Provision `pg_dump` vault pipeline + consider Pro PITR before any DDL | Infra / DB Owner (Billing if PITR) | Verified dump + checksum + isolated `pg_restore` pass |
| **R-02** | **SSL enforcement disabled (`database: false`)** *(Immediate Blocker)* | `ssl-enforcement get` (A3 V2 §7) | Staging DB Gateway | Med | High | **High** | Enable `--enable-db-ssl-enforcement` / Dashboard toggle | Admin + `database_ssl_config_write` | `ssl-enforcement get` = `true`; `sslmode=disable` rejected |
| **R-03** | **Leaky `1–7` policies (`D2–D4`) active if bootstrap stops before `M2`** *(Post-Migration Risk)* | `20261110000003:91-93,113-128` | `complaints`, `events`, `public_updates` | High | Critical | **Critical** | Apply `1–7 → M1 → M1b → M2` atomically in one locked maintenance window; never enable `VITE_DATA_SOURCE=supabase` pre-M2 | DB Owner Approval per step | `04_m2_post.sql` + `anon SELECT = false` |
| **R-04** | **`pg_default_acl` (`arwdDxtm`/`rwU`/`X` to `anon`/`auth`) & absent `rls_auto_enable`** *(Standing Platform Risk)* | `pg_default_acl` + `pg_event_trigger` (A3 V2 §§4–5) | `public` schema objects | High | High | **High** | `REVOKE` defaults for `postgres` in M5 + explicit `ENABLE RLS` & `REVOKE` on every future table/function | DB Owner Approval | `pg_default_acl` + privilege audit script |
| **R-05** | **Cross-village `complaint_internal_notes` & `storage.objects` (`E-03`, `E-05`) & `complaint_attachments` insert (`E-04`)** *(Post-Bootstrap Gap)* | `0003:136-139`, `0005:60-62,84-105` | Internal notes, photos, attachments | Med | High | **High** | Author and apply **M5** village-scoping & ownership fix before multi-village or live staging rollout | Architect + DB Owner | Cross-village negative RLS tests pass |
| **R-06** | **Unpinned `search_path` on `0002` `SECURITY DEFINER` helpers (`E-06`/`D6`)** *(Post-Bootstrap Risk)* | `20261110000002:81-116` | `is_staff`, `is_panchayat_admin`, `is_water_manager` | Low | High | **High** | Recreate helpers in **M5** with `SET search_path = ''` and `REVOKE` unnecessary `anon` `EXECUTE` | DB Owner Approval | `proconfig` shows `search_path=` on all 3 |
| **R-07** | **Resident & Staff mutable protected columns (`E-07`, `E-08`)** *(Post-Bootstrap Risk)* | `0002:136-139`, `0003:106-109` | `residents.is_verified`, `complaints.tracking_token` | Med | High | **High** | Add column-immutability `BEFORE UPDATE` triggers in **M5** | DB Owner Approval | Resident/staff update of immutable columns rejected |
| **R-08** | **Open DB network CIDRs (`0.0.0.0/0`, `::/0`)** *(Immediate Risk)* | `network-restrictions get` (A3 V2 §7) | Postgres port `5432`/`6543` | Med | Med | **Medium** | Lock CIDRs to operator `/32` during maintenance or deny-all when idle | Admin + `database_network_restrictions_write` | `network-restrictions get` has 0 wildcard CIDRs |
| **R-09** | **Edge Function `ALLOWED_ORIGINS` fallback to `*` if unset (`E-11`)** *(Post-Deploy Risk)* | `submit-guest-complaint/index.ts:33` | Guest Edge Function CORS | Med | Med | **Medium** | Set explicit `ALLOWED_ORIGINS` secret; harden code check later before prod | DevSecOps / Edge Deploy Approval | Disallowed `Origin` receives HTTP `403` |
| **R-10** | **`water_schedule_audits` & `villages` over-broad policies (`E-09`, `E-10`)** *(Post-Bootstrap Risk)* | `0004:89-95`, `0006:33-63` | Water audits, village management | Med | Med | **Medium** | Restrict water audits to `is_water_manager(village_id)` in M5; restrict multi-village mutations before production | Architect + Admin | Cross-village write negative test fails |
| **R-11** | **Non-idempotent `CREATE POLICY` statements (`D1`)** *(Operational Risk)* | Migrations `1–6` | Migration execution | Low | Med | **Medium** | Strict `ON_ERROR_STOP=1`, single-file transactions, backup before each phase | Migration Operator | Zero partial-retry errors |
| **R-12** | **Static IP tracking salt in `M2` (`E-12`)** *(Post-M2 Risk)* | `20261112000001:258` | `public_tracking_rate_limit` | Low | Low | **Low** | Rely on 10m pruning + private schema; consider Vault secret pepper later | Architect | `private` table inaccessible to `anon`/`auth` |
| **R-13** | **Consolidated `schema.sql` omits Migration 7 & M1–M2b (`D8`)** *(Operational Trap)* | `supabase/schema.sql` vs `migrations/` | Documentation / ops | Low | High | **Low** | Never run `schema.sql`; keep documented as read-only reference only | Team Policy | Bootstrap uses ordered `migrations/` only |
| **R-14** | **LiveAuth / SMS OTP & Admin Provisioning RPCs not implemented** *(Feature Gap)* | `LoginPortal.tsx`, `.env.example` | Live Auth / Provisioning | High | Med | **Informational** | Keep `VITE_DATA_SOURCE=demo`; implement M3/M4 provisioning & SMS provider before live auth rollout | Product + Security | Pre-auth & OTP flows verified end-to-end |

---

## 12. Phased Implementation Roadmap (Plan Only — Zero Phases Started)

### Phase A4.1 — Backup Readiness
- **Objective:** Establish verified backup & recovery capability before touching staging schema.
- **Prerequisites:** Staging DB password stored securely in password manager; operator workstation verified.
- **Approvals:** Operator Password/Vault Access; Billing Approval if upgrading to Pro/PITR.
- **Proposed Operations:** Confirm staging DB connection string cleanly via `read -s` (`sslmode=require`), execute baseline `pg_dump -Fc`, create `.sha256` & manifest, optionally enable Pro daily backups + PITR.
- **Risks:** Credential leakage if pasted into `.env*` or shell history. **Validation:** `pg_restore --list` + checksum match. **Rollback:** Delete stale local dump cleanly; DB untouched. **Completion Criteria:** Verified non-zero baseline backup stored securely in encrypted vault.

### Phase A4.2 — SSL Hardening
- **Objective:** Enforce TLS at database gateway (`database: true`).
- **Prerequisites:** Phase A4.1 complete; all scripts updated to `sslmode=require`.
- **Approvals:** Explicit Admin / `database_ssl_config_write` approval.
- **Proposed Operations:** Enable SSL enforcement via Dashboard or `--experimental ssl-enforcement update --enable-db-ssl-enforcement`.
- **Validation:** `ssl-enforcement get` (`database: true`), encrypted `psql` succeeds, `sslmode=disable` fails. **Rollback:** Toggle OFF / `--disable-db-ssl-enforcement`.

### Phase A4.3 — Network Restrictions
- **Objective:** Eliminate `0.0.0.0/0` and `::/0` exposure on PostgreSQL wire endpoints.
- **Prerequisites:** Phase A4.2 complete; operator exact `/32` IP confirmed if CLI `pg_dump`/`psql` needed.
- **Approvals:** Explicit Admin / `database_network_restrictions_write` approval.
- **Proposed Operations:** Restrict staging DB CIDRs to operator `/32` (maintenance) or empty/deny-all (idle).
- **Validation:** Verify allowed host + REST/RPC/CLI access succeed; non-allowlisted host times out. **Rollback:** Restore via Dashboard Network Restrictions panel.

### Phase A4.4 — Default ACL & Pre-Bootstrap Preparation
- **Objective:** Author the missing **M5** hardening SQL + plan `pg_default_acl` lockdown without altering existing approved migrations `1–7`, `M1`, `M2`, `M2b` history.
- **Prerequisites:** Phases A4.1–A4.3 complete.
- **Approvals:** Architect Code Review + Explicit SQL Approval.
- **Proposed Operations:** Design & Vitest-test additive M5 migration (`SET search_path = ''` on `0002` helpers, `E-03`–`E-09` scoping & immutable column triggers, `ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ...`).
- **Validation:** `pgsql-parser` + Vitest migration invariant tests pass locally.

### Phase A4.5 — Migration Security Gate Readiness
- **Objective:** Freeze exact commit hash, run `npm run env:check:staging`, confirm `supabase/.temp/project-ref = qzthsumimxdcgssywdoj`, take pre-bootstrap snapshot.
- **Approvals:** Release Manager / Security Sign-off.

### Phase A4.6 — Ordered Database Bootstrap (Single Locked Window)
- **Objective:** Apply `1–7` → `M1` → verify `M1b` (`03_m2_pre.sql`) → `M2` → `M2b` → `M5` cleanly one file per transaction (`ON_ERROR_STOP=1`), keeping `VITE_DATA_SOURCE=demo` until all steps pass.
- **Approvals:** Per-stage explicit approval (`1–7`, `M1`, `M2`, `M2b`, `M5`).
- **Validation:** Per-migration audit queries + `01_m1_pre`..`06_m2b_post` + `verify_m2_schema.sql`. **Rollback:** Stop on first error; execute targeted rollback or restore Phase A4.1 dump into fresh scratch DB.

### Phase A4.7 — Edge Function Security (`submit-guest-complaint`)
- **Objective:** Configure required secrets and deploy guest intake safely.
- **Prerequisites:** Phase A4.6 verified (`M2b` + `M5` active).
- **Approvals:** Secret provisioning & Edge Deploy approval.
- **Operations:** Generate `>=32`-byte random `PUBLIC_SUBMISSION_PEPPER` and set exact `ALLOWED_ORIGINS` via `supabase secrets set --project-ref qzthsumimxdcgssywdoj`; deploy with JWT verification **enabled** (never `--no-verify-jwt`).
- **Validation:** `functions list` shows active function; disallowed Origin → `403`; invalid body → `422`; 6th request → `429`. **Rollback:** Delete/disable Edge Function.

### Phase A4.8 — Runtime Security Verification & Controlled Frontend Staging Trial
- **Objective:** Re-run full A3/G validation checklist against populated staging DB; test live M2 tracking, M2b guest submission, RLS negative isolation, and private Storage signed URLs with `VITE_DATA_SOURCE=supabase` on staging build only.
- **Rollback:** Revert `.env.staging.local` to `VITE_DATA_SOURCE=demo`.

### Phase A4.9 — Disaster Recovery Validation
- **Objective:** Execute the 10-step isolated restore test (Workstream C §6.3) using a live staging dump containing populated tables and storage metadata, measuring real RTO and RLS preservation.
- **Completion Criteria:** Signed DR verification log proving full restore fidelity before **any** production readiness discussion.

---

## 13. Human Approval Matrix

No step below is authorized by this planning document; **every item requires explicit human authorization**:

| Action | Approval Type | Required Access / Authority | Execution Precondition |
|---|---|---|---|
| Enable Database SSL Enforcement | **Admin + Config Write Approval** | Supabase Dashboard Owner OR CLI token `database_ssl_config_write` | Compatibility check for `sslmode=require` |
| Restrict Database Network CIDRs | **Admin + Network Write Approval** | Supabase Dashboard Owner OR CLI token `database_network_restrictions_write` | Verified operator egress IP or Dashboard SQL fallback |
| Enable Managed Backups / PITR | **Billing + Project Owner Approval** | Supabase Org Billing / Pro Tier Upgrade | Cost/tier sign-off |
| Set / Reset Staging DB Password & Execute `pg_dump` | **DB Admin + Secret Hygiene Approval** | Password manager + Dashboard DB Settings | Confirmed staging ref `qzthsumimxdcgssywdoj` |
| Author & Apply `M5` Security Hardening | **Architecture + SQL Change Approval** | Repo approval + Staging Postgres `postgres` role | `M2b` verified or sequenced at end of bootstrap |
| Change `pg_default_acl` / Execute `GRANT` & `REVOKE` | **DB Security Change Approval** | `postgres` role (for `postgres`-owned defaults/objects) | Reviewed remediation matrix |
| Apply Bootstrap `1–7`, `M1`, `M2`, `M2b` | **Separate Per-Gate SQL Approvals** | Dashboard SQL Editor or `psql` with `ON_ERROR_STOP=1` | Verified backup (`A4.1`) + SSL (`A4.2`) + CIDR (`A4.3`) |
| Set Edge Secrets (`PUBLIC_SUBMISSION_PEPPER`, `ALLOWED_ORIGINS`) | **Secrets Management Approval** | `supabase secrets set` / Dashboard Edge Secrets | Exact staging origin(s) confirmed |
| Deploy `submit-guest-complaint` Edge Function | **Edge Compute Deploy Approval** | CLI `functions deploy` (JWT verification ON) | `M2b` RPCs & secrets live |
| Switch Staging Frontend to `VITE_DATA_SOURCE=supabase` | **Environment Integration Approval** | Local `.env.staging.local` / Hosting Preview Env | A4.6–A4.8 security checks PASS |
| Execute Isolated Restore Test (A4.9) | **DR Drill Approval** | Local Docker/Supabase stack or isolated branch | Backup snapshot + checksum verified |
| Touch Production (`ejpebuuingchdmffcpfn`) | **SEPARATE PRODUCTION RELEASE GATE** | Strict separation — **OUT OF SCOPE** | All staging A4.1–A4.9 gates + M3/M4 auth/OTP gates verified |

---

## 14. Outstanding Questions for Operator Decision

1. **Billing Tier for Staging (`qzthsumimxdcgssywdoj`):** Will staging remain on Nano/free tier (requiring disciplined encrypted `pg_dump` + Storage object sync scripts) or be upgraded to Pro with automated backups + PITR?
2. **Direct Database Access Model:** Do operators need direct `psql`/`pg_dump` access from a static IP/VPN `/32`, or will day-to-day DB inspection use Supabase Dashboard + CLI Management API while restricting DB ports exclusively to temporary backup windows?
3. **M5 Timing Strategy:** Should we author and test the additive **M5** migration (fixing `E-03`–`E-09` and `pg_default_acl`) *before* executing staging bootstrap so it can be applied immediately alongside `M2b` in a single locked window?
4. **Multi-Village Scope (`E-10`):** Should `shirur-rural` admins retain cross-village Village Management permissions in staging for testing, or should that policy be locked down to single-village / platform-admin before UAT?

---

## 15. Final Readiness Verdict

- **Production Readiness:** **NOT PRODUCTION-READY (`NO-GO`)**.
- **Staging Migration Verdict:** **NOT SAFE FOR MIGRATION TODAY — CONDITIONALLY SAFE AFTER PREREQUISITES `A4.1`–`A4.5` PASS.**
- Staging (`qzthsumimxdcgssywdoj`) is cleanly verified as fresh and uncorrupted, making it an ideal clean target once backup (`A4.1`), SSL enforcement (`A4.2`), network restrictions (`A4.3`), and **M5** security hardening (`A4.4`) are approved and sequenced ahead of live exposure.
