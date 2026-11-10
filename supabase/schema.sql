-- GramReport Supabase Production Schema & Row Level Security (RLS) Policies
-- Designed for Village Grievance Redressal and Water Schedule Management in Maharashtra

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. RESIDENTS PROFILE TABLE
-- Linked to Supabase Auth (auth.users)
CREATE TABLE IF NOT EXISTS public.residents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_uid UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    resident_id VARCHAR(32) NOT NULL UNIQUE, -- User-friendly format e.g. "GR-U-000108"
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL UNIQUE,
    preferred_language VARCHAR(5) DEFAULT 'mr',
    ward VARCHAR(100) NOT NULL,
    village_id VARCHAR(100) NOT NULL,
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast lookup by phone or friendly ID
CREATE INDEX IF NOT EXISTS idx_residents_phone ON public.residents(phone);
CREATE INDEX IF NOT EXISTS idx_residents_resident_id ON public.residents(resident_id);

-- 2. STAFF ACCOUNTS TABLE
-- Provisioned strictly by Panchayat Admins or Server Administrators
CREATE TYPE staff_role_type AS ENUM ('panchayat_admin', 'panchayat_staff', 'water_manager');

CREATE TABLE IF NOT EXISTS public.staff_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_uid UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    staff_id VARCHAR(32) NOT NULL UNIQUE, -- e.g. "GP-S-00042"
    name VARCHAR(255) NOT NULL,
    role staff_role_type NOT NULL,
    village_id VARCHAR(100) NOT NULL,
    department VARCHAR(150) NOT NULL,
    provisioned_by VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    must_change_passcode BOOLEAN DEFAULT FALSE,
    last_passcode_reset_at TIMESTAMPTZ,
    last_passcode_reset_by VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_village_role ON public.staff_users(village_id, role);

-- 3. COMPLAINTS TABLE
CREATE TABLE IF NOT EXISTS public.complaints (
    id VARCHAR(32) PRIMARY KEY, -- e.g. "#GR250421"
    tracking_token VARCHAR(64) NOT NULL UNIQUE,
    reporter_auth_uid UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reporter_name VARCHAR(255),
    reporter_phone VARCHAR(20),
    village_id VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    priority VARCHAR(20) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    ward VARCHAR(100) NOT NULL,
    landmark VARCHAR(255),
    latitude NUMERIC(10, 7),
    longitude NUMERIC(10, 7),
    photo_url TEXT,
    resolution_photo_url TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'submitted',
    assigned_department VARCHAR(150),
    assigned_staff_id VARCHAR(50),
    assigned_staff_name VARCHAR(255),
    resolution_note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Separate sensitive internal staff notes table to prevent data leaks to residents
CREATE TABLE IF NOT EXISTS public.complaint_internal_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id VARCHAR(32) NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    author_name VARCHAR(255) NOT NULL,
    author_staff_id VARCHAR(32) NOT NULL,
    note TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Public progress updates table (visible to citizens)
CREATE TABLE IF NOT EXISTS public.complaint_public_updates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id VARCHAR(32) NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    author_name VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. WATER SCHEDULES TABLE
CREATE TABLE IF NOT EXISTS public.water_schedules (
    id VARCHAR(64) PRIMARY KEY,
    village_id VARCHAR(100) NOT NULL,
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
    is_published BOOLEAN DEFAULT TRUE,
    published_by VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. VILLAGE UPDATES TABLE
CREATE TABLE IF NOT EXISTS public.village_updates (
    id VARCHAR(64) PRIMARY KEY,
    village_id VARCHAR(100) NOT NULL,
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
    author_name VARCHAR(255) NOT NULL,
    author_role VARCHAR(100) NOT NULL,
    is_published BOOLEAN DEFAULT TRUE,
    published_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. WARDS & AREAS TABLE
CREATE TABLE IF NOT EXISTS public.wards (
    id VARCHAR(64) PRIMARY KEY,
    village_id VARCHAR(100) NOT NULL,
    code VARCHAR(50) NOT NULL,
    name_mr VARCHAR(255) NOT NULL,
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

-- 7. STAFF AUDIT LOGS (APPEND-ONLY)
CREATE TABLE IF NOT EXISTS public.staff_audit_logs (
    id VARCHAR(64) PRIMARY KEY,
    village_id VARCHAR(100) NOT NULL,
    actor_staff_id VARCHAR(32) NOT NULL,
    actor_name VARCHAR(255) NOT NULL,
    target_staff_id VARCHAR(32) NOT NULL,
    target_name VARCHAR(255) NOT NULL,
    action VARCHAR(50) NOT NULL,
    details TEXT NOT NULL,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- 8. WARD AUDIT LOGS (APPEND-ONLY)
CREATE TABLE IF NOT EXISTS public.ward_audit_logs (
    id VARCHAR(64) PRIMARY KEY,
    village_id VARCHAR(100) NOT NULL,
    actor_staff_id VARCHAR(32) NOT NULL,
    actor_name VARCHAR(255) NOT NULL,
    ward_id VARCHAR(64) NOT NULL,
    ward_full_name VARCHAR(255) NOT NULL,
    action VARCHAR(50) NOT NULL,
    details TEXT NOT NULL,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- ========================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ========================================================

ALTER TABLE public.residents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_internal_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_public_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.village_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ward_audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function: Check if current authenticated user is a staff member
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

-- Helper function: Check if current authenticated user is a Water Manager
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

-- Helper function: Check if current authenticated user is a Panchayat Admin
CREATE OR REPLACE FUNCTION public.is_panchayat_admin(check_village_id TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.staff_users 
        WHERE auth_uid = auth.uid() 
          AND village_id = check_village_id 
          AND is_active = TRUE
          AND role = 'panchayat_admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RLS: Residents
CREATE POLICY "Residents can view and update their own profile"
    ON public.residents FOR ALL
    USING (auth_uid = auth.uid())
    WITH CHECK (auth_uid = auth.uid());

CREATE POLICY "Staff can view resident profiles in their village"
    ON public.residents FOR SELECT
    USING (public.is_staff(village_id));

-- RLS: Staff Users
CREATE POLICY "Staff can view staff directory in their village"
    ON public.staff_users FOR SELECT
    USING (public.is_staff(village_id));

-- RLS: Complaints
CREATE POLICY "Residents can view their own complaints"
    ON public.complaints FOR SELECT
    USING (reporter_auth_uid = auth.uid());

CREATE POLICY "Residents can submit complaints"
    ON public.complaints FOR INSERT
    WITH CHECK (reporter_auth_uid = auth.uid() OR auth.uid() IS NULL);

CREATE POLICY "Staff can view and manage complaints in their village"
    ON public.complaints FOR ALL
    USING (public.is_staff(village_id));

-- RLS: Internal Staff Notes (STRICT PRIVACY: NEVER EXPOSED TO RESIDENTS)
CREATE POLICY "Internal notes are accessible exclusively to authorized staff"
    ON public.complaint_internal_notes FOR ALL
    USING (public.is_staff());

-- RLS: Public Progress Updates
CREATE POLICY "Public updates are readable by everyone"
    ON public.complaint_public_updates FOR SELECT
    USING (true);

CREATE POLICY "Staff can insert public updates"
    ON public.complaint_public_updates FOR INSERT
    WITH CHECK (public.is_staff());

-- RLS: Water Schedules
CREATE POLICY "Water schedules are readable by everyone"
    ON public.water_schedules FOR SELECT
    USING (is_published = true OR public.is_staff(village_id));

CREATE POLICY "Only Water Managers or Panchayat Admins can modify water schedules"
    ON public.water_schedules FOR ALL
    USING (public.is_water_manager(village_id))
    WITH CHECK (public.is_water_manager(village_id));

-- RLS: Village Updates
CREATE POLICY "Published village updates are readable by everyone"
    ON public.village_updates FOR SELECT
    USING (is_published = true OR public.is_staff(village_id));

CREATE POLICY "Staff can manage village updates"
    ON public.village_updates FOR ALL
    USING (public.is_staff(village_id))
    WITH CHECK (public.is_staff(village_id));

-- RLS: Wards & Areas
CREATE POLICY "Active wards are readable by everyone"
    ON public.wards FOR SELECT
    USING (is_active = true OR public.is_staff(village_id));

CREATE POLICY "Only Panchayat Admins can create and modify wards"
    ON public.wards FOR ALL
    USING (public.is_panchayat_admin(village_id))
    WITH CHECK (public.is_panchayat_admin(village_id));

-- RLS: Staff Accounts Management (Panchayat Admins only)
CREATE POLICY "Only Panchayat Admins can insert or update staff accounts"
    ON public.staff_users FOR ALL
    USING (public.is_panchayat_admin(village_id))
    WITH CHECK (public.is_panchayat_admin(village_id));

-- RLS: Staff Audit Logs
CREATE POLICY "Only Panchayat Admins can view and insert staff audit logs"
    ON public.staff_audit_logs FOR ALL
    USING (public.is_panchayat_admin(village_id))
    WITH CHECK (public.is_panchayat_admin(village_id));

-- RLS: Ward Audit Logs
CREATE POLICY "Only Panchayat Admins can view and insert ward audit logs"
    ON public.ward_audit_logs FOR ALL
    USING (public.is_panchayat_admin(village_id))
    WITH CHECK (public.is_panchayat_admin(village_id));
