/**
 * Pure mapping helpers for the M2 public tracking RPCs.
 *
 * The database already restricts the columns and rows these RPCs return. This
 * module only normalises the public payload into the UI `Complaint` model and
 * deliberately copies **no** private field (reporter identity, coordinates,
 * photo paths, internal notes, staff ids). Keeping it pure makes the privacy
 * contract testable without a live database.
 */
import type {
  Complaint,
  ComplaintCategory,
  ComplaintEvent,
  ComplaintStatus,
  PriorityLevel
} from '../types/index.ts';

export interface PublicComplaintRow {
  id: string;
  village_id: string;
  category: string;
  priority: string;
  title: string;
  description: string;
  ward: string;
  landmark: string | null;
  status: string;
  assigned_department: string | null;
  assigned_staff_name: string | null;
  resolution_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicTimelineRow {
  entry_kind: 'event' | 'update' | string;
  entry_id: string;
  event_type: string | null;
  actor_name: string | null;
  actor_role: string | null;
  description: string | null;
  created_at: string;
}

const STATUSES: ComplaintStatus[] = [
  'submitted',
  'under_review',
  'in_progress',
  'resolved'
];

const CATEGORIES: ComplaintCategory[] = [
  'road',
  'water',
  'electricity',
  'waste',
  'cleanliness',
  'other'
];

const PRIORITIES: PriorityLevel[] = ['normal', 'high', 'urgent'];

const EVENT_TYPES: ComplaintEvent['eventType'][] = [
  'submitted',
  'reviewed',
  'assigned',
  'status_changed',
  'public_note',
  'internal_note',
  'resolved'
];

export function normalizePublicStatus(value: unknown): ComplaintStatus {
  return STATUSES.includes(value as ComplaintStatus)
    ? (value as ComplaintStatus)
    : 'submitted';
}

export function normalizePublicCategory(value: unknown): ComplaintCategory {
  return CATEGORIES.includes(value as ComplaintCategory)
    ? (value as ComplaintCategory)
    : 'other';
}

export function normalizePublicPriority(value: unknown): PriorityLevel {
  return PRIORITIES.includes(value as PriorityLevel)
    ? (value as PriorityLevel)
    : 'normal';
}

export function normalizePublicActorRole(
  value: unknown
): ComplaintEvent['actorRole'] {
  if (value === 'resident') return 'resident';
  if (value === 'staff' || value === 'panchayat_staff' || value === 'water_manager') {
    return 'staff';
  }
  if (value === 'panchayat_admin' || value === 'admin') return 'admin';
  return 'system';
}

export function normalizePublicEventType(
  value: unknown
): ComplaintEvent['eventType'] {
  return EVENT_TYPES.includes(value as ComplaintEvent['eventType'])
    ? (value as ComplaintEvent['eventType'])
    : 'status_changed';
}

/** Short, locale-independent date label used by the timeline cards. */
export function formatPublicTimelineDate(value: string | undefined): string {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Merge a public complaint row and its public timeline into the UI model.
 * `token` is the caller's own token; it is echoed back only so the UI can show
 * it. No other credential is accepted.
 */
export function mapPublicComplaintRow(
  row: PublicComplaintRow,
  timeline: PublicTimelineRow[],
  token: string
): Complaint {
  const events: ComplaintEvent[] = [];
  const publicUpdates: Complaint['publicUpdates'] = [];

  for (const entry of timeline) {
    const createdAt = formatPublicTimelineDate(entry.created_at);

    if (entry.entry_kind === 'update') {
      publicUpdates.push({
        id: String(entry.entry_id),
        date: createdAt,
        message: entry.description || '',
        author: entry.actor_name || 'Gram Panchayat'
      });
      continue;
    }

    events.push({
      id: String(entry.entry_id),
      complaintId: row.id,
      timestamp: entry.created_at || new Date().toISOString(),
      actorName: entry.actor_name || 'Gram Panchayat',
      actorRole: normalizePublicActorRole(entry.actor_role),
      eventType: normalizePublicEventType(entry.event_type),
      description: entry.description || '',
      isPublic: true
    });
  }

  return {
    id: row.id,
    trackingToken: token,
    reporterId: 'public',
    villageId: row.village_id,
    category: normalizePublicCategory(row.category),
    priority: normalizePublicPriority(row.priority),
    title: row.title,
    description: row.description,
    ward: row.ward,
    landmark: row.landmark || '',
    location: {
      ward: row.ward,
      landmark: row.landmark || '',
      villageName: row.village_id
    },
    status: normalizePublicStatus(row.status),
    assignedDepartment: row.assigned_department || undefined,
    assignedStaffName: row.assigned_staff_name || undefined,
    resolutionNote: row.resolution_note || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publicUpdates,
    events
  };
}
