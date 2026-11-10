// Supabase client initialization with automatic local fallback detection
export const isSupabaseConfigured = Boolean(
  import.meta.env.VITE_SUPABASE_URL && 
  import.meta.env.VITE_SUPABASE_ANON_KEY &&
  !import.meta.env.VITE_SUPABASE_URL.includes('your-project')
);

export interface BackendStatus {
  isConfigured: boolean;
  provider: 'supabase' | 'local_demo';
  statusMessage: string;
}

export function getBackendStatus(): BackendStatus {
  if (isSupabaseConfigured) {
    return {
      isConfigured: true,
      provider: 'supabase',
      statusMessage: 'Connected to live Supabase backend'
    };
  }
  return {
    isConfigured: false,
    provider: 'local_demo',
    statusMessage: 'Local Demo Mode (No external cloud keys configured)'
  };
}
