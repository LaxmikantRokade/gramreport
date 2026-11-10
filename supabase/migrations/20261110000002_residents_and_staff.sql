-- Migration 2: Resident Profiles, Staff Memberships, Roles & Audit Logs
-- Created at: 2026-11-10

-- 1. STAFF ROLES ENUM
DO $$ BEGIN
    CREATE TYPE staff_role_type AS ENUM ('panchayat_admin', 'panchayat_staff', 'water_manager');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. RESIDENTS PROFILE TABLE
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

-- 3. STAFF ACCOUNTS TABLE (PROVISIONED BY ADMINS ONLY)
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

-- 4. STAFF AUDIT LOGS (APPEND-ONLY)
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

-- 5. WARD AUDIT LOGS (APPEND-ONLY)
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

-- ========================================================
-- HELPER FUNCTIONS FOR ROLE-BASED ACCESS
-- ========================================================

-- Check if authenticated user is active staff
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

-- Check if authenticated user is Panchayat Admin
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

-- Check if authenticated user is Water Manager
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

-- ========================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ========================================================

ALTER TABLE public.residents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ward_audit_logs ENABLE ROW LEVEL SECURITY;

-- Residents RLS: Own profile only
CREATE POLICY "Residents can view their own profile"
    ON public.residents FOR SELECT
    USING (auth_uid = auth.uid());

CREATE POLICY "Residents can insert their own profile"
    ON public.residents FOR INSERT
    WITH CHECK (auth_uid = auth.uid());

CREATE POLICY "Residents can update their own profile"
    ON public.residents FOR UPDATE
    USING (auth_uid = auth.uid())
    WITH CHECK (auth_uid = auth.uid());

CREATE POLICY "Staff can view resident directory in their village"
    ON public.residents FOR SELECT
    USING (public.is_staff(village_id));

-- Staff Users RLS: Viewable by staff; modifiable ONLY by Panchayat Admins
CREATE POLICY "Staff can view staff directory in their village"
    ON public.staff_users FOR SELECT
    USING (public.is_staff(village_id));

CREATE POLICY "Only Panchayat Admins can insert staff members"
    ON public.staff_users FOR INSERT
    WITH CHECK (public.is_panchayat_admin(village_id));

CREATE POLICY "Only Panchayat Admins can update staff members"
    ON public.staff_users FOR UPDATE
    USING (public.is_panchayat_admin(village_id))
    WITH CHECK (public.is_panchayat_admin(village_id));

-- Wards RLS: Only Panchayat Admins can modify wards
CREATE POLICY "Only Panchayat Admins can insert wards"
    ON public.wards FOR INSERT
    WITH CHECK (public.is_panchayat_admin(village_id));

CREATE POLICY "Only Panchayat Admins can update wards"
    ON public.wards FOR UPDATE
    USING (public.is_panchayat_admin(village_id))
    WITH CHECK (public.is_panchayat_admin(village_id));

-- Audit Logs RLS: Only Panchayat Admins can view and insert audit logs
CREATE POLICY "Only Panchayat Admins can view staff audit logs"
    ON public.staff_audit_logs FOR SELECT
    USING (public.is_panchayat_admin(village_id));

CREATE POLICY "Only Panchayat Admins can insert staff audit logs"
    ON public.staff_audit_logs FOR INSERT
    WITH CHECK (public.is_panchayat_admin(village_id));

CREATE POLICY "Only Panchayat Admins can view ward audit logs"
    ON public.ward_audit_logs FOR SELECT
    USING (public.is_panchayat_admin(village_id));

CREATE POLICY "Only Panchayat Admins can insert ward audit logs"
    ON public.ward_audit_logs FOR INSERT
    WITH CHECK (public.is_panchayat_admin(village_id));
