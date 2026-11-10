import { createClient, SupabaseClient } from '@supabase/supabase-js';

const getEnvVar = (key: string): string | undefined => {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
      return import.meta.env[key];
    }
  } catch {
    // fallback to process.env if in test environment
  }
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return process.env[key];
  }
  return undefined;
};

const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
const supabasePublishableKey = getEnvVar('VITE_SUPABASE_PUBLISHABLE_KEY') || getEnvVar('VITE_SUPABASE_ANON_KEY');

// Truthful validation: only true if actual credentials are provided (not placeholders)
export const isSupabaseConfigured = Boolean(
  supabaseUrl && 
  supabasePublishableKey &&
  !supabaseUrl.includes('your-project') &&
  !supabasePublishableKey.includes('your-anon-key') &&
  !supabasePublishableKey.includes('your-publishable-key')
);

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
  provider: 'supabase' | 'local_demo';
  statusMessage: string;
  urlHost?: string;
}

export function getBackendStatus(): BackendStatus {
  if (isSupabaseConfigured && supabaseUrl) {
    try {
      const url = new URL(supabaseUrl);
      return {
        isConfigured: true,
        provider: 'supabase',
        statusMessage: 'Connected to live Supabase backend with Row Level Security',
        urlHost: url.host
      };
    } catch {
      return {
        isConfigured: true,
        provider: 'supabase',
        statusMessage: 'Connected to Supabase'
      };
    }
  }

  return {
    isConfigured: false,
    provider: 'local_demo',
    statusMessage: 'Local Demo Mode (No external cloud keys configured)'
  };
}
