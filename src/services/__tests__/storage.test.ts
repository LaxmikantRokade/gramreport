import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type StorageModule = typeof import('../storage');
type Storage = StorageModule['storage'];

async function freshStorage(): Promise<{ storage: Storage; mod: StorageModule }> {
  localStorage.clear();
  vi.resetModules();
  const mod = await import('../storage');
  return { storage: mod.storage, mod };
}

const baseComplaint = {
  villageId: 'shirur-rural',
  category: 'road' as const,
  priority: 'normal' as const,
  title: 'रस्त्यावर खड्डा आहे',
  description: 'मुख्य रस्त्यावर मोठा खड्डा पडला आहे, दुरुस्ती आवश्यक आहे.',
  ward: 'वॉर्ड २: गावठाण',
  landmark: 'ग्रामपंचायत रस्ता'
};

describe('complaint creation and idempotency', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('issues a high-entropy token that is not the retry key', async () => {
    const { storage } = await freshStorage();
    const result = storage.createComplaint({
      ...baseComplaint,
      idempotencyKey: 'IDEM-TEST-0001'
    });

    expect(result.isDuplicate).toBe(false);
    expect(result.complaint.trackingToken).toMatch(/^TRK-[0-9a-f]{32}$/);
    expect(result.complaint.trackingToken).not.toBe('IDEM-TEST-0001');
    expect(result.complaint.idempotencyKey).toBe('IDEM-TEST-0001');
  });

  it('returns the same complaint for a repeated retry key', async () => {
    const { storage } = await freshStorage();
    const first = storage.createComplaint({ ...baseComplaint, idempotencyKey: 'IDEM-TEST-0002' });
    const second = storage.createComplaint({ ...baseComplaint, idempotencyKey: 'IDEM-TEST-0002' });

    expect(second.isDuplicate).toBe(true);
    expect(second.complaint.id).toBe(first.complaint.id);
    expect(storage.getAllComplaints().filter(c => c.id === first.complaint.id)).toHaveLength(1);
  });

  it('does not treat a token value as a retry key', async () => {
    const { storage } = await freshStorage();
    const first = storage.createComplaint({ ...baseComplaint, idempotencyKey: 'IDEM-TEST-0003' });
    const second = storage.createComplaint({ ...baseComplaint });

    expect(second.complaint.id).not.toBe(first.complaint.id);
    expect(second.isDuplicate).toBe(false);
  });
});

describe('public tracking lookup', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('allows token lookup without a session and hides private fields', async () => {
    const { storage } = await freshStorage();
    storage.logoutResident();

    const found = storage.getPublicComplaintByIdOrToken('TRK-9821-421');
    expect(found?.id).toBe('#GR250421');
    expect(found?.reporterPhone).toBeUndefined();
    expect(found?.reporterName).toBeUndefined();
    expect(found?.reporterId).toBe('public');
    expect(found?.idempotencyKey).toBeUndefined();
    expect(found?.photoUrl).toBeUndefined();
    expect(found?.location?.latitude).toBeUndefined();
    expect(found?.location?.longitude).toBeUndefined();
    expect(found?.internalNotes).toBeUndefined();
    expect(found?.events.every(event => event.isPublic)).toBe(true);
  });

  it('refuses a guessable complaint ID without ownership', async () => {
    const { storage } = await freshStorage();
    storage.logoutResident();

    expect(storage.getPublicComplaintByIdOrToken('#GR250421')).toBeNull();
  });

  it('allows the owning resident to look up their own ID', async () => {
    const { storage } = await freshStorage();

    const found = storage.getPublicComplaintByIdOrToken('#GR250421');
    expect(found?.id).toBe('#GR250421');
  });

  it('does not expose the demo resident after sign-out', async () => {
    const { storage } = await freshStorage();
    storage.logoutResident();

    expect(storage.getResidentComplaints()).toEqual([]);
  });

  it('lets authorized staff see internal notes', async () => {
    const { storage, mod } = await freshStorage();
    storage.loginStaff(mod.DEMO_STAFF_ACCOUNTS[0]);

    const found = storage.getPublicComplaintByIdOrToken('#GR250421');
    expect(found?.internalNotes?.length).toBeGreaterThan(0);
    expect(found?.reporterPhone).toBeTruthy();
  });
});

describe('demo resident authentication', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('rejects an empty or wrong passcode', async () => {
    const { storage } = await freshStorage();
    storage.logoutResident();

    expect(storage.loginResident('9822012345', '').error).toBeTruthy();
    expect(storage.loginResident('9822012345', 'wrong').error).toBeTruthy();
    expect(storage.loginResident('9822012345', '1234').account?.authUid).toBe('resident-demo-current');
  });

  it('never persists the passcode in the session blob', async () => {
    const { storage } = await freshStorage();

    const session = JSON.parse(
      localStorage.getItem('gramreport_current_resident_session_v1') || '{}'
    );
    expect(session.passwordHash).toBeUndefined();
    expect(storage.getCurrentResident()?.passwordHash).toBeUndefined();
  });

  it('requires the current passcode to change the phone number', async () => {
    const { storage } = await freshStorage();

    const denied = storage.changeResidentPhone('resident-demo-current', '9876543210', '');
    expect(denied.success).toBe(false);

    const allowed = storage.changeResidentPhone('resident-demo-current', '9876543210', '1234');
    expect(allowed.success).toBe(true);
  });
});

describe('offline queue', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('keeps incomplete drafts instead of deleting them', async () => {
    const { storage } = await freshStorage();
    storage.queueOfflineComplaint({
      id: 'queue-incomplete',
      priority: 'normal',
      title: '',
      description: '',
      ward: '',
      landmark: '',
      lastSaved: new Date().toISOString()
    });

    const synced = storage.syncOfflineQueue();
    expect(synced).toBe(0);
    expect(storage.getOfflineQueue()).toHaveLength(1);
  });

  it('deduplicates retries with the same idempotency key', async () => {
    const { storage } = await freshStorage();
    const draft = {
      id: 'queue-dedupe',
      ...baseComplaint,
      idempotencyKey: 'OFFLINE-DEDUPE-1',
      lastSaved: new Date().toISOString()
    };

    storage.queueOfflineComplaint(draft);
    storage.queueOfflineComplaint(draft);

    expect(storage.getOfflineQueue()).toHaveLength(1);
  });

  it('keeps the complaint text when the photo exceeds storage quota', async () => {
    const { storage } = await freshStorage();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    setItem.mockImplementationOnce(() => {
      throw new DOMException('quota exceeded', 'QuotaExceededError');
    });

    const result = storage.queueOfflineComplaint({
      id: 'queue-photo',
      ...baseComplaint,
      photoDataUrl: 'data:image/jpeg;base64,AAAA',
      idempotencyKey: 'OFFLINE-PHOTO-1',
      lastSaved: new Date().toISOString()
    });
    setItem.mockRestore();

    expect(result).toEqual({ queued: true, photoDropped: true });
    const queue = storage.getOfflineQueue();
    expect(queue).toHaveLength(1);
    expect(queue[0].title).toBe(baseComplaint.title);
    expect(queue[0].photoDataUrl).toBeUndefined();
  });

  it('syncs a complete draft once and clears the queue', async () => {
    const { storage } = await freshStorage();
    storage.queueOfflineComplaint({
      id: 'queue-complete',
      ...baseComplaint,
      idempotencyKey: 'OFFLINE-COMPLETE-1',
      lastSaved: new Date().toISOString()
    });

    const synced = storage.syncOfflineQueue();
    expect(synced).toBe(1);
    expect(storage.getOfflineQueue()).toHaveLength(0);

    const stored = storage.getAllComplaints().find(c => c.idempotencyKey === 'OFFLINE-COMPLETE-1');
    expect(stored?.trackingToken).toMatch(/^TRK-[0-9a-f]{32}$/);
  });
});

describe('dataUrlToFile', () => {
  it('rebuilds a File with the original mime type', async () => {
    const { mod } = await freshStorage();
    const file = mod.dataUrlToFile('data:image/png;base64,iVBORw0KGgo=', 'photo.jpg');

    expect(file).toBeInstanceOf(File);
    expect(file?.type).toBe('image/png');
    expect(file?.name).toBe('photo.png');
  });

  it('returns undefined for a non data URL', async () => {
    const { mod } = await freshStorage();
    expect(mod.dataUrlToFile('https://example.com/photo.jpg')).toBeUndefined();
  });
});

describe('offline queue sync in strict live Supabase mode', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    localStorage.clear();
  });

  async function freshLiveStorage(withCredentials = true) {
    localStorage.clear();
    vi.resetModules();
    vi.stubEnv('VITE_DATA_SOURCE', 'supabase');
    vi.stubEnv('VITE_SUPABASE_URL', withCredentials ? 'https://example.supabase.co' : '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', withCredentials ? 'sb_publishable_test_key' : '');
    const supaServiceMod = await import('../supabaseService');
    const storageMod = await import('../storage');
    return {
      storage: storageMod.storage,
      supabaseService: supaServiceMod.supabaseService
    };
  }

  it('inserts server-confirmed complaint into local cache using server ID and clears queue', async () => {
    const { storage, supabaseService } = await freshLiveStorage(true);
    expect(storage.getAllComplaints()).toEqual([]);

    const key = 'OFFLINE-1730000000000-0123456789abcdef0123456789abcdef';
    storage.queueOfflineComplaint({
      id: 'queue-live-1',
      ...baseComplaint,
      photoDataUrl: 'data:image/jpeg;base64,/9j/AAA=',
      idempotencyKey: key,
      lastSaved: new Date().toISOString()
    });

    const serverComplaint = {
      id: '#GR990101',
      trackingToken: 'TRK-abcdefabcdefabcdefabcdefabcdefab',
      idempotencyKey: key,
      reporterId: 'auth-uid-1',
      villageId: 'shirur-rural',
      category: 'road' as const,
      priority: 'normal' as const,
      title: baseComplaint.title,
      description: baseComplaint.description,
      ward: baseComplaint.ward,
      landmark: baseComplaint.landmark,
      photoUrl: 'https://signed.example/photo.jpg',
      status: 'submitted' as const,
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
      publicUpdates: [],
      events: []
    };

    const spy = vi
      .spyOn(supabaseService, 'createComplaintOnline')
      .mockResolvedValueOnce({ complaint: serverComplaint, isDuplicate: false });

    const res = await storage.syncOfflineQueueAsync();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(res.syncedCount).toBe(1);
    expect(res.remainingCount).toBe(0);
    expect(storage.getOfflineQueue()).toHaveLength(0);

    const cached = storage.getAllComplaints();
    expect(cached).toHaveLength(1);
    expect(cached[0].id).toBe('#GR990101');
    expect(cached[0].trackingToken).toBe(serverComplaint.trackingToken);
    expect(cached[0].photoUrl).toBe('https://signed.example/photo.jpg');
  });

  it('deduplicates local cache on duplicate server confirmation', async () => {
    const { storage, supabaseService } = await freshLiveStorage(true);
    const key = 'OFFLINE-1730000000000-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    const existingServerComplaint = {
      id: '#GR990202',
      trackingToken: 'TRK-11111111111111111111111111111111',
      idempotencyKey: key,
      reporterId: 'guest',
      villageId: 'shirur-rural',
      category: 'road' as const,
      priority: 'normal' as const,
      title: baseComplaint.title,
      description: baseComplaint.description,
      ward: baseComplaint.ward,
      landmark: baseComplaint.landmark,
      status: 'submitted' as const,
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
      publicUpdates: [],
      events: []
    };

    storage.upsertComplaintInCache(existingServerComplaint);
    storage.queueOfflineComplaint({
      id: 'queue-dup-1',
      ...baseComplaint,
      idempotencyKey: key,
      lastSaved: new Date().toISOString()
    });

    vi.spyOn(supabaseService, 'createComplaintOnline').mockResolvedValueOnce({
      complaint: existingServerComplaint,
      isDuplicate: true
    });

    const res = await storage.syncOfflineQueueAsync();
    expect(res.syncedCount).toBe(1);
    expect(storage.getAllComplaints().filter(c => c.id === '#GR990202')).toHaveLength(1);
  });

  it('handles partial failures safely without losing queued items or idempotency keys', async () => {
    const { storage, supabaseService } = await freshLiveStorage(true);
    const key1 = 'OFFLINE-1730000000000-11111111111111111111111111111111';
    const key2 = 'OFFLINE-1730000000000-22222222222222222222222222222222';

    storage.queueOfflineComplaint({
      id: 'q1',
      ...baseComplaint,
      title: 'First complaint',
      idempotencyKey: key1,
      lastSaved: new Date().toISOString()
    });
    storage.queueOfflineComplaint({
      id: 'q2',
      ...baseComplaint,
      title: 'Second complaint',
      photoDataUrl: 'data:image/jpeg;base64,/9j/AAA=',
      idempotencyKey: key2,
      lastSaved: new Date().toISOString()
    });

    vi.spyOn(supabaseService, 'createComplaintOnline')
      .mockResolvedValueOnce({
        complaint: {
          id: '#GR990301',
          trackingToken: 'TRK-22222222222222222222222222222222',
          idempotencyKey: key1,
          reporterId: 'guest',
          villageId: 'shirur-rural',
          category: 'road',
          priority: 'normal',
          title: 'First complaint',
          description: baseComplaint.description,
          ward: baseComplaint.ward,
          landmark: baseComplaint.landmark,
          status: 'submitted',
          createdAt: '2026-12-01T10:00:00Z',
          updatedAt: '2026-12-01T10:00:00Z',
          publicUpdates: [],
          events: []
        },
        isDuplicate: false
      })
      .mockRejectedValueOnce(new Error('Network down'));

    const res = await storage.syncOfflineQueueAsync();
    expect(res.syncedCount).toBe(1);
    expect(res.remainingCount).toBe(1);
    expect(storage.getAllComplaints().map(c => c.id)).toEqual(['#GR990301']);

    const remaining = storage.getOfflineQueue();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].idempotencyKey).toBe(key2);
    expect(remaining[0].photoDataUrl).toBe('data:image/jpeg;base64,/9j/AAA=');
  });

  it('refuses demo fallback and preserves queue when live mode lacks credentials', async () => {
    const { storage } = await freshLiveStorage(false);
    storage.queueOfflineComplaint({
      id: 'q-unconf',
      ...baseComplaint,
      idempotencyKey: 'OFFLINE-1730000000000-33333333333333333333333333333333',
      lastSaved: new Date().toISOString()
    });

    const syncRes = await storage.syncOfflineQueueAsync();
    expect(syncRes.syncedCount).toBe(0);
    expect(syncRes.remainingCount).toBe(1);
    expect(syncRes.error).toBe('NOT_CONFIGURED');
    expect(storage.getOfflineQueue()).toHaveLength(1);
    expect(storage.getAllComplaints()).toEqual([]);

    const createRes = await storage.createComplaintAsync(baseComplaint);
    expect(createRes.error).toBe('NOT_CONFIGURED');
    expect(createRes.complaint).toBeUndefined();
    expect(storage.getAllComplaints()).toEqual([]);
  });
});
