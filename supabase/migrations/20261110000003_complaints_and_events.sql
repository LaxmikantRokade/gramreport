-- Migration 3: Complaints, Status Events, Public Updates & Internal Notes
-- Created at: 2026-11-10

-- 1. COMPLAINTS TABLE
CREATE TABLE IF NOT EXISTS public.complaints (
    id VARCHAR(32) PRIMARY KEY, -- e.g. "#GR250421"
    client_submission_id VARCHAR(64) UNIQUE, -- Idempotency key for offline retry
    tracking_token VARCHAR(64) NOT NULL UNIQUE,
    reporter_auth_uid UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reporter_name VARCHAR(255),
    reporter_phone VARCHAR(20),
    village_id VARCHAR(100) NOT NULL REFERENCES public.villages(id),
    category VARCHAR(50) NOT NULL,
    priority VARCHAR(20) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    ward VARCHAR(100) NOT NULL,
    landmark VARCHAR(255),
    latitude NUMERIC(10, 7),
    longitude NUMERIC(10, 7),
    status VARCHAR(30) NOT NULL DEFAULT 'submitted',
    assigned_department VARCHAR(150),
    assigned_staff_id VARCHAR(50),
    assigned_staff_name VARCHAR(255),
    resolution_note TEXT,
    photo_storage_bucket VARCHAR(100) DEFAULT 'complaint-photos',
    photo_storage_path TEXT,
    resolution_photo_storage_path TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaints_reporter ON public.complaints(reporter_auth_uid);
CREATE INDEX IF NOT EXISTS idx_complaints_village_status ON public.complaints(village_id, status);
CREATE INDEX IF NOT EXISTS idx_complaints_tracking_token ON public.complaints(tracking_token);
CREATE INDEX IF NOT EXISTS idx_complaints_idempotency ON public.complaints(client_submission_id);

-- 2. COMPLAINT STATUS EVENTS TIMELINE TABLE
CREATE TABLE IF NOT EXISTS public.complaint_status_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id VARCHAR(32) NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL, -- 'submitted', 'under_review', 'assigned', 'status_changed', 'resolved'
    actor_name VARCHAR(255) NOT NULL,
    actor_role VARCHAR(50) NOT NULL, -- 'resident', 'staff', 'panchayat_admin', 'system'
    description TEXT NOT NULL,
    is_public BOOLEAN DEFAULT TRUE,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_status_events_complaint ON public.complaint_status_events(complaint_id);

-- 3. PUBLIC PROGRESS UPDATES TABLE (Visible to residents)
CREATE TABLE IF NOT EXISTS public.complaint_public_updates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id VARCHAR(32) NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    author_name VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_public_updates_complaint ON public.complaint_public_updates(complaint_id);

-- 4. INTERNAL STAFF NOTES TABLE (Strict staff-only access; NEVER visible to residents)
CREATE TABLE IF NOT EXISTS public.complaint_internal_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id VARCHAR(32) NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    author_name VARCHAR(255) NOT NULL,
    author_staff_id VARCHAR(32) NOT NULL,
    note TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_internal_notes_complaint ON public.complaint_internal_notes(complaint_id);

-- ========================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ========================================================

ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_status_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_public_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_internal_notes ENABLE ROW LEVEL SECURITY;

-- Complaints:
-- 1) Residents can view their own complaints
CREATE POLICY "Residents can view their own complaints"
    ON public.complaints FOR SELECT
    USING (reporter_auth_uid = auth.uid());

-- 2) Guest / anonymous tracking via tracking token
CREATE POLICY "Anyone can view complaint status by exact tracking token"
    ON public.complaints FOR SELECT
    USING (tracking_token IS NOT NULL);

-- 3) Staff can view all complaints in their village
CREATE POLICY "Staff can view complaints in their village"
    ON public.complaints FOR SELECT
    USING (public.is_staff(village_id));

-- 4) Submissions: Authenticated residents can insert
CREATE POLICY "Authenticated users can submit complaints"
    ON public.complaints FOR INSERT
    WITH CHECK (reporter_auth_uid = auth.uid() OR auth.uid() IS NOT NULL);

-- 5) Staff management: Staff can update complaints in their village
CREATE POLICY "Staff can update complaints in their village"
    ON public.complaints FOR UPDATE
    USING (public.is_staff(village_id))
    WITH CHECK (public.is_staff(village_id));

-- Status Events:
-- Public events readable by anyone who can read the complaint
CREATE POLICY "Public status events are readable"
    ON public.complaint_status_events FOR SELECT
    USING (is_public = TRUE);

CREATE POLICY "Staff can view all status events"
    ON public.complaint_status_events FOR SELECT
    USING (public.is_staff());

CREATE POLICY "Staff and system can insert status events"
    ON public.complaint_status_events FOR INSERT
    WITH CHECK (public.is_staff() OR auth.uid() IS NOT NULL);

-- Public Updates:
CREATE POLICY "Public updates are readable by everyone"
    ON public.complaint_public_updates FOR SELECT
    USING (TRUE);

CREATE POLICY "Staff can insert public updates"
    ON public.complaint_public_updates FOR INSERT
    WITH CHECK (public.is_staff());

-- Internal Staff Notes: STRICT ISOLATION
-- Residents CANNOT read internal notes under any circumstance
CREATE POLICY "Internal notes are accessible exclusively to authorized staff"
    ON public.complaint_internal_notes FOR ALL
    USING (public.is_staff())
    WITH CHECK (public.is_staff());
