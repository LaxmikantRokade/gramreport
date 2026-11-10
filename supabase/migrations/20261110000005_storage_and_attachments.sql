-- Migration 5: Private Photo Storage Bucket, Attachment Metadata & Storage RLS
-- Created at: 2026-11-10

-- 1. ATTACHMENT METADATA TABLE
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
    CONSTRAINT valid_image_size CHECK (file_size_bytes <= 5242880) -- Max 5MB
);

CREATE INDEX IF NOT EXISTS idx_attachments_complaint ON public.complaint_attachments(complaint_id);
CREATE INDEX IF NOT EXISTS idx_attachments_uploader ON public.complaint_attachments(uploader_auth_uid);

-- 2. CREATE PRIVATE STORAGE BUCKET (public = false)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'complaint-photos', 
    'complaint-photos', 
    FALSE, -- STRICT PRIVACY: Private bucket, signed URLs required
    5242880, -- 5 MB limit
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
ON CONFLICT (id) DO UPDATE SET 
    public = FALSE,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

-- 3. RLS ON COMPLAINT ATTACHMENTS METADATA
ALTER TABLE public.complaint_attachments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Residents can view attachments of their own complaints"
    ON public.complaint_attachments FOR SELECT
    USING (
        uploader_auth_uid = auth.uid() OR
        EXISTS (
            SELECT 1 FROM public.complaints c 
            WHERE c.id = complaint_id AND c.reporter_auth_uid = auth.uid()
        )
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
    ON public.complaint_attachments FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

-- 4. STORAGE RLS ON storage.objects
-- Only authenticated users can upload into folder path: {auth.uid()}/...
CREATE POLICY "Residents can upload photos into their own folder"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'complaint-photos' AND
        (storage.foldername(name))[1] = auth.uid()::text
    );

-- Owners can read/create signed URLs for their uploaded files
CREATE POLICY "Residents can read their own uploaded photos"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'complaint-photos' AND
        (storage.foldername(name))[1] = auth.uid()::text
    );

-- Authorized village staff can read/generate signed URLs for village complaints
CREATE POLICY "Authorized staff can read complaint photos"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'complaint-photos' AND
        EXISTS (
            SELECT 1 FROM public.staff_users 
            WHERE auth_uid = auth.uid() AND is_active = TRUE
        )
    );

-- Staff can upload resolution proof photos
CREATE POLICY "Staff can upload resolution proof photos"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'complaint-photos' AND
        EXISTS (
            SELECT 1 FROM public.staff_users 
            WHERE auth_uid = auth.uid() AND is_active = TRUE
        )
    );
