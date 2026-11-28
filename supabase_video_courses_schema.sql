-- ============================================================================
-- EPS Sri Lanka - Video Courses & Study Resources Dedicated Tables Migration
-- Run this SQL in Supabase SQL Editor if you want dedicated normalized tables
-- (Note: The app also supports automatic fallback via notification_ads until run)
-- ============================================================================

-- 1. Dedicated 60-Lesson Video Packages Table
CREATE TABLE IF NOT EXISTS public.video_packages (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  korean_title TEXT,
  description_sinhala TEXT,
  video_source_url TEXT NOT NULL,
  total_lessons INTEGER NOT NULL DEFAULT 60,
  allowed_tiers TEXT[] NOT NULL DEFAULT ARRAY['silver', 'gold', 'premium']::TEXT[],
  is_active BOOLEAN NOT NULL DEFAULT true,
  date_added DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Dedicated Study Resources Table (EPS Books PDF + Listening ZIP/Audio)
CREATE TABLE IF NOT EXISTS public.study_resources (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  korean_title TEXT,
  description_sinhala TEXT,
  category TEXT,
  pdf_url TEXT NOT NULL,
  file_size TEXT,
  audio_title TEXT,
  audio_url TEXT,
  audio_duration TEXT,
  show_on_homepage BOOLEAN NOT NULL DEFAULT false,
  allowed_tiers TEXT[] NOT NULL DEFAULT ARRAY['free', 'silver', 'gold', 'premium']::TEXT[],
  chapters JSONB,
  is_active BOOLEAN NOT NULL DEFAULT true,
  date_added DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.study_resources
  ADD COLUMN IF NOT EXISTS category TEXT;

-- 3. Optional extra columns on existing tables (if any older schema was created earlier)
ALTER TABLE public.payment_orders
  ADD COLUMN IF NOT EXISTS slip_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS slip_delete_at TIMESTAMPTZ;

-- Allow 'video_course' in payment_orders.package_tier (safely drops old check constraint if present)
DO $$
DECLARE
  con_name TEXT;
BEGIN
  FOR con_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.payment_orders'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%package_tier%'
  LOOP
    EXECUTE format('ALTER TABLE public.payment_orders DROP CONSTRAINT IF EXISTS %I', con_name);
  END LOOP;
END $$;

ALTER TABLE public.payment_orders
  ADD CONSTRAINT payment_orders_package_tier_check
  CHECK (package_tier IN ('silver', 'gold', 'premium', 'video_course'));

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS package_valid_until TEXT DEFAULT 'unlimited',
  ADD COLUMN IF NOT EXISTS video_package_active BOOLEAN NOT NULL DEFAULT false;

-- Optional normalized metadata columns for OMR PDF Exams on public.ubt_exams
ALTER TABLE public.ubt_exams
  ADD COLUMN IF NOT EXISTS exam_mode TEXT DEFAULT 'ubt',
  ADD COLUMN IF NOT EXISTS omr_pdf_url TEXT,
  ADD COLUMN IF NOT EXISTS omr_total_questions INTEGER DEFAULT 40;

-- 4. Enable Row Level Security & Public Policies (matching existing tables)
ALTER TABLE public.video_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_resources ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all on video_packages" ON public.video_packages;
CREATE POLICY "Allow all on video_packages"
  ON public.video_packages
  FOR ALL
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all on study_resources" ON public.study_resources;
CREATE POLICY "Allow all on study_resources"
  ON public.study_resources
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- 5. Copy any existing Video Courses & Study Resources already saved in notification_ads
INSERT INTO public.video_packages (
  id, title, korean_title, description_sinhala, video_source_url, total_lessons, allowed_tiers, is_active, date_added
)
SELECT
  id,
  title,
  NULLIF((message::jsonb ->> 'koreanTitle'), ''),
  NULLIF((message::jsonb ->> 'descriptionSinhala'), ''),
  COALESCE(action_url, message::jsonb ->> 'videoSourceUrl', ''),
  COALESCE((message::jsonb ->> 'totalLessons')::INTEGER, 60),
  COALESCE(
    ARRAY(SELECT jsonb_array_elements_text(message::jsonb -> 'allowedTiers')),
    ARRAY['silver', 'gold', 'premium']::TEXT[]
  ),
  COALESCE(is_active, true),
  COALESCE(NULLIF(message::jsonb ->> 'dateAdded', '')::DATE, CURRENT_DATE)
FROM public.notification_ads
WHERE id LIKE 'vid_%'
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.study_resources (
  id, title, korean_title, description_sinhala, pdf_url, file_size, audio_title, audio_url, audio_duration, show_on_homepage, allowed_tiers, chapters, is_active, date_added
)
SELECT
  id,
  title,
  NULLIF((message::jsonb ->> 'koreanTitle'), ''),
  NULLIF((message::jsonb ->> 'descriptionSinhala'), ''),
  COALESCE(action_url, message::jsonb ->> 'pdfUrl', ''),
  COALESCE(action_text, message::jsonb ->> 'fileSize'),
  NULLIF((message::jsonb ->> 'audioTitle'), ''),
  COALESCE(image_url, message::jsonb ->> 'audioUrl'),
  NULLIF((message::jsonb ->> 'audioDuration'), ''),
  COALESCE((message::jsonb ->> 'showOnHomepage')::BOOLEAN, false),
  COALESCE(
    ARRAY(SELECT jsonb_array_elements_text(message::jsonb -> 'allowedTiers')),
    ARRAY['free', 'silver', 'gold', 'premium']::TEXT[]
  ),
  message::jsonb -> 'chapters',
  COALESCE(is_active, true),
  COALESCE(NULLIF(message::jsonb ->> 'dateAdded', '')::DATE, CURRENT_DATE)
FROM public.notification_ads
WHERE id LIKE 'res_%'
ON CONFLICT (id) DO NOTHING;
