-- ==============================================================================
-- EPS Sri Lanka - Student Multi-Section Activity Analytics & Accurate Usage SQL
-- Run safely in Supabase SQL Editor. Idempotent & safe for existing databases.
-- ==============================================================================

-- 1. Add accurate daily cycle & multi-section analytics columns to public.students
ALTER TABLE IF EXISTS public.students
  ADD COLUMN IF NOT EXISTS daily_activity_log JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS daily_usage_cycle TEXT,
  ADD COLUMN IF NOT EXISTS daily_ubt_exams_today INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS daily_dictionary_searches_today INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS daily_audio_searches_today INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS study_streak_days INTEGER NOT NULL DEFAULT 0;

-- 2. Add explicit audio search limit column to package_configs & normalize tier quotas
ALTER TABLE IF EXISTS public.package_configs
  ADD COLUMN IF NOT EXISTS daily_audio_searches_limit INTEGER NOT NULL DEFAULT 10;

UPDATE public.package_configs
SET
  daily_questions_limit = 5,
  daily_ubt_exams_limit = 1,
  daily_dictionary_searches_limit = 50,
  daily_audio_searches_limit = 10,
  duration_days = 0
WHERE tier = 'free';

UPDATE public.package_configs
SET
  daily_questions_limit = 20,
  daily_ubt_exams_limit = 2,
  daily_dictionary_searches_limit = 100,
  daily_audio_searches_limit = 30,
  duration_days = 30
WHERE tier = 'silver';

UPDATE public.package_configs
SET
  daily_questions_limit = 50,
  daily_ubt_exams_limit = 3,
  daily_dictionary_searches_limit = 9999,
  daily_audio_searches_limit = 9999,
  duration_days = 180
WHERE tier = 'gold';

UPDATE public.package_configs
SET
  daily_questions_limit = 9999,
  daily_ubt_exams_limit = 9999,
  daily_dictionary_searches_limit = 9999,
  daily_audio_searches_limit = 9999,
  duration_days = -1
WHERE tier = 'premium';

-- 3. Dedicated daily time-series analytics table for multi-section student study graphs
CREATE TABLE IF NOT EXISTS public.student_daily_activity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id TEXT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  activity_date DATE NOT NULL,
  cycle_key TEXT NOT NULL,
  beginner_actions INTEGER NOT NULL DEFAULT 0,
  ubt_exams_count INTEGER NOT NULL DEFAULT 0,
  ubt_questions_count INTEGER NOT NULL DEFAULT 0,
  questions_solved_count INTEGER NOT NULL DEFAULT 0,
  dictionary_searches_count INTEGER NOT NULL DEFAULT 0,
  books_audio_video_count INTEGER NOT NULL DEFAULT 0,
  total_actions INTEGER GENERATED ALWAYS AS (
    beginner_actions + ubt_exams_count + questions_solved_count + dictionary_searches_count + books_audio_video_count
  ) STORED,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_student_daily_activity_date UNIQUE (student_id, activity_date)
);

CREATE INDEX IF NOT EXISTS idx_student_daily_activity_lookup
  ON public.student_daily_activity (student_id, activity_date DESC);

-- Enable Row Level Security cleanly (Gateway uses service_role key; policies protect direct anon access)
ALTER TABLE public.student_daily_activity ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_daily_activity_service_all" ON public.student_daily_activity;
CREATE POLICY "student_daily_activity_service_all"
  ON public.student_daily_activity
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- 4. Atomic upsert RPC for recording section engagement counts safely per Colombo date
CREATE OR REPLACE FUNCTION public.record_student_section_activity(
  p_student_id TEXT,
  p_activity_date DATE,
  p_cycle_key TEXT,
  p_section TEXT,
  p_amount INTEGER DEFAULT 1,
  p_ubt_questions INTEGER DEFAULT 0
)
RETURNS public.student_daily_activity
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_row public.student_daily_activity;
  v_amt INTEGER := GREATEST(1, COALESCE(p_amount, 1));
  v_ubt_q INTEGER := GREATEST(0, COALESCE(p_ubt_questions, 0));
BEGIN
  INSERT INTO public.student_daily_activity (
    student_id,
    activity_date,
    cycle_key,
    beginner_actions,
    ubt_exams_count,
    ubt_questions_count,
    questions_solved_count,
    dictionary_searches_count,
    books_audio_video_count,
    updated_at
  )
  VALUES (
    p_student_id,
    p_activity_date,
    p_cycle_key,
    CASE WHEN p_section = 'beginner' THEN v_amt ELSE 0 END,
    CASE WHEN p_section = 'ubt_exam' THEN v_amt ELSE 0 END,
    CASE WHEN p_section = 'ubt_exam' THEN v_ubt_q ELSE 0 END,
    CASE WHEN p_section = 'questions' THEN v_amt ELSE 0 END,
    CASE WHEN p_section = 'dictionary' THEN v_amt ELSE 0 END,
    CASE WHEN p_section = 'books_audio_video' THEN v_amt ELSE 0 END,
    NOW()
  )
  ON CONFLICT (student_id, activity_date)
  DO UPDATE SET
    cycle_key = EXCLUDED.cycle_key,
    beginner_actions = public.student_daily_activity.beginner_actions + CASE WHEN p_section = 'beginner' THEN v_amt ELSE 0 END,
    ubt_exams_count = public.student_daily_activity.ubt_exams_count + CASE WHEN p_section = 'ubt_exam' THEN v_amt ELSE 0 END,
    ubt_questions_count = public.student_daily_activity.ubt_questions_count + CASE WHEN p_section = 'ubt_exam' THEN v_ubt_q ELSE 0 END,
    questions_solved_count = public.student_daily_activity.questions_solved_count + CASE WHEN p_section = 'questions' THEN v_amt ELSE 0 END,
    dictionary_searches_count = public.student_daily_activity.dictionary_searches_count + CASE WHEN p_section = 'dictionary' THEN v_amt ELSE 0 END,
    books_audio_video_count = public.student_daily_activity.books_audio_video_count + CASE WHEN p_section = 'books_audio_video' THEN v_amt ELSE 0 END,
    updated_at = NOW()
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;
