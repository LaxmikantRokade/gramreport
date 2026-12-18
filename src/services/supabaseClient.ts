import { createClient, SupabaseClient } from '@supabase/supabase-js';

const getEnvVar = (key: string): string | undefined => {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && (import.meta.env as any)[key]) {
      return (import.meta.env as any)[key];
    }
  } catch {
    // fallback to process.env if in test environment
  }
  try {
    const proc = (globalThis as any).process;
    if (proc && proc.env && proc.env[key]) {
      return proc.env[key];
    }
  } catch {
    // fallback
  }
  return undefined;
};

const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
const supabasePublishableKey = getEnvVar('VITE_SUPABASE_PUBLISHABLE_KEY') || getEnvVar('VITE_SUPABASE_ANON_KEY');

export type DataSourceMode = 'demo' | 'supabase' | 'invalid';

/**
 * Live data source is an explicit opt-in.
 *
 * Credentials alone must never switch the app into live mode: staging has
 * credentials configured while migrations 1–7 / M1 / M3–M6 are still NO-GO.
 * Set `VITE_DATA_SOURCE=supabase` only after the backend gates pass.
 */
const rawDataSource = (getEnvVar('VITE_DATA_SOURCE') || 'demo').trim().toLowerCase();
export const dataSourceMode: DataSourceMode =
  rawDataSource === 'demo'
    ? 'demo'
    : rawDataSource === 'supabase'
    ? 'supabase'
    : 'invalid';
export const isLiveBackendRequested = dataSourceMode === 'supabase';
export const isStrictLiveMode = dataSourceMode !== 'demo';

function isValidHttpUrl(value: string | undefined): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isPrivilegedClientKey(value: string | undefined): boolean {
  if (!value) return false;
  if (value.startsWith('sb_secret_')) return true;
  if (value.startsWith('eyJ')) {
    try {
      const payload = JSON.parse(
        atob(value.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))
      );
      return payload?.role === 'service_role';
    } catch {
      return false;
    }
  }
  return false;
}

const hasValidUrl = Boolean(
  supabaseUrl &&
    !supabaseUrl.includes('your-project') &&
    !supabaseUrl.includes('placeholder') &&
    isValidHttpUrl(supabaseUrl)
);

const hasValidPublicKey = Boolean(
  supabasePublishableKey &&
    !supabasePublishableKey.includes('your-anon-key') &&
    !supabasePublishableKey.includes('your-publishable-key') &&
    !supabasePublishableKey.includes('placeholder') &&
    !isPrivilegedClientKey(supabasePublishableKey)
);

const hasCredentials = hasValidUrl && hasValidPublicKey;

export const configurationError: string | null = (() => {
  if (dataSourceMode === 'invalid') {
    return `Invalid VITE_DATA_SOURCE "${rawDataSource}". Allowed values are "demo" or "supabase".`;
  }
  if (dataSourceMode === 'supabase') {
    if (isPrivilegedClientKey(supabasePublishableKey)) {
      return 'Privileged service_role or secret keys must never be configured in browser client variables.';
    }
    if (!hasValidUrl) {
      return 'VITE_DATA_SOURCE=supabase requires a valid VITE_SUPABASE_URL.';
    }
    if (!hasValidPublicKey) {
      return 'VITE_DATA_SOURCE=supabase requires a valid VITE_SUPABASE_PUBLISHABLE_KEY.';
    }
  }
  return null;
})();

// Truthful validation: live mode requires both valid credentials and explicit opt-in.
export const isSupabaseConfigured = isLiveBackendRequested && hasCredentials;

// Initialize Supabase Client with public publishable key (protected by PostgreSQL Row Level Security)
// Secrets and service-role keys are never exposed in browser client code
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabasePublishableKey!, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true
      }
    })
  : null;

export interface BackendStatus {
  isConfigured: boolean;
  provider: 'supabase' | 'local_demo' | 'supabase_unconfigured' | 'invalid_config';
  statusMessage: string;
  urlHost?: string;
}

export function getBackendStatus(): BackendStatus {
  if (dataSourceMode === 'invalid') {
    return {
      isConfigured: false,
      provider: 'invalid_config',
      statusMessage: configurationError || 'Invalid VITE_DATA_SOURCE configuration'
    };
  }

  if (isLiveBackendRequested && !hasCredentials) {
    return {
      isConfigured: false,
      provider: 'supabase_unconfigured',
      statusMessage: configurationError || 'Supabase mode enabled but credentials are missing or invalid'
    };
  }

  if (isSupabaseConfigured && supabaseUrl) {
    try {
      const url = new URL(supabaseUrl);
      return {
        isConfigured: true,
        provider: 'supabase',
        statusMessage: 'Live Supabase backend enabled with Row Level Security',
        urlHost: url.host
      };
    } catch {
      return {
        isConfigured: true,
        provider: 'supabase',
        statusMessage: 'Live Supabase backend enabled'
      };
    }
  }

  if (hasCredentials && !isLiveBackendRequested) {
    return {
      isConfigured: false,
      provider: 'local_demo',
      statusMessage:
        'Local Demo Mode — credentials found but VITE_DATA_SOURCE is not set to "supabase"'
    };
  }

  return {
    isConfigured: false,
    provider: 'local_demo',
    statusMessage: 'Local Demo Mode (No external cloud keys configured)'
  };
}
