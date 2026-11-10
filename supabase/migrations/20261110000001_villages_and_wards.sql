-- Migration 1: Villages and Wards/Areas
-- Created at: 2026-11-10

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. VILLAGES TABLE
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
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. WARDS & AREAS TABLE
CREATE TABLE IF NOT EXISTS public.wards (
    id VARCHAR(64) PRIMARY KEY, -- e.g. "ward-shirur-01"
    village_id VARCHAR(100) NOT NULL REFERENCES public.villages(id) ON DELETE CASCADE,
    code VARCHAR(50) NOT NULL, -- e.g. "वॉर्ड १"
    name_mr VARCHAR(255) NOT NULL, -- e.g. "बाजारपेठ"
    name_hi VARCHAR(255),
    name_en VARCHAR(255),
    full_name_mr VARCHAR(255) NOT NULL, -- e.g. "वॉर्ड १: बाजारपेठ"
    full_name_hi VARCHAR(255),
    full_name_en VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_village_ward_code UNIQUE (village_id, code)
);

CREATE INDEX IF NOT EXISTS idx_wards_village_active ON public.wards(village_id, is_active);

-- SEED VILLAGES
INSERT INTO public.villages (id, name_mr, name_hi, name_en, district_mr, district_hi, district_en, pincode)
VALUES 
    ('shirur-rural', 'गावकूडी (शिरूर)', 'गावकूडी (शिरूर)', 'Gawkudi (Shirur)', 'पुणे', 'पुणे', 'Pune', '412210'),
    ('ralegan-siddhi', 'राळेगण सिद्धी', 'रालेगण सिद्धि', 'Ralegan Siddhi', 'अहमदनगर', 'अहमदनगर', 'Ahmednagar', '414302'),
    ('hiware-bazar', 'हिवरे बाजार', 'हिवरे बाजार', 'Hiware Bazar', 'अहमदनगर', 'अहमदनगर', 'Ahmednagar', '414103')
ON CONFLICT (id) DO NOTHING;

-- SEED INITIAL WARDS FOR SHIRUR-RURAL
INSERT INTO public.wards (id, village_id, code, name_mr, name_hi, name_en, full_name_mr, full_name_hi, full_name_en, is_active)
VALUES 
    ('ward-shirur-01', 'shirur-rural', 'वॉर्ड १', 'बाजारपेठ', 'बाजारपेठ', 'Market Area', 'वॉर्ड १: बाजारपेठ', 'वॉर्ड १: बाजारपेठ', 'Ward 1: Market Area', TRUE),
    ('ward-shirur-02', 'shirur-rural', 'वॉर्ड २', 'गावठाण', 'गांवठाण', 'Old Village Gaothan', 'वॉर्ड २: गावठाण', 'वॉर्ड २: गांवठाण', 'Ward 2: Gaothan', TRUE),
    ('ward-shirur-03', 'shirur-rural', 'वॉर्ड ३', 'विठ्ठलवाडी', 'विट्ठलवाड़ी', 'Vitthalwadi', 'वॉर्ड ३: विठ्ठलवाडी', 'वॉर्ड ३: विट्ठलवाड़ी', 'Ward 3: Vitthalwadi', TRUE),
    ('ward-shirur-04', 'shirur-rural', 'वॉर्ड ४', 'स्टेशन रोड', 'स्टेशन रोड', 'Station Road', 'वॉर्ड ४: स्टेशन रोड', 'वॉर्ड ४: स्टेशन रोड', 'Ward 4: Station Road', TRUE)
ON CONFLICT (id) DO NOTHING;

-- ROW LEVEL SECURITY (RLS)
ALTER TABLE public.villages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wards ENABLE ROW LEVEL SECURITY;

-- Read policies: Villages and active wards are publicly readable
CREATE POLICY "Villages are readable by everyone"
    ON public.villages FOR SELECT
    USING (true);

CREATE POLICY "Active wards are readable by everyone"
    ON public.wards FOR SELECT
    USING (is_active = TRUE OR auth.role() = 'authenticated');
