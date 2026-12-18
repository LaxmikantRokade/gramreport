import { afterEach, describe, expect, it, vi } from 'vitest';

async function loadAdapters(env: {
  dataSource?: string;
  url?: string;
  key?: string;
}) {
  localStorage.clear();
  vi.resetModules();
  vi.stubEnv('VITE_DATA_SOURCE', env.dataSource ?? 'demo');
  vi.stubEnv('VITE_SUPABASE_URL', env.url ?? '');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', env.key ?? '');
  const adapters = await import('../complaintAdapters');
  const supaService = await import('../supabaseService');
  const storageMod = await import('../storage');
  return {
    ...adapters,
    supabaseService: supaService.supabaseService,
    storage: storageMod.storage
  };
}

const sampleRequest = {
  villageId: 'shirur-rural',
  category: 'water' as const,
  priority: 'high' as const,
  title: 'मुख्य पाईपलाईन फुटली आहे',
  description: 'शाळेसमोरची पाण्याची पाईपलाईन फुटली असून पाणी वाया जात आहे.',
  ward: 'वॉर्ड १: बाजारपेठ',
  landmark: 'जिल्हा परिषद शाळा'
};

describe('complaintAdapters — trackPublicComplaint', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    localStorage.clear();
  });

  it('tracks sanitized public complaints by token in demo mode', async () => {
    const { trackPublicComplaint, storage } = await loadAdapters({ dataSource: 'demo' });
    storage.logoutResident();

    const found = await trackPublicComplaint({ query: 'TRK-9821-421' });
    expect(found.status).toBe('FOUND');
    if (found.status !== 'FOUND') return;
    expect(found.source).toBe('demo');
    expect(found.complaint.id).toBe('#GR250421');
    expect(found.complaint.internalNotes).toBeUndefined();
    expect(found.complaint.reporterPhone).toBeUndefined();
  });

  it('returns NOT_CONFIGURED without falling back to demo when supabase credentials are missing', async () => {
    const { trackPublicComplaint } = await loadAdapters({
      dataSource: 'supabase',
      url: '',
      key: ''
    });

    const res = await trackPublicComplaint({ query: 'TRK-9821-421' });
    expect(res).toEqual({ status: 'NOT_CONFIGURED', code: 'BACKEND_NOT_CONFIGURED' });
  });

  it('rejects short #GR IDs in supabase mode without calling RPC', async () => {
    const { trackPublicComplaint, supabaseService } = await loadAdapters({
      dataSource: 'supabase',
      url: 'https://example.supabase.co',
      key: 'sb_publishable_test'
    });
    const spy = vi.spyOn(supabaseService, 'getPublicComplaintByToken');

    const res = await trackPublicComplaint({ query: '#GR250421' });
    expect(res).toEqual({ status: 'INVALID_PUBLIC_TOKEN', source: 'supabase' });
    expect(spy).not.toHaveBeenCalled();
  });

  it('maps missing M2 RPC to NOT_CONFIGURED and PT429 to RATE_LIMITED', async () => {
    const { trackPublicComplaint, supabaseService } = await loadAdapters({
      dataSource: 'supabase',
      url: 'https://example.supabase.co',
      key: 'sb_publishable_test'
    });
    const token = 'TRK-0123456789abcdef0123456789abcdef';

    vi.spyOn(supabaseService, 'getPublicComplaintByToken')
      .mockResolvedValueOnce({ error: 'M2_PUBLIC_TRACKING_NOT_INSTALLED' })
      .mockResolvedValueOnce({ error: 'RATE_LIMITED' });

    const missing = await trackPublicComplaint({ query: token });
    expect(missing).toEqual({ status: 'NOT_CONFIGURED', code: 'RPC_NOT_INSTALLED' });

    const limited = await trackPublicComplaint({ query: token });
    expect(limited).toEqual({ status: 'RATE_LIMITED' });
  });
});

describe('complaintAdapters — submitComplaint', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    localStorage.clear();
  });

  it('creates and deduplicates complaints in demo mode', async () => {
    const { submitComplaint } = await loadAdapters({ dataSource: 'demo' });
    const key = 'IDEM-1730000000000-0123456789abcdef0123456789abcdef';

    const first = await submitComplaint({ ...sampleRequest, idempotencyKey: key });
    expect(first.status).toBe('SUBMITTED');
    if (first.status !== 'SUBMITTED') return;
    expect(first.source).toBe('demo');
    expect(first.isDuplicate).toBe(false);

    const retry = await submitComplaint({ ...sampleRequest, idempotencyKey: key });
    expect(retry.status).toBe('SUBMITTED');
    if (retry.status !== 'SUBMITTED') return;
    expect(retry.isDuplicate).toBe(true);
    expect(retry.complaint.id).toBe(first.complaint.id);
  });

  it('returns NOT_CONFIGURED without writing demo records when supabase config is incomplete', async () => {
    const { submitComplaint, storage } = await loadAdapters({
      dataSource: 'supabase',
      url: 'https://your-project-ref.supabase.co',
      key: 'your-publishable-key-here'
    });

    const res = await submitComplaint(sampleRequest);
    expect(res).toEqual({ status: 'NOT_CONFIGURED', code: 'BACKEND_NOT_CONFIGURED' });
    expect(storage.getAllComplaints()).toEqual([]);
  });

  it('maps guest Edge Function 404, validation, rate limit, and server-confirmed insert accurately', async () => {
    const { submitComplaint, supabaseService, storage } = await loadAdapters({
      dataSource: 'supabase',
      url: 'https://example.supabase.co',
      key: 'sb_publishable_test'
    });

    const spy = vi.spyOn(supabaseService, 'createComplaintOnline')
      .mockResolvedValueOnce({ error: 'GUEST_SUBMISSION_NOT_DEPLOYED' })
      .mockResolvedValueOnce({ error: 'INVALID_SUBMISSION' })
      .mockResolvedValueOnce({ error: 'RATE_LIMITED' })
      .mockResolvedValueOnce({ error: 'IDEMPOTENCY_CONFLICT' })
      .mockResolvedValueOnce({
        complaint: {
          id: '#GR991001',
          trackingToken: 'TRK-abcdefabcdefabcdefabcdefabcdefab',
          reporterId: 'guest',
          villageId: 'shirur-rural',
          category: 'water',
          priority: 'high',
          title: sampleRequest.title,
          description: sampleRequest.description,
          ward: sampleRequest.ward,
          landmark: sampleRequest.landmark,
          status: 'submitted',
          createdAt: '2026-12-01T10:00:00Z',
          updatedAt: '2026-12-01T10:00:00Z',
          publicUpdates: [],
          events: []
        },
        isDuplicate: false
      });

    expect(await submitComplaint(sampleRequest)).toEqual({
      status: 'NOT_CONFIGURED',
      code: 'GUEST_ENDPOINT_NOT_DEPLOYED'
    });
    expect(await submitComplaint(sampleRequest)).toEqual({
      status: 'VALIDATION_ERROR',
      code: 'INVALID_SUBMISSION'
    });
    expect(await submitComplaint(sampleRequest)).toEqual({ status: 'RATE_LIMITED' });
    expect(await submitComplaint(sampleRequest)).toEqual({ status: 'IDEMPOTENCY_CONFLICT' });

    const ok = await submitComplaint(sampleRequest);
    expect(ok.status).toBe('SUBMITTED');
    expect(storage.getAllComplaints().map(c => c.id)).toEqual(['#GR991001']);
    expect(spy).toHaveBeenCalledTimes(5);
  });
});
