# GramReport — Phase A4.1: Staging Backup Readiness & Disaster Recovery Preparation Report

**Report Date (IST):** 2026-12-18  
**Phase & Mode:** **Phase A4.1 — Backup & Disaster Recovery Preparation ONLY** (Zero backups executed, zero DB writes, zero secrets read, zero config/code modified)  
**Verified Repository Path:** `/Users/apple/Documents/🚀 Projects/🌾 GramReport`  
**Git Branch & HEAD:** `main` at `06f360d` (`feat(auth): enforce truthful unverified demo labeling for resident signup without real SMS OTP`)  
**Staging Project (Only Target):** `GramReport Staging` — ref `qzthsumimxdcgssywdoj` (`ap-northeast-2` / Seoul, `ACTIVE_HEALTHY`)  
**Production Project (Strictly Excluded):** `ejpebuuingchdmffcpfn` — Never contacted or queried  

---

## 1. Project Identity & Reference Baseline

- **Local Identity Verified:**
  - `supabase/.temp/project-ref`: `qzthsumimxdcgssywdoj`
  - `supabase/.temp/linked-project.json`: `ref = "qzthsumimxdcgssywdoj"`, `name = "GramReport Staging"`
  - `supabase/.temp/postgres-version`: `17.11.0.018`
- **Live CLI Verification (`2026-12-18 04:56 UTC` / `10:26 IST`):**
  - `npx supabase projects list --output json`: confirms `qzthsumimxdcgssywdoj` (`status: "ACTIVE_HEALTHY"`, `linked: true`).
- **Existing Reports Reviewed & Preserved Unmodified:**
  - [`PHASE_A3_RUNTIME_SECURITY_AUDIT.md`](./PHASE_A3_RUNTIME_SECURITY_AUDIT.md)
  - [`PHASE_A3_RUNTIME_SECURITY_AUDIT_V2.md`](./PHASE_A3_RUNTIME_SECURITY_AUDIT_V2.md)
  - [`PHASE_A4_STAGING_SECURITY_HARDENING_PLAN.md`](./PHASE_A4_STAGING_SECURITY_HARDENING_PLAN.md)
  - [`STAGING_READINESS_REPORT.md`](./STAGING_READINESS_REPORT.md), [`STAGING_BOOTSTRAP_RUNBOOK.md`](./STAGING_BOOTSTRAP_RUNBOOK.md), [`M1_STAGING_RUNBOOK.md`](./M1_STAGING_RUNBOOK.md), [`supabase/config.toml`](../config.toml)

---

## 2. Independently Re-Verified Staging Backup Baseline

Live read-only verification executed at `2026-12-18 04:56:49 UTC` confirmed the staging backup posture remains unchanged from Phase A3 V2:

### Control Plane Metadata (`npx supabase backups list --project-ref qzthsumimxdcgssywdoj --output json`)
```json
{
  "backups": null,
  "physical_backup_data": {},
  "pitr_enabled": false,
  "region": "ap-northeast-2",
  "walg_enabled": true
}
```

### Live PostgreSQL Engine Parameters (`npx supabase db query --remote=qzthsumimxdcgssywdoj --read-only`)
| Setting / Field | Observed Runtime Value | Meaning |
|---|---|---|
| `server_version` | `17.11` | Matches PostgreSQL 17 baseline |
| `wal_level` | `logical` | Logical WAL generation active (platform default) |
| `archive_mode` | `on` | Platform WAL archiving flag active (`walg_enabled: true`) |
| `max_wal_senders` | `5` | Standard replication sender slots |
| `transaction_read_only` | `on` | Read-only enforcement confirmed |

**Critical Clarification:** `walg_enabled: true`, `archive_mode = on`, and `wal_level = logical` are **platform telemetry only**. Because `"backups": null` and `"pitr_enabled": false`, staging has **zero operator-accessible restore points**, zero managed snapshots, zero independent `pg_dump` archives, and **zero verified recovery capability**.

---

## 3. Available Backup Capabilities & Host Tooling Audit

### 3.1 Supabase Platform Capabilities (Staging Tier)
- **Supabase Managed Daily Backups:** Not provisioned (`"backups": null`, typical of Nano/Free tier).
- **Point-in-Time Recovery (PITR):** Disabled (`"pitr_enabled": false`); `supabase backups restore` cannot recover without PITR/Pro plan add-on.
- **CLI Plain-SQL Dump (`npx supabase db dump`):** Built into Supabase CLI `v3.7.0`; creates plain-SQL logical dumps (`--schema`, `--data-only`, `--role-only`), using `--dry-run` or Dockerized Postgres client under the hood.
- **CLI Storage Object Sync (`npx supabase storage cp -r`):** Built into Supabase CLI `v3.7.0` for recursive binary object downloads (`ss:///complaint-photos`).

### 3.2 Host Workstation Tooling Audit (Observed on This Machine)
| Tool | Host Status | Version / Path | Backup & DR Impact |
|---|---|---|---|
| `pg_dump` | **NOT ON PATH** *(No Homebrew PG/libpq keg found)* | — | Host cannot directly run native `pg_dump -Fc` unless `libpq`/`postgresql@17` is installed OR `docker` (`postgres:17`) / `npx supabase db dump` is used |
| `pg_restore` | **NOT ON PATH** | — | Required for `.dump` verification (`--list`) & isolated custom-format restore (available via Docker `postgres:17` or `brew install postgresql@17`) |
| `psql` | **NOT ON PATH** | — | Needed for plain-SQL restore checks & verification scripts (available via Docker `postgres:17` or `libpq`) |
| `docker` | **AVAILABLE** | `/Users/apple/.docker/bin/docker` (`29.9.3`) | Enables local disposable Supabase stack (`npx supabase start`) and ephemeral `postgres:17` `pg_dump`/`pg_restore` containers without version skew |
| `npx supabase` | **AVAILABLE** | `3.7.0` | Supports `backups`, `db dump`, `storage ls/cp`, `start` |
| `shasum` / `sha256sum` | **AVAILABLE** | `/usr/bin/shasum`, `/sbin/sha256sum` | Ready for mandatory SHA-256 backup checksums |
| `openssl` | **AVAILABLE** | `/Users/apple/Downloads/anaconda3/bin/openssl` | Can encrypt backup artifacts (`AES-256-CBC + PBKDF2`) locally |
| `age` / `gpg` | **NOT ON PATH** | — | Optional install (`brew install age` or `gnupg`) for key-based encryption at rest |

---

## 4. Comprehensive Backup Coverage Matrix

| System Component | Captured by `pg_dump -Fc` (`public`/`private`)? | Captured by `supabase db dump` (default)? | Primary Backup Method | Notes & Exclusions |
|---|---|---|---|---|
| **Application Schemas (`public`, `private`)** — tables, rows, constraints, indexes, triggers, functions, RLS policies | **YES** *(full schema + data)* | **YES** *(plain SQL)* | Custom-format `pg_dump -Fc` + companion `--schema-only` | Must **not** filter out `private` schema (contains M2/M2b rate-limit state) |
| **Schema-Only & Data-Only Exports** | **YES** (`-s` / `-a`) | **YES** (default / `--data-only`) | `pg_dump -Fc` (allows selective restore via `pg_restore`) + optional SQL DDL snapshot | Use `--schema-only` for PR/milestone diffs cleanly |
| **Migration History (`supabase_migrations.schema_migrations`)** | **YES** *(unless excluded by `--schema` filter)* | Partial (`supabase db dump` defaults vs schema list) | Include `--schema=supabase_migrations` + record `npx supabase migration list --linked` | Essential so CLI does not attempt re-applying 1–7 after restore |
| **Roles, Memberships & Passwords (`pg_roles`, `pg_default_acl`)** | **NO** *(cluster globals)* | Only with `--role-only` | `npx supabase db dump --role-only` (sanitized review) + Phase A3 catalog JSON snapshots | Never inject Supabase internal role passwords (`supabase_admin`, etc.); `pg_dumpall --globals-only` fails on managed roles without superuser |
| **Installed Extensions (`pgcrypto`, `uuid-ossp`, etc.)** | **DDL declaration only** (`CREATE EXTENSION IF NOT EXISTS`) | **YES** | Verify target server version (`PostgreSQL 17.11`) + `extensions` catalog match | Pre-installed by Supabase; restore requires matching PG 17 extensions schema |
| **Storage Bucket Metadata (`storage.buckets`, `storage.objects` rows & Storage RLS)** | Only if `--schema=storage` is dumped *(restore risk on managed schema)* | Managed separately | Migration `20261110000005` (`complaint-photos` config + 4 Storage RLS policies) + catalog metadata snapshot | Never overwrite Supabase-managed `storage` schema DDL wholesale across versions |
| **Storage Binary Objects (Citizen/Resolution Photos in `complaint-photos`)** | **NO** *(never in Postgres dumps)* | **NO** | `npx supabase storage cp -r --remote=qzthsumimxdcgssywdoj ss:///complaint-photos <dest>` + tar/encrypt | Must synchronize object keys (`{uid}/...`, `guest/<uuid>.ext`) alongside `complaint_attachments` DB rows |
| **Auth Users & Identities (`auth.users`, `auth.identities`)** | ⚠️ **Risky / partial** if restoring `auth` schema directly | Excluded or sensitive | Pro PITR/Managed backups OR authorized `service_role` Admin API/JSON export for Auth rebuild | Raw `auth.users` SQL dumps contain password hashes & tokens; strictly restricted & encrypted |
| **Auth & Project Config (`site_url`, redirect URLs, OTP settings, network/SSL flags)** | **NO** | **NO** | [`supabase/config.toml`](../config.toml) + Dashboard export/audit JSON (`ssl-enforcement`, `network-restrictions`) | Not stored in PostgreSQL user tables |
| **Edge Function Source (`submit-guest-complaint`)** | **NO** | **NO** | Versioned Git repository (`supabase/functions/`) at recorded commit hash | Record `git rev-parse HEAD` in `.manifest.json` per backup |
| **Secrets & Keys (`PUBLIC_SUBMISSION_PEPPER`, `ALLOWED_ORIGINS`, DB password, API keys)** | **NO** | **NO** | Password manager / KMS vault (names documented in [`.env.example`](../../.env.example)) | **Never** store secrets inside backup manifests, Git, or unencrypted disk |

---

## 5. Staging Backup Strategy & Policy Design

### 5.1 Policy Parameters
- **Pre-Condition Baseline:** Mandatory verified checkpoint (`pre_bootstrap`) **before** any schema DDL/migrations execute, followed by pre-milestone snapshots before `M1`, `M2`, `M2b`, `M5`, and any destructive/schema change.
- **Ongoing Frequency (Once Populated):** Daily automated logical `pg_dump -Fc` + daily delta Storage sync once test citizen/staff records exist; upgrade to Supabase **Pro Managed Backups + PITR** before any UAT/beta citizen testing.
- **Retention Policy:**
  - Milestone / Pre-Migration snapshots: **30 days** (or minimum 4 most recent milestones).
  - Daily staging snapshots: **7 rolling days**.
  - Storage encrypted archives: **14 rolling days**.
- **Encryption at Rest:** Encrypt every `.dump`, `.sql`, and storage tarball immediately after creation using **AES-256 (`openssl enc -aes-256-cbc -pbkdf2 -salt` or `age`)**; store encryption passphrase separately in password manager; shred/delete plaintext `.dump` cleanly after encrypted archive + SHA-256 verification.
- **Secure Storage & Access Control:** Store **outside** `/Users/apple/Documents/🚀 Projects/🌾 GramReport`, never in Git, never in unencrypted desktop/cloud folders. Restrict access to Principal DB/Infra Owner and DR Lead.
- **Integrity Verification:** Verify **every** backup immediately via `pg_restore --list`, `gzip`/file non-zero check, and `shasum -a 256` both pre-encryption and post-encryption/download.
- **Naming Convention:**
  `gramreport_staging_<milestone>_<YYYYMMDDTHHMMSSZ>.dump` (plus `.sha256`, `.enc`, `.manifest.json` capturing `project_ref=qzthsumimxdcgssywdoj`, `git_commit`, `pg_version=17.11`, and migration list).
- **Objectives (Staging):**
  - **RPO:** **0 data loss** at pre-migration checkpoints; **≤ 24 hours** during daily schedule (≤ 5 min if PITR enabled).
  - **RTO:** **≤ 2 hours** for full database + storage + app recovery into an isolated staging/local environment.

### 5.2 Backup Inventory Template (Zero Executed Backups Today)
| Backup ID | Target Project Ref | Scope / Format | Created (UTC) | Git Commit | Size (Bytes) | Encrypted (`SHA-256` of `.enc`) | Vault Location | Restore Tested? |
|---|---|---|---|---|---|---|---|---|
| `gramreport_staging_pre_bootstrap_<TS>.dump.enc` | `qzthsumimxdcgssywdoj` | `pg_dump -Fc` (`public`, `private`, `supabase_migrations`) | *PENDING* | `06f360d` | *PENDING* | *PENDING* | Encrypted DR Vault | **NO** |
| `gramreport_staging_storage_<TS>.tar.enc` | `qzthsumimxdcgssywdoj` | `complaint-photos` object archive | *PENDING* | `06f360d` | *PENDING* | *PENDING* | Encrypted DR Vault | **NO** |

---

## 6. Isolated Restore Verification Plan (10-Step Protocol)

*Rule: Never restore into production (`ejpebuuingchdmffcpfn`), and never overwrite active staging without explicit rollback authorization.*

1. **Provision Disposable Isolated Stack:** Start an isolated local Supabase environment (`npx supabase start`, running PG 17 matching staging) using Docker `29.9.3` (or a dedicated disposable staging preview branch). Confirm `supabase status` points to local `127.0.0.1` only.
2. **Verify Backup Integrity:** Retrieve encrypted dump + `.sha256` + `.manifest.json` from vault; verify encrypted checksum (`shasum -a 256 -c`), decrypt to temp secure file (`chmod 600`), verify inner checksum and run `pg_restore --list`.
3. **Database Restoration:** Restore schemas (`public`, `private`, `supabase_migrations`) into disposable DB cleanly using `pg_restore --clean --if-exists --no-owner --no-privileges --exit-on-error` (applying role prerequisites first if restoring from `--no-owner`). Record wall-clock restore duration (`RTO`).
4. **Schema Validation:** Verify exact count and existence of all `public` (`15`) & `private` (`2`) tables, triggers (`trg_m1_assign_complaint_id`, `trg_m1_secure_tracking_token`), `complaints_id_seq`, indexes, and all `SECURITY DEFINER` RPCs/helpers (`pg_proc`).
5. **Data & Migration History Validation:** Compare row counts across `villages`, `wards`, `residents`, `staff_users`, `complaints`, `complaint_status_events`, `complaint_public_updates`, `complaint_internal_notes`, `complaint_attachments`, `water_schedules`, `village_updates`, and `supabase_migrations.schema_migrations` against the backup `.manifest.json`.
6. **Role & Privilege Validation:** Inspect `pg_roles`, `pg_default_acl`, `has_table_privilege`, `has_sequence_privilege`, and `has_function_privilege` (confirming `anon SELECT = false` on complaint tables, `service_role` exclusivity on `create_guest_complaint`, and `search_path=''` on definers).
7. **RLS & Negative Access Validation:** Execute read-only transaction assertions as `anon`, cross-resident JWT, and cross-village staff JWT (plus `04_m2_post.sql` / `06_m2b_post.sql` rolled-back checks) confirming zero cross-tenant leaks.
8. **Storage Recovery Validation:** Restore/upload `complaint-photos` object archive to the disposable local Storage bucket (`public = false`), verify object path parity with `complaint_attachments.storage_path`, and confirm `createSignedUrl` returns a readable image while unauthenticated direct access fails.
9. **Application Connectivity Validation:** Configure `.env.development.local` against the disposable local stack (`http://127.0.0.1:54321`, `VITE_DATA_SOURCE=supabase` after local Edge Function start) and verify complaint submission, token tracking, and signed photo rendering end-to-end.
10. **Record Evidence & Cleanup:** Document observed RTO, pass/fail checklist per step, and any drift in a dedicated restore verification report; shred decrypted temporary artifacts securely (`rm -P` / overwrite cleanup).

---

## 7. Verified Command Review (Syntax Checked — NOT Executed Against Staging)

### 7.1 Credential Security Rules (Mandatory)
- **NEVER** pass database passwords in CLI flags like `--password <pw>` or inline `postgresql://postgres:<pw>@...` arguments: command-line arguments appear in `ps aux` process listings, shell history (`~/.zsh_history`), and crash logs.
- **ALWAYS** either:
  1. Prompt silently via `read -r -s PGPASSWORD` (`export PGPASSWORD` only inside an ephemeral subshell, `unset PGPASSWORD` immediately after), **or**
  2. Use a permission-restricted `~/.pgpass` or temporary `PGPASSFILE` (`chmod 600`), **or** pass `PGPASSWORD` into `docker run` via `-e PGPASSWORD` sourced from the hidden shell variable (never written to disk or echoed).
- Before running any command, assert staging identity: `test "$(cat supabase/.temp/project-ref)" = "qzthsumimxdcgssywdoj"`.

### 7.2 Availability & Version Checks (Syntax Verified)
```bash
# 1. Confirm host tools & PostgreSQL client version (Docker fallback if native PG 17 absent)
which pg_dump pg_restore psql shasum openssl docker
docker run --rm postgres:17-alpine pg_dump --version
docker run --rm postgres:17-alpine pg_restore --version
npx supabase --version
```

### 7.3 Creating & Inspecting Logical Backups (Proposed Staging Templates — DO NOT RUN WITHOUT APPROVAL)
```bash
# Option A: Preferred compressed custom-format dump via pinned PG 17 container
# Pre-condition: PGHOST, PGPORT, PGUSER, PGDATABASE verified for qzthsumimxdcgssywdoj (never ejpebuuingchdmffcpfn)
# Read password silently (not recorded in history or ps):
read -r -s -p "Staging DB password (qzthsumimxdcgssywdoj): " PGPASSWORD; echo
export PGPASSWORD PGSSLMODE=require

# Schema + Data custom archive (public, private, supabase_migrations)
docker run --rm -e PGPASSWORD -e PGSSLMODE \
  -v "$PWD/../dr_staging_vault:/backups" \
  postgres:17-alpine \
  pg_dump -h "$STAGING_DB_HOST" -p 5432 -U postgres -d postgres \
    --format=custom --compress=9 --no-owner --no-privileges \
    --schema=public --schema=private --schema=supabase_migrations \
    --file="/backups/gramreport_staging_pre_bootstrap_$(date -u +%Y%m%dT%H%M%SZ).dump"

unset PGPASSWORD

# Option B: Inspect what CLI plain-SQL dump would run (read-only preview flag verified in `supabase db dump --help`)
npx supabase db dump --remote=qzthsumimxdcgssywdoj --dry-run
```
*Note on `npx supabase db dump`:* Verified `--help` (`v3.7.0`) supports `--remote=qzthsumimxdcgssywdoj`, `--file`, `--schema`, `--data-only`, `--role-only`, and `--dry-run`, but outputs **plain SQL** (no `-Fc` custom format flag). For selective object listing and `pg_restore` support, containerized/native PostgreSQL 17 `pg_dump --format=custom` is superior.

### 7.4 Integrity Verification, Encryption & Listing Contents
```bash
DUMP_FILE="../dr_staging_vault/gramreport_staging_pre_bootstrap_<TS>.dump"

# Verify archive readability & list contained objects cleanly (zero DB connection needed)
docker run --rm -v "$(dirname "$DUMP_FILE"):/backups:ro" \
  postgres:17-alpine pg_restore --list "/backups/$(basename "$DUMP_FILE")" > "${DUMP_FILE}.toc.txt"

# Generate SHA-256 checksum
shasum -a 256 "$DUMP_FILE" > "${DUMP_FILE}.sha256"
shasum -a 256 -c "${DUMP_FILE}.sha256"

# Encrypt at rest with AES-256-CBC + PBKDF2 (password entered interactively or via fd, not CLI arg)
openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -in "$DUMP_FILE" -out "${DUMP_FILE}.enc"
shasum -a 256 "${DUMP_FILE}.enc" > "${DUMP_FILE}.enc.sha256"
# After verifying "${DUMP_FILE}.enc" decrypts cleanly in a test check, remove plaintext "$DUMP_FILE"
```

### 7.5 Storage Backup Template (`complaint-photos`, Syntax Verified)
```bash
# List and recursively copy objects from staging Storage bucket (uses CLI Auth / access token)
npx supabase storage ls ss:///complaint-photos --recursive --remote=qzthsumimxdcgssywdoj
npx supabase storage cp --recursive --remote=qzthsumimxdcgssywdoj \
  ss:///complaint-photos ../dr_staging_vault/storage_complaint_photos_$(date -u +%Y%m%dT%H%M%SZ)
```

### 7.6 Isolated Disposable Restore Commands (Local Stack Only — Syntax Verified)
```bash
# 1. Start isolated local Supabase stack (PostgreSQL 17 in Docker)
npx supabase start

# 2. Verify archive checksum before decrypting & restoring
shasum -a 256 -c "${DUMP_FILE}.sha256"

# 3. Restore custom dump into LOCAL disposable DB ONLY (default local port 54322, password 'postgres')
docker run --rm --network host -e PGPASSWORD=postgres \
  -v "$(dirname "$DUMP_FILE"):/backups:ro" \
  postgres:17-alpine \
  pg_restore -h 127.0.0.1 -p 54322 -U postgres -d postgres \
    --clean --if-exists --no-owner --no-privileges --exit-on-error \
    "/backups/$(basename "$DUMP_FILE")"
```

---

## 8. Security Risks, Human Approvals & Remaining Blockers

### Backup-Specific Security Risks
1. **Plaintext Dump Exposure (`HIGH`):** `pg_dump` artifacts contain all PII (`residents.phone`, `complaints.reporter_phone`, coordinates) once staging holds real test data; unencrypted dumps in the project folder risk accidental commit or exposure.
2. **Credential Exposure in Shell/ProcessArgs (`HIGH`):** Passing `--password` to `supabase db dump` or embedding passwords in `DATABASE_URL` arguments leaks credentials to `ps` and shell history.
3. **False Confidence from `walg_enabled: true` (`HIGH`):** WAL flags on Nano tier do not give recoverable backups or PITR.
4. **SSL Enforcement Still Disabled (`HIGH`, A3 V2):** Until Phase A4.2 enables `ssl-enforcement.database = true`, operators MUST explicitly supply `PGSSLMODE=require` on all `pg_dump` connections.
5. **Storage Split-Brain Risk (`MEDIUM`):** Restoring `complaint_attachments` rows without syncing `complaint-photos` objects breaks signed photo URLs.

### Human Approvals Required Next
- **Password & Vault Approval:** Confirm or reset staging DB password via Supabase Dashboard and store in password manager (required before any `pg_dump` test).
- **Tooling Decision Approval:** Approve using local `docker run postgres:17-alpine` (already installed) or installing `libpq`/`postgresql@17` + `age`/`gnupg`.
- **Billing Approval (Optional):** Approve upgrading staging to Pro plan if managed daily backups + PITR (`pitr_enabled: true`) are desired before beta testing.
- **Execution Approval:** Explicit authorization to run **Phase A4.1** baseline dump creation and **Phase A4.9** isolated local restore verification.

### Remaining Blockers
- Native `pg_dump` / `pg_restore` / `psql` binaries are absent from host `PATH` (mitigated via Docker `29.9.3` with `postgres:17-alpine`, untested against DB due to prep-only restriction).
- Staging database password is not confirmed stored in operator vault.
- Managed physical backups & PITR remain disabled (`backups: null`, `pitr_enabled: false`).
- Baseline backup has not yet been taken or tested in an isolated restore.

---

## 9. Final Readiness Verdict

| Readiness Dimension | Classification | Basis |
|---|---|---|
| **Backup capability** | **UNVERIFIED** | Managed backups/PITR disabled (`backups: null`, `pitr_enabled: false`); native `pg_dump` missing on PATH; Docker `postgres:17` + `supabase db dump` path prepared and syntax-verified only (unexecuted) |
| **Backup created** | **NO** | Zero physical snapshots and zero `pg_dump` archives exist (prohibited in prep-only phase) |
| **Integrity verified** | **NO** | No backup artifact exists to checksum or `pg_restore --list` inspect |
| **Restore tested** | **NO** | Isolated local restore test plan is prepared; execution pending an approved backup |
| **Disaster recovery ready** | **NO** | **BLOCKED** — Staging migrations and live traffic remain **NO-GO** until a baseline dump is created, encrypted, integrity-checked, and restore-tested |
