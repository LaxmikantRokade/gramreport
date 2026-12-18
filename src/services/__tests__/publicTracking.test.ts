import { describe, expect, it } from 'vitest';
import {
  formatPublicTimelineDate,
  mapPublicComplaintRow,
  normalizePublicActorRole,
  normalizePublicCategory,
  normalizePublicEventType,
  normalizePublicPriority,
  normalizePublicStatus,
  type PublicComplaintRow,
  type PublicTimelineRow
} from '../publicTracking';

const token = 'TRK-0123456789abcdef0123456789abcdef';

const row: PublicComplaintRow = {
  id: '#GR260101',
  village_id: 'village-uuid',
  category: 'water',
  priority: 'high',
  title: 'Broken pipeline',
  description: 'Water leaking near the school.',
  ward: 'Ward 3',
  landmark: 'Near ZP School',
  status: 'in_progress',
  assigned_department: 'Water Department',
  assigned_staff_name: 'Staff Member',
  resolution_note: null,
  created_at: '2026-01-01T10:00:00.000Z',
  updated_at: '2026-01-02T10:00:00.000Z'
};

const timeline: PublicTimelineRow[] = [
  {
    entry_kind: 'event',
    entry_id: 'evt-1',
    event_type: 'submitted',
    actor_name: 'Resident',
    actor_role: 'resident',
    description: 'Complaint submitted',
    created_at: '2026-01-01T10:00:00.000Z'
  },
  {
    entry_kind: 'update',
    entry_id: 'upd-1',
    event_type: null,
    actor_name: 'Gram Sevak',
    actor_role: 'staff',
    description: 'Team assigned',
    created_at: '2026-01-02T10:00:00.000Z'
  }
];

describe('public tracking mapping', () => {
  it('maps only public fields into the UI model', () => {
    const complaint = mapPublicComplaintRow(row, timeline, token);

    expect(complaint.id).toBe('#GR260101');
    expect(complaint.trackingToken).toBe(token);
    expect(complaint.reporterId).toBe('public');
    expect(complaint.status).toBe('in_progress');
    expect(complaint.category).toBe('water');
    expect(complaint.priority).toBe('high');
    expect(complaint.events).toHaveLength(1);
    expect(complaint.publicUpdates).toHaveLength(1);
    expect(complaint.publicUpdates[0].message).toBe('Team assigned');
  });

  it('never carries private reporter or location fields', () => {
    const complaint = mapPublicComplaintRow(row, timeline, token) as unknown as Record<string, unknown>;

    expect(complaint).not.toHaveProperty('reporterName');
    expect(complaint).not.toHaveProperty('reporterPhone');
    expect(complaint).not.toHaveProperty('reporterAuthUid');
    expect(complaint).not.toHaveProperty('latitude');
    expect(complaint).not.toHaveProperty('longitude');
    expect(complaint).not.toHaveProperty('photoStoragePath');
    expect(complaint).not.toHaveProperty('internalNotes');
    expect(complaint).not.toHaveProperty('assignedStaffId');
  });

  it('drops unknown enum values to safe defaults', () => {
    const dirty = {
      ...row,
      category: 'nonsense',
      priority: 'extreme',
      status: 'deleted'
    };

    const complaint = mapPublicComplaintRow(dirty, [], token);
    expect(complaint.category).toBe('other');
    expect(complaint.priority).toBe('normal');
    expect(complaint.status).toBe('submitted');
  });

  it('treats unknown actor/event types as system status changes', () => {
    expect(normalizePublicActorRole('unknown')).toBe('system');
    expect(normalizePublicActorRole('admin')).toBe('admin');
    expect(normalizePublicEventType('unknown')).toBe('status_changed');
    expect(normalizePublicEventType('resolved')).toBe('resolved');
  });

  it('normalises enum helpers', () => {
    expect(normalizePublicStatus('resolved')).toBe('resolved');
    expect(normalizePublicCategory('road')).toBe('road');
    expect(normalizePublicPriority('urgent')).toBe('urgent');
  });

  it('formats valid dates and passes through invalid ones', () => {
    expect(formatPublicTimelineDate('')).toBe('');
    expect(formatPublicTimelineDate('not-a-date')).toBe('not-a-date');
    expect(formatPublicTimelineDate('2026-01-02T10:00:00.000Z')).not.toBe('');
  });

  it('omits empty optional public fields', () => {
    const complaint = mapPublicComplaintRow(
      { ...row, landmark: null, assigned_department: null, assigned_staff_name: null },
      [],
      token
    );

    expect(complaint.landmark).toBe('');
    expect(complaint.assignedDepartment).toBeUndefined();
    expect(complaint.assignedStaffName).toBeUndefined();
    expect(complaint.resolutionNote).toBeUndefined();
  });

  it('normalizes mixed/lowercase tracking tokens to TRK- prefix before RPC validation', async () => {
    const { vi } = await import('vitest');
    vi.resetModules();
    const rpcMock = vi.fn().mockImplementation(async (fn: string) => {
      if (fn === 'get_public_complaint') return { data: [row], error: null };
      if (fn === 'get_public_timeline') return { data: timeline, error: null };
      return { data: [], error: null };
    });
    vi.doMock('../supabaseClient.ts', () => ({
      supabase: { rpc: rpcMock },
      isSupabaseConfigured: true,
      isStrictLiveMode: true
    }));
    const { supabaseService } = await import('../supabaseService');
    const res = await supabaseService.getPublicComplaintByToken(token.toLowerCase());
    expect(res.notFound).toBeUndefined();
    expect(res.complaint?.id).toBe('#GR260101');
    expect(rpcMock).toHaveBeenCalledWith('get_public_complaint', { p_token: token });
  });
});
