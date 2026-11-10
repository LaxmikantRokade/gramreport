-- Migration 4: Water Schedules, Change Audits & Village Updates
-- Created at: 2026-11-10

-- 1. WATER SCHEDULES TABLE
CREATE TABLE IF NOT EXISTS public.water_schedules (
    id VARCHAR(64) PRIMARY KEY,
    village_id VARCHAR(100) NOT NULL REFERENCES public.villages(id),
    title VARCHAR(255) NOT NULL,
    ward VARCHAR(100) NOT NULL,
    date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'scheduled', -- 'scheduled', 'live', 'delayed', 'cancelled', 'completed'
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

CREATE INDEX IF NOT EXISTS idx_water_schedules_village_date ON public.water_schedules(village_id, date);

-- 2. WATER SCHEDULE AUDIT HISTORY
CREATE TABLE IF NOT EXISTS public.water_schedule_audits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    schedule_id VARCHAR(64) NOT NULL REFERENCES public.water_schedules(id) ON DELETE CASCADE,
    changed_by VARCHAR(255) NOT NULL,
    action VARCHAR(50) NOT NULL, -- 'created', 'rescheduled', 'delayed', 'cancelled', 'status_update', 'edited'
    summary TEXT NOT NULL,
    previous_status VARCHAR(30),
    new_status VARCHAR(30),
    reason TEXT,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- 3. VILLAGE UPDATES TABLE
CREATE TABLE IF NOT EXISTS public.village_updates (
    id VARCHAR(64) PRIMARY KEY,
    village_id VARCHAR(100) NOT NULL REFERENCES public.villages(id),
    type VARCHAR(50) NOT NULL, -- 'water_supply', 'water_delayed', 'water_cancelled', 'maintenance', 'general'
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

CREATE INDEX IF NOT EXISTS idx_village_updates_village_date ON public.village_updates(village_id, published_at);

-- ========================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ========================================================

ALTER TABLE public.water_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_schedule_audits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.village_updates ENABLE ROW LEVEL SECURITY;

-- Water Schedules:
-- Published schedules are readable by everyone
CREATE POLICY "Published water schedules are readable by everyone"
    ON public.water_schedules FOR SELECT
    USING (is_published = TRUE OR public.is_staff(village_id));

CREATE POLICY "Only Water Managers or Panchayat Admins can insert water schedules"
    ON public.water_schedules FOR INSERT
    WITH CHECK (public.is_water_manager(village_id));

CREATE POLICY "Only Water Managers or Panchayat Admins can update water schedules"
    ON public.water_schedules FOR UPDATE
    USING (public.is_water_manager(village_id))
    WITH CHECK (public.is_water_manager(village_id));

-- Water Schedule Audits:
CREATE POLICY "Audits are readable by staff"
    ON public.water_schedule_audits FOR SELECT
    USING (public.is_staff());

CREATE POLICY "Audits can be inserted by Water Managers"
    ON public.water_schedule_audits FOR INSERT
    WITH CHECK (public.is_staff());

-- Village Updates:
CREATE POLICY "Published updates are readable by everyone"
    ON public.village_updates FOR SELECT
    USING (is_published = TRUE OR public.is_staff(village_id));

CREATE POLICY "Staff can insert village updates"
    ON public.village_updates FOR INSERT
    WITH CHECK (public.is_staff(village_id));

CREATE POLICY "Staff can update village updates"
    ON public.village_updates FOR UPDATE
    USING (public.is_staff(village_id))
    WITH CHECK (public.is_staff(village_id));
