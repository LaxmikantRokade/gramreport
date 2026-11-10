-- Migration 6: Village Management & Audit Logging
-- Created at: 2026-11-10
-- Supports authorized admin creation, updates, and status toggles for Gram Panchayats

-- 1. Ensure is_active flag exists on villages
ALTER TABLE public.villages 
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_villages_active ON public.villages(is_active);

-- 2. VILLAGE AUDIT LOGS TABLE
-- Tracks every administrative action on villages (create, update, activate, deactivate)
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

-- 3. ENABLE RLS
ALTER TABLE public.village_audit_logs ENABLE ROW LEVEL SECURITY;

-- 4. RLS POLICIES FOR VILLAGES MODIFICATION
-- Panchayat Admins can insert or update village records
CREATE POLICY "Panchayat Admins can insert villages"
    ON public.villages FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.staff_memberships sm
            WHERE sm.auth_user_id = auth.uid()
            AND sm.role = 'panchayat_admin'
            AND sm.is_active = TRUE
        )
    );

CREATE POLICY "Panchayat Admins can update villages"
    ON public.villages FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.staff_memberships sm
            WHERE sm.auth_user_id = auth.uid()
            AND sm.role = 'panchayat_admin'
            AND sm.is_active = TRUE
            AND (sm.village_id = villages.id OR sm.village_id = 'shirur-rural')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.staff_memberships sm
            WHERE sm.auth_user_id = auth.uid()
            AND sm.role = 'panchayat_admin'
            AND sm.is_active = TRUE
            AND (sm.village_id = villages.id OR sm.village_id = 'shirur-rural')
        )
    );

-- 5. RLS POLICIES FOR VILLAGE AUDIT LOGS
CREATE POLICY "Panchayat Admins can read village audit logs"
    ON public.village_audit_logs FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.staff_memberships sm
            WHERE sm.auth_user_id = auth.uid()
            AND sm.role = 'panchayat_admin'
            AND sm.is_active = TRUE
            AND (sm.village_id = village_audit_logs.village_id OR sm.village_id = 'shirur-rural')
        )
    );

CREATE POLICY "Panchayat Admins can write village audit logs"
    ON public.village_audit_logs FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.staff_memberships sm
            WHERE sm.auth_user_id = auth.uid()
            AND sm.role = 'panchayat_admin'
            AND sm.is_active = TRUE
        )
    );
