# GramReport — Phase A3 Staging Database Runtime Security Audit

**Audit Date (IST):** 2026-12-18  
**Audit Mode:** STRICT READ-ONLY — ZERO MODIFICATIONS  
**Target Environment:** GramReport Staging (`qzthsumimxdcgssywdoj`, `ap-northeast-2` / Seoul)  
**Production Environment (`ejpebuuingchdmffcpfn`):** STRICTLY EXCLUDED — NEVER CONTACTED  
**Audit Result:** **BLOCKED / INCOMPLETE — STAGING DATABASE IS `INACTIVE` (PAUSED)** (`NOT VERIFIED` for live PostgreSQL runtime catalog checks; `FAIL` for backup readiness)

---

## 1. Project Path Verification

- **Verified Directory:** `/Users/apple/Documents/🚀 Projects/🌾 GramReport` (`EXISTS: True`, `package.json`: present)
- **Git Branch & HEAD:** `main` at `06f360d` (`feat(auth): enforce truthful unverified demo labeling for resident signup without real SMS OTP`)
- **Working Tree Preserved:** Zero tracked or untracked files modified, reset, stashed, or discarded during this audit. Existing uncommitted work (including frontend hardening/B2 changes, `.opencode/`, `scripts/`, `supabase/functions/`, `supabase/migrations/`, and `supabase/verification/`) remains intact.
- **Migration Files Present Locally (`supabase/migrations/`, 10 files):**
  1. `20261110000001_villages_and_wards.sql`
  2. `20261110000002_residents_and_staff.sql`
  3. `20261110000003_complaints_and_events.sql`
  4. `20261110000004_water_schedules_and_updates.sql`
  5. `20261110000005_storage_and_attachments.sql`
  6. `20261110000006_village_management.sql`
  7. `20261110000007_grant_public_access.sql`
  8. `20261111000001_m1_secure_tracking_tokens.sql`
  9. `20261112000001_m2_public_tracking.sql`
  10. `20261112000002_m2b_guest_submission.sql`
- **Prior Security & Verification Reference Baseline Reviewed:**
  - `STAGING_CONFIGURATION.md`
  - `supabase/verification/STAGING_IDENTITY_VERIFICATION.md`
  - `supabase/verification/STAGING_PREFLIGHT_REPORT.md` (historical read-only snapshot from `2026-11-14`)
  - `supabase/verification/MIGRATION_AUDIT.md` & `MIGRATION_1_SAFETY_AUDIT.md` … `MIGRATION_7_SAFETY_AUDIT.md`
  - `supabase/verification/M1_STATUS.md`, `M1_STAGING_RUNBOOK.md`, `01_m1_pre.sql`, `02_m1_post.sql`
  - `supabase/verification/M2_PUBLIC_TRACKING_DESIGN.md`, `03_m2_pre.sql`, `verify_m2_schema.sql`
  - `supabase/verification/M2B_GUEST_SUBMISSION_DESIGN.md`, `05_m2b_pre.sql`
  - `supabase/verification/STAGING_READINESS_REPORT.md`, `STAGING_BOOTSTRAP_RUNBOOK.md`, `FINAL_AUTONOMOUS_COMPLETION_REPORT.md`
  - *Baseline Documentation Note:* Searches across all workspace Markdown files found **no** documents literally named `Phase A1`, `Phase A2`, or enumerated findings `F1–F16`. The authoritative prior static security designs and defect lists present in the repository are defects **D1–D8** in `MIGRATION_AUDIT.md`, the individual migration audits (`1–7`), and the **M1 / M2 / M2b** security design specifications.

---

## 2. Staging Project Identity Verification

| Verification Check | Observed Value | Status |
|---|---|---|
| `supabase/.temp/project-ref` | `qzthsumimxdcgssywdoj` | PASS |
| `supabase/.temp/linked-project.json` | `ref: "qzthsumimxdcgssywdoj"`, `name: "GramReport Staging"`, `organization_id: "hnsubqozcbbuuokwwjhd"` | PASS |
| `supabase/.temp/postgres-version` (cached) | `17.11.0.018` | INFO |
| `npx supabase projects list --output json` — Staging | `id: "qzthsumimxdcgssywdoj"`, `name: "GramReport Staging"`, `region: "ap-northeast-2"`, `status: "INACTIVE"`, `linked: true` | **VERIFIED (PAUSED)** |
| `npx supabase projects list --output json` — Production | `id: "ejpebuuingchdmffcpfn"`, `name: "GramReport"`, `region: "ap-southeast-1"`, `status: "INACTIVE"`, `linked: false` | **EXCLUDED / UNTOUCHED** |
| `.env*` inspection | Only filenames verified (`.env.example`, `.env.staging.local`, `.env.production.local`); no file contents, keys, tokens, or passwords read or printed | PASS |

**Staging Identity Verified:** **YES** (`qzthsumimxdcgssywdoj`). No command targeted or touched `ejpebuuingchdmffcpfn`.

---

## 3. Database Connection and Read-Only Verification

All database runtime inspection attempts were restricted to read-only Supabase CLI invocations targeting `qzthsumimxdcgssywdoj`:

1. **Read-Only SQL Query Attempt (`--read-only`):**
   ```bash
   npx supabase db query --remote=qzthsumimxdcgssywdoj --read-only --output json "<SELECT current_database(), current_user, ...>"
   ```
   - **Target Banner:** `Target: project GramReport Staging (qzthsumimxdcgssywdoj) · production` *(CLI branch label for default branch, targeting ref `qzthsumimxdcgssywdoj`)*
   - **Exit Code:** `1`
   - **Observed Error:** `unexpected status 400: {"message":"Database is possibly not accessible at the moment"}`

2. **Migration History Connection Attempt (`migration list --linked`):**
   ```bash
   npx supabase migration list --linked
   ```
   - **Exit Code:** `1`
   - **Observed Error:** `Initialising login role... unexpected login role status 544: {"message":"Failed to create login role: Connection terminated due to connection timeout"}`

3. **Platform Health & Advisor Check (`supabase issues`):**
   ```bash
   npx supabase issues --remote=qzthsumimxdcgssywdoj --type=all --output-format json
   ```
   - **Exit Code:** `1`
   - **Observed JSON:**
     ```json
     {
       "issues": [],
       "checks": [
         {"type": "security", "status": "complete"},
         {"type": "performance", "status": "complete"},
         {
           "type": "health",
           "status": "unavailable",
           "reason": "project_not_active: The project status is INACTIVE. Services are not expected to respond until the project returns to ACTIVE_HEALTHY."
         }
       ],
       "target": {
         "kind": "linked",
         "project_ref": "qzthsumimxdcgssywdoj",
         "project_name": "GramReport Staging"
       }
     }
     ```

4. **Control Plane Metadata Reads (Non-SQL, Read-Only API):**
   - `npx supabase functions list --project-ref qzthsumimxdcgssywdoj --output json` → Exit `0`, `[]` (zero Edge Functions deployed).
   - `npx supabase --experimental network-restrictions get --project-ref qzthsumimxdcgssywdoj --output json` → Exit `0`, `status: "applied"`, `applied_at: "2026-11-26T09:07:25.051479+00:00"`, `dbAllowedCidrs: ["0.0.0.0/0"]`, `dbAllowedCidrsV6: ["::/0"]`.
   - `npx supabase --experimental postgres-config get --project-ref qzthsumimxdcgssywdoj --output json` → Exit `0`, `{}` (no custom PostgreSQL parameters set).
   - `npx supabase --experimental ssl-enforcement get --project-ref qzthsumimxdcgssywdoj --output json` → Exit `1`, `unexpected SSL enforcement status 500: {"message":"fetch failed"}` (database service offline).

- **Read-Only Connection Verified:** **NO.** Because `qzthsumimxdcgssywdoj` is `INACTIVE`, PostgreSQL is shut down and no `BEGIN READ ONLY;` SQL session can currently be established without changing project state (resuming/unpausing staging, which is outside strict read-only audit scope).

---

## 4. Migration History and Database Freshness

- **Current Live DB State:** **NOT VERIFIED** (PostgreSQL inaccessible while `INACTIVE`; `npx supabase migration list --linked` failed with HTTP 544 login role timeout).
- **Control Plane State Confirmed Now (`2026-12-18`):**
  - Edge Functions deployed on staging (`qzthsumimxdcgssywdoj`): **0** (`[]` — `submit-guest-complaint` is not deployed).
- **Historical Context (Not Re-Verified Today):** On `2026-11-14`, `STAGING_PREFLIGHT_REPORT.md` recorded a read-only snapshot (`supabase_read_only_user`, PostgreSQL `17.11`) showing `0` public tables, `0` views, `0` sequences, `0` functions, `0` policies, and no `supabase_migrations.schema_migrations` table. Because that snapshot is 34 days old and today's DB queries failed, live freshness **cannot** be marked verified in Phase A3.

---

## 5. Function Ownership and SECURITY DEFINER Audit

- **Runtime Verification Status:** **NOT VERIFIED** (PostgreSQL `pg_proc` catalog could not be queried while staging is `INACTIVE`).
- **Expected Targets Once Staging Is Active (Phase A2 / Migration Comparison Baseline):**
  - `public.is_staff(text)` (`20261110000002_residents_and_staff.sql`): defined as `SECURITY DEFINER`, **missing** `SET search_path = ''` in migration 2 (known defect **D6**, scheduled for M5 remediation).
  - `public.is_panchayat_admin(text)` (`20261110000002_residents_and_staff.sql`): `SECURITY DEFINER`, **missing** `SET search_path = ''` in migration 2 (defect **D6**).
  - `public.is_water_manager(text)` (`20261110000002_residents_and_staff.sql`): `SECURITY DEFINER`, **missing** `SET search_path = ''` in migration 2 (defect **D6**).
  - **M1 functions** (`generate_tracking_token()`, `next_complaint_id()`, `ensure_secure_tracking_token()`, `assign_complaint_id()`): designed with `SECURITY DEFINER` and `SET search_path = ''`.
  - **M2 RPCs** (`consume_public_tracking_attempt()`, `get_public_complaint(text)`, `get_public_timeline(text)`): designed with `SECURITY DEFINER` and `SET search_path = ''`.
  - **M2b RPCs** (`consume_public_submission_attempt(text)`, `create_guest_complaint(...)`): designed with `SECURITY DEFINER` and `SET search_path = ''`.

---

## 6. Function EXECUTE Permission Audit

- **Runtime Verification Status:** **NOT VERIFIED** (`pg_proc.proacl` and `has_function_privilege(...)` could not run while staging is `INACTIVE`).
- **Expected Migration vs Phase A2 Security Constraints (To Verify Upon Re-Audit):**
  - Migration `20261110000007_grant_public_access.sql` executes `GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;` and `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;` (defect **D7**).
  - If migrations `1–7` were ever applied without explicit revokes, helper functions and any newly created functions inherit `EXECUTE` for `PUBLIC`/`anon`/`authenticated`.
  - Phase A2 / M1 / M2 / M2b require:
    - M1 internal/trigger functions (`generate_tracking_token`, `next_complaint_id`, `ensure_secure_tracking_token`, `assign_complaint_id`): `service_role` only (`PUBLIC`/`anon`/`authenticated` revoked).
    - M2 `consume_public_tracking_attempt()`: internal only (`PUBLIC`/`anon`/`authenticated` revoked).
    - M2 `get_public_complaint(text)` and `get_public_timeline(text)`: `anon`, `authenticated`, `service_role` only (`PUBLIC` revoked if hardened).
    - M2b `consume_public_submission_attempt(text)` and `create_guest_complaint(...)`: `service_role` only (`PUBLIC`/`anon`/`authenticated` revoked).

---

## 7. Default Privileges Audit

- **Runtime Verification Status:** **NOT VERIFIED** (`pg_default_acl` could not be queried while staging is `INACTIVE`).
- **Historical & Static Baseline Reference:** `STAGING_PREFLIGHT_REPORT.md` (§6) documented broad Supabase platform defaults on `public` (`Tables: arwdDxtm`, `Sequences: rwU`, `Functions: X` for `anon`/`authenticated`), and Migration 7 repeats `ALTER DEFAULT PRIVILEGES IN SCHEMA public ... TO anon, authenticated`. Actual current `pg_default_acl` rows must be inspected once staging returns to `ACTIVE_HEALTHY`.

---

## 8. Table and Schema Ownership Audit

- **Runtime Verification Status:** **NOT VERIFIED** (`pg_class`, `pg_namespace`, `pg_policies`, `information_schema.table_privileges`, `relrowsecurity`, `relforcerowsecurity`, and `storage.buckets` / `storage.objects` could not be queried while staging is `INACTIVE`).
- **Static Risk Carryover to Confirm at Runtime:**
  - Migration 3 (`20261110000003_complaints_and_events.sql`) contains leaky SELECT policies (`tracking_token IS NOT NULL` on `complaints`, `USING (is_public = TRUE)` on `complaint_status_events`, `USING (TRUE)` on `complaint_public_updates` — defects **D2–D4**) that remain active after `1–7` until M2 is applied and `anon` table `SELECT` is revoked.
  - Migration 5 (`20261110000005_storage_and_attachments.sql`) allows any active staff to read any photo in `complaint-photos` without village scoping (defect **D5**).

---

## 9. Role and BYPASSRLS Audit

- **Runtime Verification Status:** **NOT VERIFIED** (`pg_roles` and role membership/inheritance tables could not be queried while staging is `INACTIVE`).
- **Known Requirement for Future Verification:** Must confirm `rolsuper`, `rolbypassrls`, `rolcanlogin`, `rolcreatedb`, `rolcreaterole`, and `pg_auth_members` for `postgres`, `anon`, `authenticated`, `service_role`, `supabase_admin`, and `supabase_read_only_user` once the database is active.

---

## 10. Backup and Recovery Readiness

**Observed Live Control Plane Metadata (`npx supabase backups list --project-ref qzthsumimxdcgssywdoj --output json`):**

```json
{
  "backups": null,
  "physical_backup_data": {},
  "pitr_enabled": false,
  "region": "ap-northeast-2",
  "walg_enabled": true
}
```

| Backup / Recovery Dimension | Classification | Runtime Evidence |
|---|---|---|
| Verified Physical Backup | **MISSING BACKUP COVERAGE** | `"backups": null`, `"physical_backup_data": {}` via `supabase backups list` |
| Point-in-Time Recovery (PITR) | **MISSING BACKUP COVERAGE** | `"pitr_enabled": false` |
| WAL Archiving Metadata | **BACKUP METADATA ONLY** | `"walg_enabled": true` returned by Control Plane, but zero physical backups exist and no PITR recovery window is enabled |
| Logical `pg_dump` Backup | **MISSING BACKUP COVERAGE** | Per `STAGING_READINESS_REPORT.md` §2 and `STAGING_BOOTSTRAP_RUNBOOK.md` §1, no `pg_dump` file exists and DB password storage is unconfirmed |
| Restore Capability | **UNVERIFIED RESTORE CAPABILITY** | No backup artifact or PITR target exists to test or verify restore against |

---

## 11. Phase A2 Security Design vs. Actual Staging Runtime Comparison

| Security Area | Phase A2 / Remediation Expected | Actual Staging State (`qzthsumimxdcgssywdoj`) | Result |
|---|---|---|---|
| **Function ownership** | Owned by migration role (`postgres`) without unintended elevation across schemas | DB `INACTIVE`; `pg_proc` / `pg_roles` unreachable (`status 400`) | **NOT VERIFIED** |
| **SECURITY DEFINER** | Hardened functions (`M1`/`M2`/`M2b` + hardened helpers in M5) use `SECURITY DEFINER` with safe owner + explicit boundaries | DB `INACTIVE`; `prosecdef` unreachable | **NOT VERIFIED** |
| **`search_path`** | Empty `SET search_path = ''` with schema-qualified references (`proconfig`) on all `SECURITY DEFINER` functions (including M5 remediation for `is_staff`, `is_panchayat_admin`, `is_water_manager`) | DB `INACTIVE`; `proconfig` unreachable | **NOT VERIFIED** |
| **Function `EXECUTE` grants** | Least privilege: internal/M1/M2b functions `service_role` only; M2 tracking RPCs `anon`/`authenticated`; `PUBLIC` revoked | DB `INACTIVE`; `proacl` / `has_function_privilege` unreachable (Edge Functions verified `[]` on control plane) | **NOT VERIFIED** |
| **Default privileges** | No automatic broad `EXECUTE` exposure to `anon`/`PUBLIC` on future functions (`pg_default_acl` controlled) | DB `INACTIVE`; `pg_default_acl` unreachable | **NOT VERIFIED** |
| **Table ownership** | Tables/sequences owned cleanly; `private` schema & rate-limit tables inaccessible to `anon`/`authenticated` | DB `INACTIVE`; `pg_class` / `pg_namespace` unreachable | **NOT VERIFIED** |
| **RLS configuration** | RLS enabled on all exposed tables; leaky policies D2–D4 replaced by M2; storage village scoping hardened (D5) | DB `INACTIVE`; `relrowsecurity` / `pg_policies` unreachable | **NOT VERIFIED** |
| **Role permissions** | `anon`/`authenticated` lack `SUPERUSER`/`BYPASSRLS`/`LOGIN`; `service_role` restricted server-side; `network-restrictions` restricted where required | DB `INACTIVE`; `pg_roles` unreachable. Control plane shows `network-restrictions` allow `0.0.0.0/0` & `::/0` | **NOT VERIFIED** |
| **Backup readiness** | Verified physical backup / PITR or verified `pg_dump` before any migration | Control plane verified: `backups: null`, `pitr_enabled: false`, `walg_enabled: true` (metadata only); no verified `pg_dump` | **FAIL** |

---

## 12. Security & Operational Findings

| ID | Title | Severity | Summary |
|---|---|---|---|
| **A3-F1** | **Staging Database Is `INACTIVE` — Live Catalog Audit Blocked** | **HIGH** | `qzthsumimxdcgssywdoj` is paused (`INACTIVE`), preventing read-only SQL inspection of tables, policies, functions, grants, default ACLs, and roles. Phase A3 runtime sign-off cannot complete until staging is active and inspected. |
| **A3-F2** | **No Active Backups or PITR Coverage on Staging** | **HIGH** | `supabase backups list` reports `backups: null` and `pitr_enabled: false`, and no local `pg_dump` exists. Applying migrations without a verified backup/restore point violates release safety gates. |
| **A3-F3** | **PostgreSQL Network Restrictions Open to All IPs (`0.0.0.0/0`, `::/0`)** | **MEDIUM** | Control plane `network-restrictions get` confirms unrestricted CIDR access (`0.0.0.0/0`, `::/0`) on direct Postgres port access (though mitigated at runtime while project is paused). Restrict before storing sensitive test data or going live. |
| **A3-F4** | **SSL Enforcement Status Could Not Be Verified** | **MEDIUM** | `ssl-enforcement get` failed with HTTP 500 `fetch failed` while staging is paused. Must confirm SSL enforcement before enabling live connections. |
| **A3-F5** | **Prepared Repo Migrations Contain Unremediated Static Defects (`D1–D7`) Until M2/M5 Applied** | **INFO / CARRIED FORWARD** | Static inspections (`MIGRATION_AUDIT.md`) confirm `20261110000002_residents_and_staff.sql` lacks `SET search_path = ''` on helper functions (`D6`), `20261110000007_grant_public_access.sql` opens default function `EXECUTE` (`D7`), and `submit-guest-complaint` is not yet deployed (`functions list = []`). Runtime presence remains `NOT VERIFIED` until DB resumes. |

---

## 13. Exact Evidence Per Finding

- **A3-F1 (`INACTIVE` / Blocked Read-Only Connection):**
  - `npx supabase projects list --output json`:
    `{'id': 'qzthsumimxdcgssywdoj', 'name': 'GramReport Staging', 'region': 'ap-northeast-2', 'status': 'INACTIVE', 'linked': True}`
  - `npx supabase db query --remote=qzthsumimxdcgssywdoj --read-only --output json ...`:
    `unexpected status 400: {"message":"Database is possibly not accessible at the moment"}`
  - `npx supabase migration list --linked`:
    `unexpected login role status 544: {"message":"Failed to create login role: Connection terminated due to connection timeout"}`
  - `npx supabase issues --remote=qzthsumimxdcgssywdoj --type=all --output-format json`:
    `"health":{"status":"unavailable","reason":"project_not_active: The project status is INACTIVE. Services are not expected to respond until the project returns to ACTIVE_HEALTHY."}`
- **A3-F2 (Missing Backup / PITR):**
  - `npx supabase backups list --project-ref qzthsumimxdcgssywdoj --output json`:
    `{"backups": null, "physical_backup_data": {}, "pitr_enabled": false, "region": "ap-northeast-2", "walg_enabled": true}`
  - `STAGING_READINESS_REPORT.md` §2 confirms `Backup taken: ❌ NO`.
- **A3-F3 (Unrestricted DB CIDRs):**
  - `npx supabase --experimental network-restrictions get --project-ref qzthsumimxdcgssywdoj --output json`:
    `{"applied_at": "2026-11-26T09:07:25.051479+00:00", "config": {"dbAllowedCidrs": ["0.0.0.0/0"], "dbAllowedCidrsV6": ["::/0"]}, "entitlement": "allowed", "status": "applied"}`
- **A3-F4 (SSL Enforcement Unverified):**
  - `npx supabase --experimental ssl-enforcement get --project-ref qzthsumimxdcgssywdoj --output json`:
    `unexpected SSL enforcement status 500: {"message":"fetch failed","errorEventId":"4dac8155e8e74c8986d07258a3a030f7"}`
- **A3-F5 (Edge Functions Absent & Static Migration Gaps):**
  - `npx supabase functions list --project-ref qzthsumimxdcgssywdoj --output json`: `[]`
  - `supabase/migrations/20261110000002_residents_and_staff.sql` lines 81–116 (`is_staff`, `is_panchayat_admin`, `is_water_manager` lack `SET search_path = ''`) and `supabase/migrations/20261110000007_grant_public_access.sql` lines 4–11.

---

## 14. Recommended Remediation Actions (Safe Sequence)

1. **Operator Action — Resume Staging Only:** In the Supabase Dashboard, restore/unpause **GramReport Staging** (`qzthsumimxdcgssywdoj`, Seoul) until status is `ACTIVE_HEALTHY`. Do **not** resume or touch Production (`ejpebuuingchdmffcpfn`).
2. **Re-Run Read-Only Phase A3 Catalog Audit Immediately After Unpause:** Execute `BEGIN READ ONLY;` catalog queries (or `npx supabase db query --remote=qzthsumimxdcgssywdoj --read-only`) covering Sections A–F (`pg_proc`, `proconfig`, `proacl`, `pg_default_acl`, `pg_class`, `pg_policies`, `pg_roles`, `supabase_migrations.schema_migrations`) and `--experimental ssl-enforcement get`.
3. **Establish Verified Backup Baseline First:** Store the staging DB password in a password manager (never in `.env*` or chat), take and readability-verify a `pg_dump` snapshot (or enable managed backups/PITR), and record restore verification before running any DDL.
4. **Harden Network & Transport Controls:** Verify SSL enforcement is enabled and narrow `network-restrictions` before allowing non-demo staging traffic.
5. **Remain NO-GO on Migrations Until A3 Catalog & Backup Gates Pass:** Only after A3 completes with real catalog evidence and a verified backup should ordered staging bootstrap (`1–7` → `M1` → `M1b` → `M2` → `M2b` + M5 helper hardening + `submit-guest-complaint` deploy) be authorized.

---

## 15. Overall Phase A3 Verdict

- **Phase A3 Verdict:** **INCOMPLETE / BLOCKED (`NO-GO` FOR MIGRATIONS OR WRITES)**
- Staging identity (`qzthsumimxdcgssywdoj`) is unambiguously verified and production (`ejpebuuingchdmffcpfn`) was completely avoided, but staging is **`INACTIVE`**, blocking all read-only PostgreSQL runtime inspections (`NOT VERIFIED` across sections A–F). Additionally, staging backup readiness is **FAIL** (`backups: null`, `pitr_enabled: false`, no verified `pg_dump`).
