import { afterEach, describe, expect, it, vi } from 'vitest';

const URL_VALUE = 'https://example.supabase.co';
const KEY_VALUE = 'sb_publishable_test_key';

async function loadClient(env: {
  url?: string;
  key?: string;
  dataSource?: string;
}) {
  vi.resetModules();
  vi.stubEnv('VITE_SUPABASE_URL', env.url ?? '');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', env.key ?? '');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
  vi.stubEnv('VITE_DATA_SOURCE', env.dataSource ?? '');
  return import('../supabaseClient');
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('live backend opt-in', () => {
  it('stays in demo mode when credentials exist without explicit opt-in', async () => {
    const client = await loadClient({ url: URL_VALUE, key: KEY_VALUE });

    expect(client.isSupabaseConfigured).toBe(false);
    expect(client.supabase).toBeNull();
    expect(client.getBackendStatus().provider).toBe('local_demo');
    expect(client.getBackendStatus().statusMessage).toContain('VITE_DATA_SOURCE');
  });

  it('enables the live client only with credentials and VITE_DATA_SOURCE=supabase', async () => {
    const client = await loadClient({
      url: URL_VALUE,
      key: KEY_VALUE,
      dataSource: 'supabase'
    });

    expect(client.isLiveBackendRequested).toBe(true);
    expect(client.isSupabaseConfigured).toBe(true);
    expect(client.supabase).not.toBeNull();
    expect(client.getBackendStatus().provider).toBe('supabase');
  });

  it('refuses placeholder credentials even when live mode is requested', async () => {
    const client = await loadClient({
      url: 'https://your-project.supabase.co',
      key: 'your-anon-key',
      dataSource: 'supabase'
    });

    expect(client.isStrictLiveMode).toBe(true);
    expect(client.isSupabaseConfigured).toBe(false);
    expect(client.supabase).toBeNull();
    expect(client.getBackendStatus().provider).toBe('supabase_unconfigured');
    expect(client.configurationError).toBeTruthy();
  });

  it('rejects privileged secret keys and invalid VITE_DATA_SOURCE values safely', async () => {
    const invalidSource = await loadClient({
      url: URL_VALUE,
      key: KEY_VALUE,
      dataSource: 'production'
    });
    expect(invalidSource.dataSourceMode).toBe('invalid');
    expect(invalidSource.isStrictLiveMode).toBe(true);
    expect(invalidSource.isSupabaseConfigured).toBe(false);
    expect(invalidSource.getBackendStatus().provider).toBe('invalid_config');

    const secretKeyClient = await loadClient({
      url: URL_VALUE,
      key: 'sb_secret_not_allowed_in_browser',
      dataSource: 'supabase'
    });
    expect(secretKeyClient.isSupabaseConfigured).toBe(false);
    expect(secretKeyClient.supabase).toBeNull();
    expect(secretKeyClient.getBackendStatus().provider).toBe('supabase_unconfigured');
  });

  it('defaults to demo mode when no configuration is present', async () => {
    const client = await loadClient({});

    expect(client.dataSourceMode).toBe('demo');
    expect(client.isStrictLiveMode).toBe(false);
    expect(client.isSupabaseConfigured).toBe(false);
    expect(client.getBackendStatus().provider).toBe('local_demo');
  });
});
