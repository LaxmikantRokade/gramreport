# Contributing to GramReport

Thank you for contributing to **GramReport** (`ग्रामतक्रार`), a citizen grievance and village service portal for rural Maharashtra Gram Panchayats.

## Core Principles

1. **Preserve Security & Privacy Boundaries:** Never weaken RLS policies, route guards, field allowlists, CORS checks, or tracking token rules. Never query complaint tables directly for public tracking or expose internal staff notes to residents.
2. **Never Commit Secrets or `.env.*.local` Files:** Only [`.env.example`](./.env.example) belongs in Git. Never place `service_role` keys, `sb_secret_*` keys, database passwords, SMS credentials, or Vercel share/bypass tokens in code or documentation.
3. **Maintain Multilingual Parity:** Every new user-facing string in `src/i18n/translations.ts` must keep **Marathi (`mr`)**, **Hindi (`hi`)**, and **English (`en`)** key parity intact (currently `330` keys per language).
4. **Respect Environment Separation:** Local development defaults safely to `VITE_DATA_SOURCE=demo`. Staging (`qzthsumimxdcgssywdoj`) and Production (`ejpebuuingchdmffcpfn`) must never be mixed, and Production must never be modified without explicit release approval.

## Local Development Workflow

```bash
npm ci
npm run env:check:development
npm run dev
```

## Required Checks Before Opening a Pull Request

Run all checks locally and verify zero failures:

```bash
npm run typecheck
npm test
npm run env:check:development
npm run build
npm audit --omit=dev
```

## Pull Request Checklist

- [ ] Scope is focused and preserves existing working flows across Demo and Supabase modes.
- [ ] All `mr`, `hi`, and `en` translations are updated cleanly with no missing keys.
- [ ] Relevant Vitest tests in `src/**/__tests__/` are added or updated and pass (`npm test`).
- [ ] `git status` and `git diff` contain no `.env.*.local`, build artifacts (`dist/`), temporary files, or secret tokens.
- [ ] Any database schema change is added strictly as a new numbered migration in `supabase/migrations/` with verification queries rather than editing previously applied migrations.
