-- ============================================================================
-- EPS Sri Lanka — Secure Server Gateway, Strict Student Activation & Lecturer Onboarding SQL Migration
-- Run this idempotently in the Supabase SQL Editor.
-- ============================================================================

-- 1. Students table: explicit admin activation gate + status tracking
ALTER TABLE IF EXISTS public.students
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS approval_status TEXT DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS video_package_active BOOLEAN DEFAULT false;

-- Backfill existing approved accounts so previously active students are preserved safely,
-- while any account still marked 'pending' stays inactive until Admin approves.
UPDATE public.students
SET
  is_active = CASE
    WHEN COALESCE(package_valid_until, '') = 'pending' OR COALESCE(approval_status, '') = 'pending' THEN false
    ELSE true
  END,
  approval_status = CASE
    WHEN COALESCE(package_valid_until, '') = 'pending' THEN 'pending'
    ELSE COALESCE(NULLIF(approval_status, ''), 'approved')
  END,
  activated_at = CASE
    WHEN COALESCE(package_valid_until, '') <> 'pending' AND activated_at IS NULL THEN NOW()
    ELSE activated_at
  END
WHERE is_active IS NULL OR approval_status IS NULL;

-- 2. Payment Orders table: strict owner foreign key (student_id) + PayHere/promo metadata
ALTER TABLE IF EXISTS public.payment_orders
  ADD COLUMN IF NOT EXISTS student_id TEXT,
  ADD COLUMN IF NOT EXISTS promo_code TEXT,
  ADD COLUMN IF NOT EXISTS publisher_id TEXT,
  ADD COLUMN IF NOT EXISTS original_amount NUMERIC,
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC;

-- Backfill student_id ONLY where BOTH assigned_username AND normalized whatsapp uniquely match
UPDATE public.payment_orders o
SET student_id = s.id
FROM public.students s
WHERE o.student_id IS NULL
  AND o.assigned_username IS NOT NULL
  AND LOWER(TRIM(o.assigned_username)) = LOWER(TRIM(s.username))
  AND RIGHT(REGEXP_REPLACE(COALESCE(o.whatsapp, ''), '\D', '', 'g'), 9)
    = RIGHT(REGEXP_REPLACE(COALESCE(s.whatsapp, ''), '\D', '', 'g'), 9)
  AND LENGTH(REGEXP_REPLACE(COALESCE(o.whatsapp, ''), '\D', '', 'g')) >= 9;

CREATE INDEX IF NOT EXISTS idx_payment_orders_student_id ON public.payment_orders (student_id);

-- 3. Lecturers table: onboarding legal consent flags & admin approval audit fields
ALTER TABLE IF EXISTS public.lecturers
  ADD COLUMN IF NOT EXISTS terms_accepted BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS privacy_accepted BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approval_note TEXT;

-- Ensure newly created students via RPC default to pending / inactive until admin activation
-- Note: Direct client table access should remain restricted; use /api/gateway with SUPABASE_SERVICE_ROLE_KEY.
