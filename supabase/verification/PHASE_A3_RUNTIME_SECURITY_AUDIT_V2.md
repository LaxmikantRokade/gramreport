# GramReport — Phase A3 Staging Database Runtime Security Audit (V2 — Resumed on `ACTIVE_HEALTHY` Staging)

**Audit Date (IST):** 2026-12-18  
**Audit Mode:** STRICT READ-ONLY — ZERO MODIFICATIONS  
**Target Environment:** GramReport Staging (`qzthsumimxdcgssywdoj`, `ap-northeast-2` / Seoul)  
**Production Environment (`ejpebuuingchdmffcpfn`):** STRICTLY EXCLUDED — NEVER CONTACTED  
**Prior Report Preserved:** [`PHASE_A3_RUNTIME_SECURITY_AUDIT.md`](./PHASE_A3_RUNTIME_SECURITY_AUDIT.md) (preserved unmodified)  
**Overall Phase A3 Verdict:** **COMPLETE (RUNTIME AUDIT) / NO-GO FOR LIVE TRAFFIC & MIGRATIONS** — Read-only runtime verification of staging succeeded (`ACTIVE_HEALTHY`, genuinely fresh with `0` applied migrations and `0` public objects), while **backup readiness fails (`FAIL`)**, **SSL enforcement is disabled (`database: false`)**, **network restrictions are open (`0.0.0.0/0`, `::/0`)**, **broad Supabase default ACLs (`arwdDxtm`/`rwU`/`X` to `anon` and `authenticated`) are active without `rls_auto_enable`**, and **none of the Phase A2 / M1 / M2 / M2b security controls are applied yet**.

---

## 1. Project Location & Staging Identity Verification

- **Verified Project Directory:** `/Users/apple/Documents/🚀 Projects/🌾 GramReport` (`EXISTS: True`, `package.json`: present)
- **Git Branch & HEAD:** `main` at `06f360d` (`feat(auth): enforce truthful unverified demo labeling for resident signup without real SMS OTP`)
- **Zero-Modification Compliance:** Zero tracked files modified, zero migrations applied, zero schema/ACL/role changes, zero deploys, zero `.env` or secret values printed.
- **Reference Reports Preserved & Cross-Checked:**
  - [`PHASE_A3_RUNTIME_SECURITY_AUDIT.md`](./PHASE_A3_RUNTIME_SECURITY_AUDIT.md) (V1 — blocked earlier when staging was `INACTIVE`, findings `A3-F1`–`A3-F5` preserved)
  - [`MIGRATION_AUDIT.md`](./MIGRATION_AUDIT.md) (`D1–D8`), [`MIGRATION_1_SAFETY_AUDIT.md`](./MIGRATION_1_SAFETY_AUDIT.md) … [`MIGRATION_7_SAFETY_AUDIT.md`](./MIGRATION_7_SAFETY_AUDIT.md)
  - [`M1_STATUS.md`](./M1_STATUS.md), [`M2_PUBLIC_TRACKING_DESIGN.md`](./M2_PUBLIC_TRACKING_DESIGN.md), [`M2B_GUEST_SUBMISSION_DESIGN.md`](./M2B_GUEST_SUBMISSION_DESIGN.md), [`STAGING_PREFLIGHT_REPORT.md`](./STAGING_PREFLIGHT_REPORT.md), [`STAGING_READINESS_REPORT.md`](./STAGING_READINESS_REPORT.md)

| Verification Check | Observed Runtime Value | Verdict |
|---|---|---|
| `supabase/.temp/project-ref` | `qzthsumimxdcgssywdoj` | **PASS** |
| `supabase/.temp/linked-project.json` | `ref: "qzthsumimxdcgssywdoj"`, `name: "GramReport Staging"`, `organization_id: "hnsubqozcbbuuokwwjhd"` | **PASS** |
| `npx supabase projects list --output json` — Staging | `id: "qzthsumimxdcgssywdoj"`, `name: "GramReport Staging"`, `region: "ap-northeast-2"`, `status: "ACTIVE_HEALTHY"`, `linked: true` | **PASS** |
| `npx supabase projects list --output json` — Production | `id: "ejpebuuingchdmffcpfn"`, `name: "GramReport"`, `region: "ap-southeast-1"`, `status: "INACTIVE"`, `linked: false` | **EXCLUDED / UNTOUCHED** |

**Staging Identity Verified:** **YES** (`qzthsumimxdcgssywdoj`).

---

## 2. Read-Only Connection Verification, Freshness & Migration History

All SQL inspections ran via `npx supabase db query --remote=qzthsumimxdcgssywdoj --read-only --output json` (`transaction_read_only = "on"`). Previously blocked finding **`A3-F1`** (`INACTIVE` DB) is now **RESOLVED** for read-only auditing.

### Connection Proof (`identity_and_settings`)
| Parameter | Observed Runtime Value |
|---|---|
| `db_name` | `postgres` |
| `current_user` / `session_user` | `supabase_read_only_user` / `supabase_read_only_user` |
| `pg_version` | `PostgreSQL 17.11 on x86_64-pc-linux-gnu, compiled by gcc (GCC) 15.2.0, 64-bit` |
| `transaction_read_only` | `on` |
| `ssl` (PG runtime) | `on` |
| `wal_level` / `archive_mode` | `logical` / `on` |
| `utc_now` | `2026-12-18 04:06:59.044996` |

### Database Freshness & Migration State
| Metric | Observed Runtime Value | Meaning |
|---|---|---|
| `supabase_migrations.schema_migrations` | `false` (table absent) | No CLI migrations recorded |
| `npx supabase migration list --linked` | All `10` local migrations (`20261110000001` … `20261112000002`) show blank `Remote` | **0 applied** |
| `public` base tables / views / sequences / functions | `0` / `0` / `0` / `0` | Staging is **genuinely fresh** |
| `public` RLS policies / `storage` RLS policies | `0` / `0` | No app or bucket policies exist |
| `auth.users` / `storage.buckets` / `storage.objects` | `0` / `0` / `0` | Zero user or storage data |
| `npx supabase functions list --project-ref qzthsumimxdcgssywdoj` | `[]` | **0 Edge Functions** deployed |
| `npx supabase issues --remote=qzthsumimxdcgssywdoj --type=all` | `security: complete`, `performance: complete`, `health: complete`, `issues: []` | Empty project triggers 0 advisor warnings |

---

## 3. Roles, Ownership & `BYPASSRLS` Audit

### Role Properties (`pg_roles`)
| Role | `rolsuper` | `rolbypassrls` | `rolcanlogin` | `rolcreatedb` | `rolcreaterole` | `rolinherit` | Assessment |
|---|---|---|---|---|---|---|---|
| `anon` | `false` | `false` | `false` | `false` | `false` | `true` | **PASS** (restricted API role) |
| `authenticated` | `false` | `false` | `false` | `false` | `false` | `true` | **PASS** (restricted API role) |
| `authenticator` | `false` | `false` | `true` | `false` | `false` | `false` | **PASS** (PostgREST gateway role; no `INHERIT`) |
| `service_role` | `false` | **`true`** | `false` | `false` | `false` | `true` | **PASS** (server-side only; client exposure strictly forbidden) |
| `postgres` | `false` | **`true`** | `true` | `true` | `true` | `true` | **PASS** (migration/admin role; owns `postgres` DB) |
| `supabase_admin` | **`true`** | **`true`** | `true` | `true` | `true` | `true` | **INFO** (managed platform superuser) |
| `supabase_auth_admin` | `false` | `false` | `true` | `false` | `true` | `false` | **PASS** (`auth` schema owner) |
| `supabase_storage_admin` | `false` | `false` | `true` | `false` | `true` | `false` | **PASS** (`storage` schema owner) |
| `supabase_read_only_user` | `false` | **`true`** | `true` | `false` | `false` | `true` | **PASS** (read-only audit role; member of `pg_monitor`, `pg_read_all_data`) |

### Role Membership Graph (`pg_auth_members`)
- `authenticator` → members of `anon`, `authenticated`, `service_role` (`admin_option: false`)
- `postgres` → member of `anon`, `authenticated`, `service_role`, `authenticator`, `pg_read_all_data`, `pg_monitor`, `pg_create_subscription`, `pg_signal_backend` (with `admin_option: true`), and `supabase_privileged_role` (`admin_option: false`)
- `cli_login_postgres` → member of `postgres` (`admin_option: false`)
- `supabase_realtime_admin` → member of `anon`, `authenticated`, `service_role` (`admin_option: false`)
- `supabase_storage_admin` → member of `authenticator` (`admin_option: false`)

**Database & `public` Schema Ownership Verification:**
- `pg_database.datdba` for `postgres` database = **`postgres`**
- `has_schema_privilege('postgres', 'public', 'CREATE')` = **`true`** (`postgres` inherits `pg_database_owner`, which holds `UC` on `public`)
- `has_schema_privilege('anon', 'public', 'CREATE')` = **`false`**
- `has_schema_privilege('authenticated', 'public', 'CREATE')` = **`false`**
- `has_schema_privilege('public', 'public', 'CREATE')` = **`false`**
- `has_schema_privilege('public', 'public', 'USAGE')` = **`true`**

---

## 4. Schema, Table, Sequence & Storage Privileges Audit

### Active Schemas & ACLs (`pg_namespace`)
- Schemas present: `auth`, `extensions`, `graphql`, `graphql_public`, `pgbouncer`, `public`, `realtime`, `storage`, `vault`. (`private` schema required by M2/M2b is **absent**.)
- `public` schema ACL: `{pg_database_owner=UC/pg_database_owner,=U/pg_database_owner,postgres=U/pg_database_owner,anon=U/pg_database_owner,authenticated=U/pg_database_owner,service_role=U/pg_database_owner}`. `PUBLIC`, `anon`, and `authenticated` have `USAGE` only (no `CREATE`).
- `extensions` schema ACL: `{postgres=UC/postgres,anon=U/postgres,authenticated=U/postgres,service_role=U/postgres,dashboard_user=UC/postgres}`.
- Extensions installed (`pg_extension`): `pgcrypto 1.3` (`extensions`), `uuid-ossp 1.1` (`extensions`), `pg_stat_statements 1.11` (`extensions`), `supabase_vault 0.3.1` (`vault`), `plpgsql 1.0` (`pg_catalog`).

### Existing Tables, Views, Sequences (`pg_class`)
- **`public` & `private`:** `0` tables, `0` views, `0` sequences.
- **`storage.buckets` & `storage.objects`:**
  - Owner: `supabase_storage_admin` (`owner_bypasses_rls = false`)
  - `rls_enabled = true`, `force_rls = false`
  - `relacl`: `{supabase_storage_admin=a*r*w*d*D*x*t*m*/supabase_storage_admin,service_role=arwdDxtm/supabase_storage_admin,authenticated=arwd/supabase_storage_admin,anon=arwd/supabase_storage_admin,postgres=a*r*w*d*D*x*t*m*/supabase_storage_admin}`
  - Note: `anon` and `authenticated` hold table-level `arwd` (`INSERT`, `SELECT`, `UPDATE`, `DELETE`) on `storage.buckets` and `storage.objects`, currently blocked by default-deny RLS (`rls_enabled = true` with `0` policies).

### Event Triggers (`pg_event_trigger`)
- Active triggers (all `O`, owned by `supabase_admin`): `issue_graphql_placeholder`, `issue_pg_cron_access`, `issue_pg_graphql_access`, `issue_pg_net_access`, `pgrst_ddl_watch`, `pgrst_drop_watch`.
- **`rls_auto_enable` is NOT present** on staging: tables created in `public` do **not** get RLS automatically enabled unless migrations explicitly run `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`.

---

## 5. `pg_default_acl` & Default Privileges Audit

Observed directly from `pg_default_acl` for `schema_name = 'public'` (both `owner_role = 'postgres'` and `owner_role = 'supabase_admin'`):

| Owner Role | Schema | Object Type | Observed Default ACL | Effective `anon` & `authenticated` Default Grants |
|---|---|---|---|---|
| `postgres` | `public` | `function` | `{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}` | **`EXECUTE`** (`X`) on every new function |
| `postgres` | `public` | `sequence` | `{postgres=rwU/postgres,anon=rwU/postgres,authenticated=rwU/postgres,service_role=rwU/postgres}` | **`SELECT`, `UPDATE`, `USAGE`** (`rwU`) on every new sequence |
| `postgres` | `public` | `table` | `{postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}` | **`INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN`** (`arwdDxtm`) on every new table |
| `supabase_admin` | `public` | `function` / `sequence` / `table` | Same (`X` / `rwU` / `arwdDxtm` to `postgres`, `anon`, `authenticated`, `service_role`) | Identical permissive defaults |

*(Same permissive defaults also exist on `storage` for `postgres` and on `graphql`/`graphql_public` for `supabase_admin`.)*

**Security Consequence (CRITICAL OPERATIONAL CONSTRAINT):** Because `postgres` is the migration execution role and `pg_default_acl` automatically grants `EXECUTE` on functions, `USAGE/SELECT/UPDATE` on sequences, and `arwdDxtm` on tables to `anon` and `authenticated` — **with no `rls_auto_enable` trigger** — every future migration **must**:
1. Enable RLS on 100% of created tables (and verify in post-checks).
2. Explicitly `REVOKE ALL` from `PUBLIC`, `anon`, and `authenticated` on internal/trigger/admin functions and sequences (as implemented in M1, M2, M2b).
3. Review Migration 7 (`20261110000007_grant_public_access.sql`) vs M5 function-grant hardening so privileged helpers are never left callable by `anon`.

---

## 6. Functions, `SECURITY DEFINER`, `search_path` & `EXECUTE` Grants Audit

### Custom & Application Functions (`public` and `private` schemas)
- **Observed Runtime Rows:** `0` (`[]`).
- None of the repository's functions exist yet on staging:
  - Helper functions (`is_staff(text)`, `is_panchayat_admin(text)`, `is_water_manager(text)` from migration `20261110000002`): **NOT PRESENT** (note static defect **D6**: migration 2 omits `SET search_path = ''`, requiring M5 remediation after bootstrap).
  - M1 functions (`generate_tracking_token()`, `next_complaint_id()`, `ensure_secure_tracking_token()`, `assign_complaint_id()`): **NOT PRESENT**.
  - M2 RPCs (`consume_public_tracking_attempt()`, `get_public_complaint(text)`, `get_public_timeline(text)`): **NOT PRESENT**.
  - M2b RPCs (`consume_public_submission_attempt(text)`, `create_guest_complaint(...)`): **NOT PRESENT**.

### Platform Helper Prerequisites Verified at Runtime (`auth`, `extensions`, `storage`)
| Function Signature | Owner | `SECURITY DEFINER` | `proconfig` | `anon` / `authenticated` `EXECUTE` | Status |
|---|---|---|---|---|---|
| `auth.uid()`, `auth.role()`, `auth.jwt()` | `supabase_auth_admin` | `false` | `null` | `true` / `true` | **PASS** (present) |
| `extensions.gen_random_bytes(integer)` | `postgres` | `false` | `null` | `true` / `true` | **PASS** (M1 ready) |
| `extensions.digest(text,text)` / `(bytea,text)` | `postgres` | `false` | `null` | `true` / `true` | **PASS** (M2/M2b ready) |
| `extensions.uuid_generate_v4()` | `postgres` | `false` | `null` | `true` / `true` | **PASS** |
| `storage.foldername(text)` / `extension` / `filename` | `supabase_storage_admin` | `false` | `null` | `true` / `true` | **PASS** (M5 storage RLS ready) |

---

## 7. RLS Policies & Network/Transport Controls vs. Phase A2 Security Remediation Design

- **Live `pg_policies` Count (`public`, `private`, `storage`):** `0` rows (`[]`).
- **SSL Enforcement (`npx supabase --experimental ssl-enforcement get --project-ref qzthsumimxdcgssywdoj --output json`):**
  ```json
  {
    "appliedSuccessfully": true,
    "currentConfig": {
      "database": false
    }
  }
  ```
  - **FAIL / MEDIUM-HIGH:** Database SSL enforcement is **disabled** (`database: false`), so direct Postgres connections are not forced over TLS even though PG `ssl = on`.
- **Network Restrictions (`npx supabase --experimental network-restrictions get --project-ref qzthsumimxdcgssywdoj --output json`):**
  - `"status": "applied"`, `"applied_at": "2026-12-18T04:00:12.153394+00:00"`, `"dbAllowedCidrs": ["0.0.0.0/0"]`, `"dbAllowedCidrsV6": ["::/0"]`.
  - **WARNING / MEDIUM:** All IPv4 and IPv6 addresses are allowed on the Postgres endpoint.

### Comparison Matrix (Phase A2 Design vs. Verified Staging Runtime)

| Security Area | Phase A2 / Remediation Expected | Verified Runtime State (`qzthsumimxdcgssywdoj`) | Result |
|---|---|---|---|
| **Function ownership** | Owned by migration role (`postgres`) with clean privileges | Fresh DB (`0` custom functions); `postgres` role verified non-super, `BYPASSRLS=true`, DB owner | **PASS (Platform Ready) / NOT APPLICABLE (App Objects Absent)** |
| **SECURITY DEFINER** | M1/M2/M2b + hardened helpers use `SECURITY DEFINER` safely | `0` app functions deployed yet; migration `0002` helpers still lack `search_path` (static D6) | **FAIL (Unapplied / Pending M1–M2b & M5)** |
| **`search_path`** | Empty `SET search_path = ''` (`proconfig`) on all definer functions | `0` app functions deployed yet; static D6 remains in `0002` migration | **FAIL (Unapplied / Pending M5)** |
| **Function `EXECUTE` grants** | Least privilege (`service_role` only for M1/M2b/limiters; `anon`/`auth` only for M2 RPCs) | `0` app functions deployed; `0` Edge Functions (`functions list = []`) | **FAIL (Unapplied)** |
| **Default privileges (`pg_default_acl`)** | Controlled default privileges without accidental `anon` `EXECUTE` exposure | `postgres` and `supabase_admin` default ACLs auto-grant `arwdDxtm`/`rwU`/`X` to `anon` & `authenticated`; no `rls_auto_enable` | **WARNING (Standing Platform Risk)** |
| **Table ownership** | App tables owned cleanly; `private` schema & rate-limit tables locked down | `0` app tables; `private` schema absent; `storage.buckets`/`objects` owned by `supabase_storage_admin` (`rls=t`, `0` policies) | **FAIL (Unapplied)** |
| **RLS configuration** | 15+ tables RLS-enabled, leaky D2–D4 policies closed by M2, village-scoped storage (D5) | `0` public policies, `0` storage policies (all schema/RLS fixes unapplied) | **FAIL (Unapplied)** |
| **Role permissions & transport** | Least-privilege API roles; SSL & CIDR restrictions hardened | API roles (`anon`/`authenticated`/`authenticator`) verified safe **PASS**; **`ssl-enforcement.database = false` (FAIL)**; CIDRs `0.0.0.0/0` (WARNING) | **FAIL (SSL Disabled) / WARNING (CIDRs)** |
| **Backup & PITR readiness** | Verified physical backup / PITR or verified `pg_dump` before migrations | `backups: null`, `pitr_enabled: false`, `walg_enabled: true` (`wal_level=logical`, `archive_mode=on`), no `pg_dump` | **FAIL** |

---

## 8. Backup and Recovery Readiness Re-Check

**Live Control Plane Output (`npx supabase backups list --project-ref qzthsumimxdcgssywdoj --output json`):**
```json
{
  "backups": null,
  "physical_backup_data": {},
  "pitr_enabled": false,
  "region": "ap-northeast-2",
  "walg_enabled": true
}
```
- **Physical Backups:** **MISSING** (`backups: null`, `physical_backup_data: {}`)
- **PITR:** **DISABLED** (`pitr_enabled: false`)
- **WAL Archiving:** `walg_enabled: true` on control plane; PostgreSQL runtime `wal_level = logical` and `archive_mode = on` (**metadata only** — provides zero user-accessible backup or PITR restore point while backups/PITR are unprovisioned)
- **Logical `pg_dump`:** **NOT TAKEN** (staging DB password storage still unconfirmed per [`STAGING_READINESS_REPORT.md`](./STAGING_READINESS_REPORT.md))
- **Restore Verification:** **UNVERIFIED / UNAVAILABLE**
- **Limitation Note:** Staging runs on Supabase Nano/free-tier configuration where scheduled daily backups and PITR add-ons are not active by default; logical `pg_dump` snapshots are therefore mandatory before running migrations.

---

## 9. Summary of Verified Findings & Risk Register

| ID | Severity | Status vs V1 | Verified Finding & Impact |
|---|---|---|---|
| **A3-F1** | INFO | **RESOLVED (for audit)** | Staging returned to `ACTIVE_HEALTHY`; full read-only PostgreSQL catalog audit completed under `supabase_read_only_user` (`transaction_read_only=on`). |
| **A3-F2** | **HIGH** | **CONFIRMED FAIL** | Zero backups (`backups: null`), `pitr_enabled: false`, no verified `pg_dump`. Blocks any migration push/execution. |
| **A3-F3** | **MEDIUM** | **CONFIRMED** | Postgres network restrictions permit all IPs (`0.0.0.0/0`, `::/0`; refreshed `2026-12-18T04:00:12Z`). |
| **A3-F4** | **HIGH / MEDIUM** | **NEWLY CONFIRMED FAIL** | SSL enforcement is explicitly **off** (`ssl-enforcement.currentConfig.database = false`), allowing non-TLS Postgres client connections if attempted. |
| **A3-F6** | **HIGH** | **NEWLY VERIFIED AT RUNTIME** | `pg_default_acl` grants `arwdDxtm`, `rwU`, and `EXECUTE` (`X`) to `anon`/`authenticated` for all objects created by `postgres`, and `rls_auto_enable` event trigger is absent. Any future table without RLS or function without `REVOKE` becomes immediately exposed to `anon`. |
| **A3-F7** | **HIGH (Expected Unbootstrapped State)** | **VERIFIED ABSENT** | Database is 100% empty (`0` tables, `0` functions, `0` policies, `0` Edge Functions, `0` applied migrations). Phase A2 security controls (M1/M2/M2b) and static defect fixes (`D1–D7`, `D6` missing `search_path` on `0002` helpers) are not live yet. |

---

## 10. Recommended Next Safe Steps (Strictly Gated)

1. **Before Any Migration:** Enable SSL enforcement (`database: true` via Dashboard / `ssl-enforcement`), restrict staging database network CIDRs where practical, confirm staging DB password in a password manager, and execute + verify a `pg_dump` snapshot (`A3-F2`, `A3-F3`, `A3-F4`).
2. **Design Fix Before Bootstrap:** Plan M5 / helper hardening (`SET search_path = ''` + least-privilege function `EXECUTE` revokes) alongside ordered staging bootstrap (`1–7` → `M1` → `M1b` → `M2` → `M2b` + `submit-guest-complaint` deployment) so `D2–D7` never remain open on active tables/functions (`A3-F6`, `A3-F7`).
3. **Keep `VITE_DATA_SOURCE=demo`** and keep Production (`ejpebuuingchdmffcpfn`) completely untouched until staging post-checks (`01_m1_pre.sql`..`06_m2b_post.sql`, `verify_m2_schema.sql`) pass under explicit authorization.
