-- ==============================================================================
-- EPS Sri Lanka - Package Entitlements, 8 AM Unlock Progress & Admin WhatsApp Dispatch
-- Run safely in Supabase SQL Editor. Idempotent & safe for existing data.
-- ==============================================================================

ALTER TABLE IF EXISTS public.students
  ADD COLUMN IF NOT EXISTS registered_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS whatsapp_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS whatsapp_sent_by TEXT,
  ADD COLUMN IF NOT EXISTS study_progress JSONB;

-- Backfill registered_at for existing students where null
UPDATE public.students
SET registered_at = COALESCE(registered_at, created_at, activated_at, NOW())
WHERE registered_at IS NULL;

-- Ensure Gold daily_ubt_exams_limit matches 3/day and Free/Silver/Gold/Premium limits match rules
UPDATE public.package_configs
SET
  daily_questions_limit = 5,
  daily_ubt_exams_limit = 1,
  daily_dictionary_searches_limit = 50,
  duration_days = 0
WHERE tier = 'free';

UPDATE public.package_configs
SET
  daily_questions_limit = 20,
  daily_ubt_exams_limit = 2,
  daily_dictionary_searches_limit = 100,
  duration_days = 30
WHERE tier = 'silver';

UPDATE public.package_configs
SET
  daily_questions_limit = 50,
  daily_ubt_exams_limit = 3,
  daily_dictionary_searches_limit = 9999,
  duration_days = 180
WHERE tier = 'gold';

UPDATE public.package_configs
SET
  daily_questions_limit = 9999,
  daily_ubt_exams_limit = 9999,
  daily_dictionary_searches_limit = 9999,
  duration_days = -1
WHERE tier = 'premium';

-- Optional helpful index for admin filtering inactive / pending WhatsApp accounts
CREATE INDEX IF NOT EXISTS idx_students_activation_status
  ON public.students (is_active, approval_status, package_tier);
