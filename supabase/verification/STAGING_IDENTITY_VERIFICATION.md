# Staging Identity Verification

## Purpose
Verify that the current target Supabase project is the GramReport Staging project (`qzthsumimxdcgssywdoj`) and not Production (`ejpebuuingchdmffcpfn`).

## Verification Methods

### Method 1: Check `.temp` Files (Recommended, No SQL)
Run these checks in your shell:

```bash
# 1. Check project-ref
cat supabase/.temp/project-ref
# Expected output: qzthsumimxdcgssywdoj

# 2. Check linked-project.json
cat supabase/.temp/linked-project.json
# Expected output: {"ref":"qzthsumimxdcgssywdoj","name":"GramReport Staging",...}

# 3. Confirm project URL matches
echo "Expected URL: https://qzthsumimxdcgssywdoj.supabase.co"
```

### Method 2: Environment File Check
Verify `.env.staging.local` (NOT `.env.production.local`):

```bash
cat .env.staging.local
# Expected: VITE_SUPABASE_URL=https://qzthsumimxdcgssywdoj.supabase.co
# VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_XXX

# Confirm .env.production.local is DIFFERENT
cat .env.production.local
# Expected: VITE_SUPABASE_URL=https://ejpebuuingchdmffcpfn.supabase.co
# DIFFERENT URL = staging vs production
```

### Method 3: Supabase CLI (if available)
```bash
supabase status --project-ref qzthsumimxdcgssywdoj
# Should show GramReport Staging, not production
```

### Method 4: Cross-Check Against Known Values
| Value | Expected (Staging) | Production (Never Target) |
|---|---|---|
| Project ref | `qzthsumimxdcgssywdoj` | `ejpebuuingchdmffcpfn` |
| `.temp/project-ref` | `qzthsumimxdcgssywdoj` | `ejpebuuingchdmffcpfn` |
| `.temp/linked-project.json` ref | `qzthsumimxdcgssywdoj` | `ejpebuuingchdmffcpfn` |
| `.env.staging.local` VITE_SUPABASE_URL | `https://qzthsumimxdcgssywdoj.supabase.co` | N/A |
| `.env.production.local` VITE_SUPABASE_URL | N/A | `https://ejpebuuingchdmffcpfn.supabase.co` |

## Fail-Safe Rules
- ❌ If `.env.production.local` URL appears in `.env.staging.local` → **ERROR** (configuration leak)
- ❌ If `.temp/project-ref` does not match `qzthsumimxdcgssywdoj` → **ERROR** (wrong project)
- ✅ If all checks pass → **STAGING IDENTITY VERIFIED**

## Last Verified
- 2026-11-26: Project ref `.temp/project-ref` = `qzthsumimxdcgssywdoj`
- Linked project: `GramReport Staging` (ref `qzthsumimxdcgssywdoj`)
- `.env.staging.local` URL matches staging
- `.env.production.local` URL is different (production, never target)