#!/usr/bin/env node
/**
 * GramReport — environment guard.
 *
 * Verifies that the resolved public Supabase configuration matches the
 * intended environment before a build. It never prints secret values and
 * never opens a network or database connection.
 *
 * Usage:
 *   node scripts/check-env.mjs development
 *   node scripts/check-env.mjs staging
 *   node scripts/check-env.mjs production
 *
 * Exit code 0 = safe to build, 1 = stop.
 */

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const PROJECT_REFS = {
  production: 'ejpebuuingchdmffcpfn',
  staging: 'qzthsumimxdcgssywdoj',
};

const MODES = {
  development: {
    label: 'local development',
    allowEmpty: true,
    allowLocalhost: true,
    expectedRefs: [PROJECT_REFS.staging],
    forbiddenRefs: [PROJECT_REFS.production],
  },
  staging: {
    label: 'staging',
    allowEmpty: false,
    allowLocalhost: false,
    expectedRefs: [PROJECT_REFS.staging],
    forbiddenRefs: [PROJECT_REFS.production],
  },
  production: {
    label: 'production',
    allowEmpty: false,
    allowLocalhost: false,
    expectedRefs: [PROJECT_REFS.production],
    forbiddenRefs: [PROJECT_REFS.staging],
  },
};

const PLACEHOLDER = /your-|placeholder|<[^>]+>|changeme|example|xxx+|not_configured/i;

function parseEnvFile(path) {
  const values = {};
  if (!existsSync(path)) return values;
  const text = readFileSync(path, 'utf8');
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }
  return values;
}

function loadModeEnv(mode) {
  const files = ['.env', '.env.local', `.env.${mode}`, `.env.${mode}.local`];
  const loaded = {};
  for (const file of files) {
    Object.assign(loaded, parseEnvFile(resolve(process.cwd(), file)));
  }
  return loaded;
}

function resolveValue(fileEnv, key) {
  if (process.env[key] !== undefined && process.env[key] !== '') return process.env[key];
  return fileEnv[key];
}

function keyKind(key) {
  if (!key) return 'missing';
  if (PLACEHOLDER.test(key)) return 'placeholder';
  if (key.startsWith('sb_secret_')) return 'secret-key';
  if (key.startsWith('sb_publishable_')) return 'publishable';
  if (key.startsWith('eyJ')) {
    try {
      const payload = JSON.parse(
        Buffer.from(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'),
      );
      if (payload.role === 'service_role') return 'service-role-jwt';
      if (payload.role === 'anon') return 'anon-jwt';
      return `jwt:${payload.role ?? 'unknown'}`;
    } catch {
      return 'jwt:unreadable';
    }
  }
  return 'unknown';
}

function fail(message) {
  console.error(`FAIL — ${message}`);
  process.exit(1);
}

function main() {
  const mode = process.argv[2] ?? 'development';
  const config = MODES[mode];
  if (!config) {
    fail(`unknown mode "${mode}". Use one of: ${Object.keys(MODES).join(', ')}.`);
  }

  console.log(`Environment guard — target: ${config.label} (mode "${mode}")`);

  const fileEnv = loadModeEnv(mode);
  const url = resolveValue(fileEnv, 'VITE_SUPABASE_URL');
  const key =
    resolveValue(fileEnv, 'VITE_SUPABASE_PUBLISHABLE_KEY') ||
    resolveValue(fileEnv, 'VITE_SUPABASE_ANON_KEY');
  const dataSource = (resolveValue(fileEnv, 'VITE_DATA_SOURCE') || 'demo').trim().toLowerCase();

  if (dataSource !== 'demo' && dataSource !== 'supabase') {
    fail(`unknown VITE_DATA_SOURCE "${dataSource}". Use "demo" or "supabase".`);
  }

  const urlMissing = !url || PLACEHOLDER.test(url);
  const keyMissing = !key || PLACEHOLDER.test(key);

  if (dataSource === 'supabase' && (urlMissing || keyMissing)) {
    fail('VITE_DATA_SOURCE=supabase requires a real VITE_SUPABASE_URL and public key.');
  }

  // Demo mode: no live credentials. Only acceptable for local development.
  if (urlMissing && keyMissing) {
    if (!config.allowEmpty) {
      fail(`no Supabase URL/key configured for ${config.label}. Refusing to build a live environment in demo mode.`);
    }
    console.log('OK — no live credentials found; app will run in local demo mode.');
    return;
  }

  if (urlMissing) fail('VITE_SUPABASE_URL is missing or still a placeholder.');
  if (keyMissing) fail('VITE_SUPABASE_PUBLISHABLE_KEY is missing or still a placeholder.');

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    fail('VITE_SUPABASE_URL is not a valid URL.');
  }

  const host = parsed.hostname;
  const refMatch = host.match(/^([a-z0-9]{20})\.supabase\.co$/);
  const isLocalhost = host === 'localhost' || host === '127.0.0.1';

  if (isLocalhost) {
    if (!config.allowLocalhost) {
      fail(`refusing local Supabase host "${host}" for ${config.label}.`);
    }
    console.log(`OK — local Supabase host "${host}" accepted for ${config.label}.`);
  } else {
    if (!refMatch) {
      fail(`unexpected host "${host}". Expected <project-ref>.supabase.co.`);
    }
    const ref = refMatch[1];

    if (config.forbiddenRefs.includes(ref)) {
      fail(
        `this configuration points at the WRONG environment (ref ${ref}). ` +
          `Refusing to build ${config.label}.`,
      );
    }
    if (!config.expectedRefs.includes(ref)) {
      fail(
        `project ref ${ref} is not the expected ${config.label} project ` +
          `(${config.expectedRefs.join(' or ')}).`,
      );
    }
    console.log(`OK — project ref ${ref} matches ${config.label}.`);
  }

  const kind = keyKind(key);
  if (kind === 'secret-key' || kind === 'service-role-jwt') {
    fail(
      `VITE_SUPABASE_PUBLISHABLE_KEY contains a ${kind}. ` +
        'A privileged key must never be bundled into client code.',
    );
  }
  if (kind === 'unknown' || kind === 'jwt:unreadable') {
    fail(`unrecognized public key format (${kind}). Use the publishable key from the project API settings.`);
  }
  if (kind === 'anon-jwt') {
    console.log('OK — legacy anon JWT detected. Prefer the newer publishable key.');
  } else {
    console.log(`OK — public key type: ${kind}.`);
  }

  if (dataSource === 'demo') {
    console.log('OK — VITE_DATA_SOURCE=demo; credentials are present but live calls are disabled.');
  } else {
    console.log('OK — VITE_DATA_SOURCE=supabase; live backend calls are enabled.');
  }

  console.log('PASS — configuration is safe for this environment.');
}

main();
