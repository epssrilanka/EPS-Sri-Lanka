-- ============================================================================
-- EPS Sri Lanka - Teachers & Video Courses Marketplace Schema Upgrade
-- Supports:
--   1) Teacher Profile showcase metadata (Qualification, Subject, Batch Year, Cover Banner)
--   2) Teacher Complete Year / Master Package (Price, PayHere Link/Code, Validity Days)
--   3) Course/Study Pack Type ('class' | 'study_pack'), Batch Year, Subject & Validity Days
--   4) Individual Lesson Type, Price, PayHere Link/Code & Validity Days
--   5) Student Purchase Validity Tracking (14/30/60/90/Custom/Unlimited days from approval)
-- Idempotent & safe to run repeatedly on PostgreSQL / Supabase.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. LECTURERS TABLE UPGRADE
ALTER TABLE public.lecturers
  ADD COLUMN IF NOT EXISTS qualification TEXT,
  ADD COLUMN IF NOT EXISTS subject TEXT,
  ADD COLUMN IF NOT EXISTS batch_year TEXT,
  ADD COLUMN IF NOT EXISTS cover_banner_url TEXT,
  ADD COLUMN IF NOT EXISTS full_year_package_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS full_year_package_title TEXT,
  ADD COLUMN IF NOT EXISTS full_year_package_price NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS full_year_package_validity_days INTEGER NOT NULL DEFAULT -1,
  ADD COLUMN IF NOT EXISTS full_year_package_payhere_url TEXT,
  ADD COLUMN IF NOT EXISTS full_year_package_payhere_code TEXT,
  ADD COLUMN IF NOT EXISTS terms_accepted BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS privacy_accepted BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approval_note TEXT;

-- 2. LECTURER COURSES (CLASSES & STUDY PACKS) UPGRADE
ALTER TABLE public.lecturer_courses
  ADD COLUMN IF NOT EXISTS course_type TEXT NOT NULL DEFAULT 'study_pack',
  ADD COLUMN IF NOT EXISTS batch_year TEXT,
  ADD COLUMN IF NOT EXISTS subject TEXT,
  ADD COLUMN IF NOT EXISTS validity_days INTEGER NOT NULL DEFAULT -1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'lecturer_courses_course_type_check'
      AND conrelid = 'public.lecturer_courses'::regclass
  ) THEN
    ALTER TABLE public.lecturer_courses
      ADD CONSTRAINT lecturer_courses_course_type_check
      CHECK (course_type IN ('class', 'study_pack'));
  END IF;
END $$;

-- 3. LECTURER COURSE LESSONS UPGRADE
ALTER TABLE public.lecturer_course_lessons
  ADD COLUMN IF NOT EXISTS lesson_type TEXT NOT NULL DEFAULT 'video',
  ADD COLUMN IF NOT EXISTS validity_days INTEGER NOT NULL DEFAULT -1;

-- 4. LECTURER SALES UPGRADE (Supports Year Package, Full Course Pack, Single Lesson & Expiry)
ALTER TABLE public.lecturer_sales
  ALTER COLUMN course_id DROP NOT NULL;

ALTER TABLE public.lecturer_sales
  ADD COLUMN IF NOT EXISTS batch_year TEXT,
  ADD COLUMN IF NOT EXISTS validity_days INTEGER NOT NULL DEFAULT -1,
  ADD COLUMN IF NOT EXISTS access_expires_at TIMESTAMPTZ;

DO $$
DECLARE
  v_con RECORD;
BEGIN
  FOR v_con IN
    SELECT c.conname
    FROM pg_constraint c
    WHERE c.conrelid = 'public.lecturer_sales'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%purchase_scope%'
  LOOP
    EXECUTE format('ALTER TABLE public.lecturer_sales DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.lecturer_sales
    ADD CONSTRAINT lecturer_sales_purchase_scope_check
    CHECK (purchase_scope IN ('year_package', 'full_package', 'single_lesson'));
END $$;

-- 5. INDEXES FOR EXPIRY & STUDENT ACCESS LOOKUPS
CREATE INDEX IF NOT EXISTS idx_lecturer_sales_student_status
  ON public.lecturer_sales(student_user_id, status, access_expires_at);
CREATE INDEX IF NOT EXISTS idx_lecturer_courses_batch_type
  ON public.lecturer_courses(lecturer_id, course_type, batch_year);

-- 6. AUTOMATIC ACCESS EXPIRATION TIMESTAMP TRIGGER ON APPROVAL
DROP FUNCTION IF EXISTS public.set_lecturer_sale_expiry() CASCADE;
CREATE OR REPLACE FUNCTION public.set_lecturer_sale_expiry()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = 'approved' THEN
    IF NEW.approved_at IS NULL THEN
      NEW.approved_at = NOW();
    END IF;
    IF NEW.validity_days IS NOT NULL AND NEW.validity_days > 0 THEN
      IF NEW.access_expires_at IS NULL OR (TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM 'approved') THEN
        NEW.access_expires_at = COALESCE(NEW.approved_at, NEW.purchased_at, NOW()) + make_interval(days => NEW.validity_days);
      END IF;
    ELSE
      NEW.access_expires_at = NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lecturer_sales_expiry ON public.lecturer_sales;
CREATE TRIGGER trg_lecturer_sales_expiry
  BEFORE INSERT OR UPDATE ON public.lecturer_sales
  FOR EACH ROW
  EXECUTE FUNCTION public.set_lecturer_sale_expiry();
