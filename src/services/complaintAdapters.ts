/**
 * Typed client adapters for public complaint tracking and complaint submission.
 *
 * UI components (`TrackComplaint`, `NewComplaintForm`) talk only to these
 * adapters, keeping backend RPC / Edge Function contracts and data-source mode
 * boundaries isolated from presentation components.
 */

import type {
  Complaint,
  ComplaintCategory,
  PriorityLevel
} from '../types/index.ts';
import {
  dataSourceMode,
  isStrictLiveMode,
  isSupabaseConfigured
} from './supabaseClient.ts';
import { generateIdempotencyKey, isSecureTrackingToken } from './ids.ts';
import { storage } from './storage.ts';
import { supabaseService } from './supabaseService.ts';

// ---------------------------------------------------------------------------
// Public Tracking Adapter (M2 RPC Contract)
// ---------------------------------------------------------------------------

export interface TrackComplaintRequest {
  query: string;
}

export type TrackComplaintResult =
  | { status: 'FOUND'; source: 'demo' | 'supabase'; complaint: Complaint }
  | { status: 'NOT_FOUND'; source: 'demo' | 'supabase' }
  | { status: 'INVALID_INPUT'; source: 'demo' | 'supabase' }
  | { status: 'INVALID_PUBLIC_TOKEN'; source: 'supabase' }
  | {
      status: 'NOT_CONFIGURED';
      code: 'BACKEND_NOT_CONFIGURED' | 'INVALID_DATA_SOURCE' | 'RPC_NOT_INSTALLED';
    }
  | { status: 'RATE_LIMITED' }
  | { status: 'ERROR'; message: string };

/**
 * Resolve a complaint for tracking according to the explicit `VITE_DATA_SOURCE`:
 * - `demo`: uses sanitized localStorage lookup (`storage.getPublicComplaintByIdOrToken`).
 * - `supabase`: validates a 128-bit `TRK-` token and invokes M2 `get_public_complaint`
 *   / `get_public_timeline` RPCs only. Never queries complaint tables directly
 *   and never silently falls back to demo storage.
 */
export async function trackPublicComplaint(
  request: TrackComplaintRequest
): Promise<TrackComplaintResult> {
  const q = (request.query || '').trim();

  if (isStrictLiveMode) {
    if (dataSourceMode === 'invalid') {
      return { status: 'NOT_CONFIGURED', code: 'INVALID_DATA_SOURCE' };
    }
    if (!isSupabaseConfigured) {
      return { status: 'NOT_CONFIGURED', code: 'BACKEND_NOT_CONFIGURED' };
    }
    if (!q) {
      return { status: 'INVALID_INPUT', source: 'supabase' };
    }

    const normalizedToken = /^trk-[0-9a-f]{32}$/i.test(q)
      ? `TRK-${q.slice(4).toLowerCase()}`
      : q;
    if (!isSecureTrackingToken(normalizedToken)) {
      return { status: 'INVALID_PUBLIC_TOKEN', source: 'supabase' };
    }

    const res = await supabaseService.getPublicComplaintByToken(normalizedToken);
    if (res.complaint) {
      return { status: 'FOUND', source: 'supabase', complaint: res.complaint };
    }
    if (res.error === 'M2_PUBLIC_TRACKING_NOT_INSTALLED') {
      return { status: 'NOT_CONFIGURED', code: 'RPC_NOT_INSTALLED' };
    }
    if (res.error === 'RATE_LIMITED') {
      return { status: 'RATE_LIMITED' };
    }
    if (res.error) {
      return { status: 'ERROR', message: res.error };
    }
    return { status: 'NOT_FOUND', source: 'supabase' };
  }

  // Local demo mode
  if (!q) {
    return { status: 'INVALID_INPUT', source: 'demo' };
  }
  const found = storage.getPublicComplaintByIdOrToken(q);
  if (!found) {
    return { status: 'NOT_FOUND', source: 'demo' };
  }
  return { status: 'FOUND', source: 'demo', complaint: found };
}

// ---------------------------------------------------------------------------
// Complaint Submission Adapter (Resident RLS / Guest M2b Edge Function Contract)
// ---------------------------------------------------------------------------

export interface SubmitComplaintRequest {
  villageId: string;
  category: ComplaintCategory;
  priority: PriorityLevel;
  title: string;
  description: string;
  ward: string;
  landmark: string;
  location?: Complaint['location'];
  photoFile?: File;
  photoUrl?: string;
  photoDataUrl?: string;
  reporterId?: string;
  reporterName?: string;
  reporterPhone?: string;
  idempotencyKey?: string;
}

export type SubmitComplaintResult =
  | {
      status: 'SUBMITTED';
      source: 'demo' | 'supabase';
      complaint: Complaint;
      isDuplicate: boolean;
    }
  | { status: 'VALIDATION_ERROR'; code: 'INVALID_SUBMISSION' }
  | { status: 'RATE_LIMITED' }
  | { status: 'IDEMPOTENCY_CONFLICT' }
  | {
      status: 'NOT_CONFIGURED';
      code:
        | 'BACKEND_NOT_CONFIGURED'
        | 'INVALID_DATA_SOURCE'
        | 'GUEST_ENDPOINT_NOT_DEPLOYED';
    }
  | { status: 'TRANSIENT_FAILURE'; message: string };

/**
 * Submit a complaint according to `VITE_DATA_SOURCE`:
 * - `demo`: writes to localStorage demo complaints with local idempotency.
 * - `supabase`: requires valid Supabase config; delegates authenticated users
 *   to RLS-enforced `complaints` insert and guests to `submit-guest-complaint`
 *   Edge Function (never direct anon table insert and never demo fallback).
 */
export async function submitComplaint(
  request: SubmitComplaintRequest
): Promise<SubmitComplaintResult> {
  const idempotencyKey = request.idempotencyKey || generateIdempotencyKey('IDEM');

  if (isStrictLiveMode) {
    if (dataSourceMode === 'invalid') {
      return { status: 'NOT_CONFIGURED', code: 'INVALID_DATA_SOURCE' };
    }
    if (!isSupabaseConfigured) {
      return { status: 'NOT_CONFIGURED', code: 'BACKEND_NOT_CONFIGURED' };
    }

    try {
      const res = await supabaseService.createComplaintOnline({
        villageId: request.villageId,
        category: request.category,
        priority: request.priority,
        title: request.title,
        description: request.description,
        ward: request.ward,
        landmark: request.landmark,
        location: request.location,
        photoFile: request.photoFile,
        photoDataUrl: request.photoDataUrl || request.photoUrl,
        reporterName: request.reporterName,
        reporterPhone: request.reporterPhone,
        idempotencyKey
      });

      if (res.complaint) {
        const confirmed: Complaint = {
          ...res.complaint,
          idempotencyKey: res.complaint.idempotencyKey || idempotencyKey
        };
        storage.upsertComplaintInCache(confirmed);
        storage.clearDraft();
        return {
          status: 'SUBMITTED',
          source: 'supabase',
          complaint: confirmed,
          isDuplicate: Boolean(res.isDuplicate)
        };
      }

      if (res.error === 'GUEST_SUBMISSION_NOT_DEPLOYED') {
        return { status: 'NOT_CONFIGURED', code: 'GUEST_ENDPOINT_NOT_DEPLOYED' };
      }
      if (res.error === 'INVALID_SUBMISSION') {
        return { status: 'VALIDATION_ERROR', code: 'INVALID_SUBMISSION' };
      }
      if (res.error === 'RATE_LIMITED') {
        return { status: 'RATE_LIMITED' };
      }
      if (res.error === 'IDEMPOTENCY_CONFLICT') {
        return { status: 'IDEMPOTENCY_CONFLICT' };
      }

      return {
        status: 'TRANSIENT_FAILURE',
        message: res.error || 'Failed to submit complaint to backend.'
      };
    } catch (err: any) {
      return {
        status: 'TRANSIENT_FAILURE',
        message: err?.message || 'Network error while submitting complaint.'
      };
    }
  }

  // Local demo mode
  const localRes = storage.createComplaint({
    ...request,
    idempotencyKey
  });
  return {
    status: 'SUBMITTED',
    source: 'demo',
    complaint: localRes.complaint,
    isDuplicate: localRes.isDuplicate
  };
}
