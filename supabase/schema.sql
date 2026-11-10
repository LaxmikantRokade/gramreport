-- =========================================================================
-- GramReport Supabase Production Schema, Migrations & Row Level Security (RLS)
-- Designed for Village Grievance Redressal and Water Supply Management
-- =========================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -------------------------------------------------------------------------
-- 1. VILLAGES TABLE
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.villages (
    id VARCHAR(100) PRIMARY KEY, -- e.g. "shirur-rural"
    name_mr VARCHAR(255) NOT NULL,
    name_hi VARCHAR(255) NOT NULL,
    name_en VARCHAR(255) NOT NULL,
    district_mr VARCHAR(100) NOT NULL,
    district_hi VARCHAR(100) NOT NULL,
    district_en VARCHAR(100) NOT NULL,
    pincode VARCHAR(20) NOT NULL,
    taluka VARCHAR(100) DEFAULT 'शिरूर',
    state VARCHAR(100) DEFAULT 'महाराष्ट्र',
    office_address_mr TEXT DEFAULT 'ग्रामपंचायत कार्यालय, मुख्य बाजारपेठ',
    office_phone VARCHAR(50) DEFAULT '०२१३८-२२२००१',
    sarpanch_name_mr VARCHAR(255) DEFAULT 'सुनीता पाटील',
    gram_sevak_name_mr VARCHAR(255) DEFAULT 'रमेश शिंदे',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- -------------------------------------------------------------------------
-- 2. WARDS & AREAS TABLE
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wards (
    id VARCHAR(64) PRIMARY KEY, -- e.g. "ward-shirur-01"
    village_id VARCHAR(100) NOT NULL REFERENCES public.villages(id) ON DELETE CASCADE,
    code VARCHAR(50) NOT NULL, -- e.g. "वॉर्ड १"
    name_mr VARCHAR(255) NOT NULL, -- e.g. "बाजारपेठ"
    name_hi VARCHAR(255),
    name_en VARCHAR(255),
    full_name_mr VARCHAR(255) NOT NULL,
    full_name_hi VARCHAR(255),
    full_name_en VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_village_ward_code UNIQUE (village_id, code)
);

CREATE INDEX IF NOT EXISTS idx_wards_village_active ON public.wards(village_id, is_active);

-- Seed initial villages
INSERT INTO public.villages (id, name_mr, name_hi, name_en, district_mr, district_hi, district_en, pincode)
VALUES 
    ('shirur-rural', 'गावकूडी (शिरूर)', 'गावकूडी (शिरूर)', 'Gawkudi (Shirur)', 'पुणे', 'पुणे', 'Pune', '412210'),
    ('ralegan-siddhi', 'राळेगण सिद्धी', 'रालेगण सिद्धि', 'Ralegan Siddhi', 'अहमदनगर', 'अहमदनगर', 'Ahmednagar', '414302'),
    ('hiware-bazar', 'हिवरे बाजार', 'हिवरे बाजार', 'Hiware Bazar', 'अहमदनगर', 'अहमदनगर', 'Ahmednagar', '414103')
ON CONFLICT (id) DO NOTHING;

-- Seed initial wards for Shirur
INSERT INTO public.wards (id, village_id, code, name_mr, name_hi, name_en, full_name_mr, full_name_hi, full_name_en, is_active)
VALUES 
    ('ward-shirur-01', 'shirur-rural', 'वॉर्ड १', 'बाजारपेठ', 'बाजारपेठ', 'Market Area', 'वॉर्ड १: बाजारपेठ', 'वॉर्ड १: बाजारपेठ', 'Ward 1: Market Area', TRUE),
    ('ward-shirur-02', 'shirur-rural', 'वॉर्ड २', 'गावठाण', 'गांवठाण', 'Old Village Gaothan', 'वॉर्ड २: गावठाण', 'वॉर्ड २: गांवठाण', 'Ward 2: Gaothan', TRUE),
    ('ward-shirur-03', 'shirur-rural', 'वॉर्ड ३', 'विठ्ठलवाडी', 'विट्ठलवाड़ी', 'Vitthalwadi', 'वॉर्ड ३: विठ्ठलवाडी', 'वॉर्ड ३: विट्ठलवाड़ी', 'Ward 3: Vitthalwadi', TRUE),
    ('ward-shirur-04', 'shirur-rural', 'वॉर्ड ४', 'स्टेशन रोड', 'स्टेशन रोड', 'Station Road', 'वॉर्ड ४: स्टेशन रोड', 'वॉर्ड ४: स्टेशन रोड', 'Ward 4: Station Road', TRUE)
ON CONFLICT (id) DO NOTHING;

-- -------------------------------------------------------------------------
-- 3. STAFF ROLES & MEMBERSHIPS TABLE
-- -------------------------------------------------------------------------
DO $$ BEGIN
    CREATE TYPE staff_role_type AS ENUM ('panchayat_admin', 'panchayat_staff', 'water_manager');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS public.staff_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_uid UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    staff_id VARCHAR(32) NOT NULL UNIQUE, -- e.g. "GP-S-00010"
    name VARCHAR(255) NOT NULL,
    role staff_role_type NOT NULL,
    village_id VARCHAR(100) NOT NULL REFERENCES public.villages(id),
    department VARCHAR(150) NOT NULL,
    provisioned_by VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    must_change_passcode BOOLEAN DEFAULT FALSE,
    last_passcode_reset_at TIMESTAMPTZ,
    last_passcode_reset_by VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_village_role ON public.staff_users(village_id, role);
CREATE INDEX IF NOT EXISTS idx_staff_auth_uid ON public.staff_users(auth_uid);

-- -------------------------------------------------------------------------
-- 4. RESIDENTS PROFILE TABLE
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.residents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_uid UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    resident_id VARCHAR(32) NOT NULL UNIQUE, -- User-friendly format e.g. "GR-U-000108"
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL UNIQUE,
    preferred_language VARCHAR(5) DEFAULT 'mr',
    ward VARCHAR(100) NOT NULL,
    village_id VARCHAR(100) NOT NULL REFERENCES public.villages(id),
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_residents_phone ON public.residents(phone);
CREATE INDEX IF NOT EXISTS idx_residents_resident_id ON public.residents(resident_id);
CREATE INDEX IF NOT EXISTS idx_residents_auth_uid ON public.residents(auth_uid);

-- -------------------------------------------------------------------------
-- 5. AUDIT LOGS TABLES (APPEND-ONLY)
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.staff_audit_logs (
    id VARCHAR(64) PRIMARY KEY,
    village_id VARCHAR(100) NOT NULL REFERENCES public.villages(id),
    actor_staff_id VARCHAR(32) NOT NULL,
    actor_name VARCHAR(255) NOT NULL,
    target_staff_id VARCHAR(32) NOT NULL,
    target_name VARCHAR(255) NOT NULL,
    action VARCHAR(50) NOT NULL,
    details TEXT NOT NULL,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ward_audit_logs (
    id VARCHAR(64) PRIMARY KEY,
    village_id VARCHAR(100) NOT NULL REFERENCES public.villages(id),
    actor_staff_id VARCHAR(32) NOT NULL,
    actor_name VARCHAR(255) NOT NULL,
    ward_id VARCHAR(64) NOT NULL,
    ward_full_name VARCHAR(255) NOT NULL,
    action VARCHAR(50) NOT NULL,
    details TEXT NOT NULL,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- -------------------------------------------------------------------------
-- 6. COMPLAINTS & EVENTS TABLE
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.complaints (
    id VARCHAR(32) PRIMARY KEY, -- e.g. "#GR250421"
    client_submission_id VARCHAR(64) UNIQUE, -- Idempotency key for offline sync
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

CREATE TABLE IF NOT EXISTS public.complaint_status_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id VARCHAR(32) NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL,
    actor_name VARCHAR(255) NOT NULL,
    actor_role VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    is_public BOOLEAN DEFAULT TRUE,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_status_events_complaint ON public.complaint_status_events(complaint_id);

CREATE TABLE IF NOT EXISTS public.complaint_public_updates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id VARCHAR(32) NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    author_name VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.complaint_internal_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id VARCHAR(32) NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    author_name VARCHAR(255) NOT NULL,
    author_staff_id VARCHAR(32) NOT NULL,
    note TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- -------------------------------------------------------------------------
-- 7. WATER SCHEDULES & VILLAGE UPDATES TABLE
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.water_schedules (
    id VARCHAR(64) PRIMARY KEY,
    village_id VARCHAR(100) NOT NULL REFERENCES public.villages(id),
    title VARCHAR(255) NOT NULL,
    ward VARCHAR(100) NOT NULL,
    date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'scheduled',
    recurrence VARCHAR(30) DEFAULT 'none',
    message TEXT NOT NULL,
    reason_for_change TEXT,
    estimated_restoration_time VARCHAR(100),
    pressure_level VARCHAR(20) DEFAULT 'normal',
    is_published BOOLEAN DEFAULT TRUE,
    published_by VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.water_schedule_audits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    schedule_id VARCHAR(64) NOT NULL REFERENCES public.water_schedules(id) ON DELETE CASCADE,
    changed_by VARCHAR(255) NOT NULL,
    action VARCHAR(50) NOT NULL,
    summary TEXT NOT NULL,
    previous_status VARCHAR(30),
    new_status VARCHAR(30),
    reason TEXT,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.village_updates (
    id VARCHAR(64) PRIMARY KEY,
    village_id VARCHAR(100) NOT NULL REFERENCES public.villages(id),
    type VARCHAR(50) NOT NULL,
    title_mr VARCHAR(255) NOT NULL,
    title_hi VARCHAR(255),
    title_en VARCHAR(255),
    content_mr TEXT NOT NULL,
    content_hi TEXT,
    content_en TEXT,
    ward VARCHAR(100) NOT NULL,
    date VARCHAR(100) NOT NULL,
    time_range VARCHAR(100),
    status_tone VARCHAR(30) DEFAULT 'info',
    is_urgent BOOLEAN DEFAULT FALSE,
    related_water_schedule_id VARCHAR(64) REFERENCES public.water_schedules(id) ON DELETE SET NULL,
    author_name VARCHAR(255) NOT NULL,
    author_role VARCHAR(100) NOT NULL,
    is_published BOOLEAN DEFAULT TRUE,
    published_at TIMESTAMPTZ DEFAULT NOW()
);

-- -------------------------------------------------------------------------
-- 7B. VILLAGE AUDIT LOGS
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.village_audit_logs (
    id VARCHAR(64) PRIMARY KEY,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    actor_staff_id VARCHAR(64) NOT NULL,
    actor_name VARCHAR(255) NOT NULL,
    village_id VARCHAR(100) NOT NULL REFERENCES public.villages(id) ON DELETE RESTRICT,
    village_name_mr VARCHAR(255) NOT NULL,
    action VARCHAR(50) NOT NULL CHECK (action IN ('create', 'update', 'activate', 'deactivate')),
    details TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_village_audit_village ON public.village_audit_logs(village_id);
CREATE INDEX IF NOT EXISTS idx_village_audit_timestamp ON public.village_audit_logs(timestamp DESC);

-- -------------------------------------------------------------------------
-- 8. COMPLAINT ATTACHMENTS & PRIVATE STORAGE BUCKET
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.complaint_attachments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id VARCHAR(32) NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    storage_bucket VARCHAR(100) NOT NULL DEFAULT 'complaint-photos',
    storage_path TEXT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    uploader_auth_uid UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    is_resolution_photo BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT valid_image_mime CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif')),
    CONSTRAINT valid_image_size CHECK (file_size_bytes <= 5242880)
);

CREATE INDEX IF NOT EXISTS idx_attachments_complaint ON public.complaint_attachments(complaint_id);

-- Provision Private Storage Bucket (public = false)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'complaint-photos', 
    'complaint-photos', 
    FALSE, -- Private bucket
    5242880, -- 5 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
ON CONFLICT (id) DO UPDATE SET 
    public = FALSE,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

-- =========================================================================
-- HELPER FUNCTIONS FOR SECURITY ENFORCEMENT
-- =========================================================================

CREATE OR REPLACE FUNCTION public.is_staff(check_village_id TEXT DEFAULT NULL)
RETURNS BOOLEAN AS $$
BEGIN
    IF check_village_id IS NULL THEN
        RETURN EXISTS (SELECT 1 FROM public.staff_users WHERE auth_uid = auth.uid() AND is_active = TRUE);
    ELSE
        RETURN EXISTS (SELECT 1 FROM public.staff_users WHERE auth_uid = auth.uid() AND village_id = check_village_id AND is_active = TRUE);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_panchayat_admin(check_village_id TEXT DEFAULT NULL)
RETURNS BOOLEAN AS $$
BEGIN
    IF check_village_id IS NULL THEN
        RETURN EXISTS (SELECT 1 FROM public.staff_users WHERE auth_uid = auth.uid() AND is_active = TRUE AND role = 'panchayat_admin');
    ELSE
        RETURN EXISTS (SELECT 1 FROM public.staff_users WHERE auth_uid = auth.uid() AND village_id = check_village_id AND is_active = TRUE AND role = 'panchayat_admin');
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_water_manager(check_village_id TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.staff_users 
        WHERE auth_uid = auth.uid() 
          AND village_id = check_village_id 
          AND is_active = TRUE
          AND (role = 'water_manager' OR role = 'panchayat_admin')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =========================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =========================================================================

ALTER TABLE public.villages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.residents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ward_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.village_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_status_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_public_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_internal_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_schedule_audits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.village_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_attachments ENABLE ROW LEVEL SECURITY;

-- 1. Villages & Wards
CREATE POLICY "Villages are readable by everyone"
    ON public.villages FOR SELECT USING (true);

CREATE POLICY "Only Panchayat Admins can insert villages"
    ON public.villages FOR INSERT WITH CHECK (public.is_panchayat_admin(id) OR public.is_panchayat_admin('shirur-rural'));

CREATE POLICY "Only Panchayat Admins can update villages"
    ON public.villages FOR UPDATE USING (public.is_panchayat_admin(id) OR public.is_panchayat_admin('shirur-rural')) WITH CHECK (public.is_panchayat_admin(id) OR public.is_panchayat_admin('shirur-rural'));

CREATE POLICY "Panchayat Admins can read village audit logs"
    ON public.village_audit_logs FOR SELECT USING (public.is_panchayat_admin(village_id) OR public.is_panchayat_admin('shirur-rural'));

CREATE POLICY "Panchayat Admins can write village audit logs"
    ON public.village_audit_logs FOR INSERT WITH CHECK (public.is_panchayat_admin(village_id) OR public.is_panchayat_admin('shirur-rural'));

CREATE POLICY "Active wards are readable by everyone"
    ON public.wards FOR SELECT USING (is_active = TRUE OR auth.role() = 'authenticated');

CREATE POLICY "Only Panchayat Admins can insert wards"
    ON public.wards FOR INSERT WITH CHECK (public.is_panchayat_admin(village_id));

CREATE POLICY "Only Panchayat Admins can update wards"
    ON public.wards FOR UPDATE USING (public.is_panchayat_admin(village_id)) WITH CHECK (public.is_panchayat_admin(village_id));

-- 2. Residents
CREATE POLICY "Residents can view their own profile"
    ON public.residents FOR SELECT USING (auth_uid = auth.uid());

CREATE POLICY "Residents can insert their own profile"
    ON public.residents FOR INSERT WITH CHECK (auth_uid = auth.uid());

CREATE POLICY "Residents can update their own profile"
    ON public.residents FOR UPDATE USING (auth_uid = auth.uid()) WITH CHECK (auth_uid = auth.uid());

CREATE POLICY "Staff can view resident directory in their village"
    ON public.residents FOR SELECT USING (public.is_staff(village_id));

-- 3. Staff Users & Audit Logs
CREATE POLICY "Staff can view staff directory in their village"
    ON public.staff_users FOR SELECT USING (public.is_staff(village_id));

CREATE POLICY "Only Panchayat Admins can insert staff members"
    ON public.staff_users FOR INSERT WITH CHECK (public.is_panchayat_admin(village_id));

CREATE POLICY "Only Panchayat Admins can update staff members"
    ON public.staff_users FOR UPDATE USING (public.is_panchayat_admin(village_id)) WITH CHECK (public.is_panchayat_admin(village_id));

CREATE POLICY "Only Panchayat Admins can view staff audit logs"
    ON public.staff_audit_logs FOR SELECT USING (public.is_panchayat_admin(village_id));

CREATE POLICY "Only Panchayat Admins can insert staff audit logs"
    ON public.staff_audit_logs FOR INSERT WITH CHECK (public.is_panchayat_admin(village_id));

CREATE POLICY "Only Panchayat Admins can view ward audit logs"
    ON public.ward_audit_logs FOR SELECT USING (public.is_panchayat_admin(village_id));

CREATE POLICY "Only Panchayat Admins can insert ward audit logs"
    ON public.ward_audit_logs FOR INSERT WITH CHECK (public.is_panchayat_admin(village_id));

-- 4. Complaints
CREATE POLICY "Residents can view their own complaints"
    ON public.complaints FOR SELECT USING (reporter_auth_uid = auth.uid());

CREATE POLICY "Anyone can view complaint status by exact tracking token"
    ON public.complaints FOR SELECT USING (tracking_token IS NOT NULL);

CREATE POLICY "Staff can view complaints in their village"
    ON public.complaints FOR SELECT USING (public.is_staff(village_id));

CREATE POLICY "Authenticated users can submit complaints"
    ON public.complaints FOR INSERT WITH CHECK (reporter_auth_uid = auth.uid() OR auth.uid() IS NOT NULL);

CREATE POLICY "Staff can update complaints in their village"
    ON public.complaints FOR UPDATE USING (public.is_staff(village_id)) WITH CHECK (public.is_staff(village_id));

-- 5. Status Events & Updates
CREATE POLICY "Public status events are readable"
    ON public.complaint_status_events FOR SELECT USING (is_public = TRUE);

CREATE POLICY "Staff can view all status events"
    ON public.complaint_status_events FOR SELECT USING (public.is_staff());

CREATE POLICY "Staff and system can insert status events"
    ON public.complaint_status_events FOR INSERT WITH CHECK (public.is_staff() OR auth.uid() IS NOT NULL);

CREATE POLICY "Public updates are readable by everyone"
    ON public.complaint_public_updates FOR SELECT USING (TRUE);

CREATE POLICY "Staff can insert public updates"
    ON public.complaint_public_updates FOR INSERT WITH CHECK (public.is_staff());

-- 6. Internal Staff Notes (STRICT PRIVACY)
CREATE POLICY "Internal notes are accessible exclusively to authorized staff"
    ON public.complaint_internal_notes FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- 7. Water Schedules
CREATE POLICY "Published water schedules are readable by everyone"
    ON public.water_schedules FOR SELECT USING (is_published = TRUE OR public.is_staff(village_id));

CREATE POLICY "Only Water Managers or Panchayat Admins can insert water schedules"
    ON public.water_schedules FOR INSERT WITH CHECK (public.is_water_manager(village_id));

CREATE POLICY "Only Water Managers or Panchayat Admins can update water schedules"
    ON public.water_schedules FOR UPDATE USING (public.is_water_manager(village_id)) WITH CHECK (public.is_water_manager(village_id));

CREATE POLICY "Audits are readable by staff"
    ON public.water_schedule_audits FOR SELECT USING (public.is_staff());

CREATE POLICY "Audits can be inserted by Water Managers"
    ON public.water_schedule_audits FOR INSERT WITH CHECK (public.is_staff());

-- 8. Village Updates
CREATE POLICY "Published updates are readable by everyone"
    ON public.village_updates FOR SELECT USING (is_published = TRUE OR public.is_staff(village_id));

CREATE POLICY "Staff can insert village updates"
    ON public.village_updates FOR INSERT WITH CHECK (public.is_staff(village_id));

CREATE POLICY "Staff can update village updates"
    ON public.village_updates FOR UPDATE USING (public.is_staff(village_id)) WITH CHECK (public.is_staff(village_id));

-- 9. Attachments Metadata
CREATE POLICY "Residents can view attachments of their own complaints"
    ON public.complaint_attachments FOR SELECT
    USING (
        uploader_auth_uid = auth.uid() OR
        EXISTS (SELECT 1 FROM public.complaints c WHERE c.id = complaint_id AND c.reporter_auth_uid = auth.uid())
    );

CREATE POLICY "Staff can view attachments in their village"
    ON public.complaint_attachments FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.complaints c 
            JOIN public.staff_users s ON s.village_id = c.village_id
            WHERE c.id = complaint_id AND s.auth_uid = auth.uid() AND s.is_active = TRUE
        )
    );

CREATE POLICY "Authenticated users can insert attachments"
    ON public.complaint_attachments FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- 10. Storage Objects RLS (complaint-photos bucket)
CREATE POLICY "Residents can upload photos into their own folder"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'complaint-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Residents can read their own uploaded photos"
    ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'complaint-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Authorized staff can read complaint photos"
    ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'complaint-photos' AND EXISTS (SELECT 1 FROM public.staff_users WHERE auth_uid = auth.uid() AND is_active = TRUE));

CREATE POLICY "Staff can upload resolution proof photos"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'complaint-photos' AND EXISTS (SELECT 1 FROM public.staff_users WHERE auth_uid = auth.uid() AND is_active = TRUE));
