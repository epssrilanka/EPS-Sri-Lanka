-- ============================================================================
-- EPS Sri Lanka - Lecturer Portal & Video Courses Schema (PostgreSQL / Supabase)
-- Idempotent & 42P13-Safe Migration Script
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. LECTURERS TABLE
CREATE TABLE IF NOT EXISTS public.lecturers (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  photo_url TEXT,
  nic_number TEXT NOT NULL DEFAULT '',
  whatsapp TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  bio TEXT,
  bank_name TEXT NOT NULL DEFAULT '',
  bank_branch TEXT NOT NULL DEFAULT '',
  bank_account_holder TEXT NOT NULL DEFAULT '',
  bank_account_number TEXT NOT NULL DEFAULT '',
  commission_percent NUMERIC(5,2) NOT NULL DEFAULT 70.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  approval_status TEXT NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. LECTURER COURSES TABLE
CREATE TABLE IF NOT EXISTS public.lecturer_courses (
  id TEXT PRIMARY KEY,
  lecturer_id TEXT NOT NULL REFERENCES public.lecturers(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  korean_title TEXT,
  description_sinhala TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT,
  package_price NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  youtube_playlist_url TEXT,
  payhere_url TEXT,
  payhere_code TEXT,
  allow_single_lesson_purchase BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. LECTURER COURSE LESSONS TABLE (INDIVIDUAL LESSONS)
CREATE TABLE IF NOT EXISTS public.lecturer_course_lessons (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES public.lecturer_courses(id) ON DELETE CASCADE,
  lesson_number INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  description TEXT,
  youtube_url TEXT NOT NULL,
  price NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  duration_text TEXT,
  payhere_url TEXT,
  payhere_code TEXT,
  is_free_preview BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. GLOBAL PAYOUT FEE & TAX SETTINGS TABLE
CREATE TABLE IF NOT EXISTS public.lecturer_payout_settings (
  id TEXT PRIMARY KEY,
  payhere_fee_percent NUMERIC(5,2) NOT NULL DEFAULT 4.00,
  service_fee_type TEXT NOT NULL DEFAULT 'fixed' CHECK (service_fee_type IN ('fixed', 'percentage')),
  service_fee_value NUMERIC(12,2) NOT NULL DEFAULT 70.00,
  tax_type TEXT NOT NULL DEFAULT 'fixed' CHECK (tax_type IN ('fixed', 'percentage')),
  tax_value NUMERIC(12,2) NOT NULL DEFAULT 35.00,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.lecturer_payout_settings (
  id, payhere_fee_percent, service_fee_type, service_fee_value, tax_type, tax_value
)
VALUES ('default', 4.00, 'fixed', 70.00, 'fixed', 35.00)
ON CONFLICT (id) DO NOTHING;

-- 5. LECTURER WITHDRAWALS TABLE
CREATE TABLE IF NOT EXISTS public.lecturer_withdrawals (
  id TEXT PRIMARY KEY,
  lecturer_id TEXT NOT NULL REFERENCES public.lecturers(id) ON DELETE CASCADE,
  lecturer_name TEXT,
  lecturer_email TEXT,
  lecturer_whatsapp TEXT,
  gross_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  service_fee_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  net_payout_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  sales_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'accepted', 'checking', 'pending_bank', 'completed')),
  bank_name TEXT NOT NULL DEFAULT '',
  bank_branch TEXT NOT NULL DEFAULT '',
  bank_account_holder TEXT NOT NULL DEFAULT '',
  bank_account_number TEXT NOT NULL DEFAULT '',
  bank_reference TEXT,
  admin_note TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  checking_at TIMESTAMPTZ,
  pending_bank_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);

-- 6. LECTURER SALES LEDGER TABLE
CREATE TABLE IF NOT EXISTS public.lecturer_sales (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  lecturer_id TEXT NOT NULL REFERENCES public.lecturers(id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES public.lecturer_courses(id) ON DELETE CASCADE,
  course_title TEXT NOT NULL,
  lesson_id TEXT,
  lesson_title TEXT,
  purchase_scope TEXT NOT NULL DEFAULT 'full_package' CHECK (purchase_scope IN ('full_package', 'single_lesson')),
  student_user_id TEXT,
  student_name TEXT NOT NULL,
  student_whatsapp TEXT,
  student_email TEXT,
  payment_method TEXT NOT NULL DEFAULT 'payhere' CHECK (payment_method IN ('payhere', 'bank', 'qr')),
  gross_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  payhere_fee_percent NUMERIC(5,2) NOT NULL DEFAULT 4.00,
  payhere_fee_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  net_after_gateway NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  commission_percent NUMERIC(5,2) NOT NULL DEFAULT 70.00,
  lecturer_earning_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  withdrawal_id TEXT REFERENCES public.lecturer_withdrawals(id) ON DELETE SET NULL,
  slip_url TEXT,
  transaction_id TEXT,
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_at TIMESTAMPTZ
);

-- 7. LECTURER NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS public.lecturer_notifications (
  id TEXT PRIMARY KEY,
  lecturer_id TEXT NOT NULL REFERENCES public.lecturers(id) ON DELETE CASCADE,
  withdrawal_id TEXT REFERENCES public.lecturer_withdrawals(id) ON DELETE CASCADE,
  status_step TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. PERFORMANCE INDEXES
CREATE INDEX IF NOT EXISTS idx_lecturer_courses_lecturer ON public.lecturer_courses(lecturer_id);
CREATE INDEX IF NOT EXISTS idx_lecturer_lessons_course ON public.lecturer_course_lessons(course_id, lesson_number);
CREATE INDEX IF NOT EXISTS idx_lecturer_sales_lecturer ON public.lecturer_sales(lecturer_id, status);
CREATE INDEX IF NOT EXISTS idx_lecturer_sales_withdrawal ON public.lecturer_sales(withdrawal_id);
CREATE INDEX IF NOT EXISTS idx_lecturer_withdrawals_lecturer ON public.lecturer_withdrawals(lecturer_id, status);
CREATE INDEX IF NOT EXISTS idx_lecturer_notifs_lecturer ON public.lecturer_notifications(lecturer_id, is_read);

-- 9. UPDATED_AT TRIGGER HELPER (42P13 SAFE)
DROP FUNCTION IF EXISTS public.set_lecturer_updated_at() CASCADE;
CREATE OR REPLACE FUNCTION public.set_lecturer_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lecturers_updated_at ON public.lecturers;
CREATE TRIGGER trg_lecturers_updated_at
  BEFORE UPDATE ON public.lecturers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_lecturer_updated_at();

DROP TRIGGER IF EXISTS trg_lecturer_courses_updated_at ON public.lecturer_courses;
CREATE TRIGGER trg_lecturer_courses_updated_at
  BEFORE UPDATE ON public.lecturer_courses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_lecturer_updated_at();

-- 10. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.lecturers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecturer_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecturer_course_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecturer_payout_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecturer_withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecturer_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecturer_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lecturers_all_access" ON public.lecturers;
CREATE POLICY "lecturers_all_access" ON public.lecturers FOR ALL USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS "lecturer_courses_all_access" ON public.lecturer_courses;
CREATE POLICY "lecturer_courses_all_access" ON public.lecturer_courses FOR ALL USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS "lecturer_lessons_all_access" ON public.lecturer_course_lessons;
CREATE POLICY "lecturer_lessons_all_access" ON public.lecturer_course_lessons FOR ALL USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS "lecturer_payout_settings_all_access" ON public.lecturer_payout_settings;
CREATE POLICY "lecturer_payout_settings_all_access" ON public.lecturer_payout_settings FOR ALL USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS "lecturer_withdrawals_all_access" ON public.lecturer_withdrawals;
CREATE POLICY "lecturer_withdrawals_all_access" ON public.lecturer_withdrawals FOR ALL USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS "lecturer_sales_all_access" ON public.lecturer_sales;
CREATE POLICY "lecturer_sales_all_access" ON public.lecturer_sales FOR ALL USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS "lecturer_notifications_all_access" ON public.lecturer_notifications;
CREATE POLICY "lecturer_notifications_all_access" ON public.lecturer_notifications FOR ALL USING (TRUE) WITH CHECK (TRUE);

-- 11. LECTURER LOGIN VERIFICATION RPC (42P13 SAFE)
DROP FUNCTION IF EXISTS public.verify_lecturer_login(TEXT, TEXT) CASCADE;
CREATE OR REPLACE FUNCTION public.verify_lecturer_login(
  p_email TEXT,
  p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_lec public.lecturers%ROWTYPE;
  v_clean_email TEXT := LOWER(TRIM(COALESCE(p_email, '')));
  v_clean_pass TEXT := UPPER(REGEXP_REPLACE(TRIM(COALESCE(p_password, '')), '\s+', '', 'g'));
BEGIN
  SELECT * INTO v_lec
  FROM public.lecturers
  WHERE LOWER(TRIM(email)) = v_clean_email
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_CREDENTIALS');
  END IF;

  IF UPPER(REGEXP_REPLACE(TRIM(COALESCE(v_lec.nic_number, '')), '\s+', '', 'g')) <> v_clean_pass THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_CREDENTIALS');
  END IF;

  IF v_lec.approval_status <> 'approved' OR v_lec.is_active = FALSE THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'ACCOUNT_INACTIVE_OR_PENDING');
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'lecturer', jsonb_build_object(
      'id', v_lec.id,
      'fullName', v_lec.full_name,
      'photoUrl', v_lec.photo_url,
      'whatsapp', v_lec.whatsapp,
      'email', v_lec.email,
      'bio', v_lec.bio,
      'bankName', v_lec.bank_name,
      'bankBranch', v_lec.bank_branch,
      'bankAccountHolder', v_lec.bank_account_holder,
      'bankAccountNumber', v_lec.bank_account_number,
      'commissionPercent', v_lec.commission_percent,
      'isActive', v_lec.is_active,
      'approvalStatus', v_lec.approval_status,
      'createdAt', v_lec.created_at
    )
  );
END;
$$;

-- 12. LECTURER WITHDRAWAL REQUEST RPC WITH SERVICE CHARGE + TAX DEDUCTION (42P13 SAFE)
DROP FUNCTION IF EXISTS public.request_lecturer_withdrawal(TEXT) CASCADE;
CREATE OR REPLACE FUNCTION public.request_lecturer_withdrawal(
  p_lecturer_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_lec public.lecturers%ROWTYPE;
  v_set public.lecturer_payout_settings%ROWTYPE;
  v_gross NUMERIC(12,2) := 0.00;
  v_count INTEGER := 0;
  v_svc NUMERIC(12,2) := 0.00;
  v_tax NUMERIC(12,2) := 0.00;
  v_net NUMERIC(12,2) := 0.00;
  v_wid TEXT := 'lw_' || FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::TEXT;
BEGIN
  SELECT * INTO v_lec FROM public.lecturers WHERE id = p_lecturer_id LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'LECTURER_NOT_FOUND');
  END IF;

  SELECT * INTO v_set FROM public.lecturer_payout_settings WHERE id = 'default' LIMIT 1;

  SELECT COALESCE(SUM(lecturer_earning_amount), 0.00), COUNT(*)
  INTO v_gross, v_count
  FROM public.lecturer_sales
  WHERE lecturer_id = p_lecturer_id
    AND status = 'approved'
    AND withdrawal_id IS NULL;

  IF v_gross <= 0 OR v_count = 0 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'NO_AVAILABLE_BALANCE');
  END IF;

  IF COALESCE(v_set.service_fee_type, 'fixed') = 'percentage' THEN
    v_svc := ROUND((v_gross * COALESCE(v_set.service_fee_value, 0)) / 100.0, 2);
  ELSE
    v_svc := ROUND(COALESCE(v_set.service_fee_value, 70.00), 2);
  END IF;
  v_svc := LEAST(v_gross, GREATEST(0.00, v_svc));

  IF COALESCE(v_set.tax_type, 'fixed') = 'percentage' THEN
    v_tax := ROUND((v_gross * COALESCE(v_set.tax_value, 0)) / 100.0, 2);
  ELSE
    v_tax := ROUND(COALESCE(v_set.tax_value, 35.00), 2);
  END IF;
  v_tax := LEAST(GREATEST(0.00, v_gross - v_svc), GREATEST(0.00, v_tax));

  v_net := GREATEST(0.00, ROUND(v_gross - v_svc - v_tax, 2));

  INSERT INTO public.lecturer_withdrawals (
    id, lecturer_id, lecturer_name, lecturer_email, lecturer_whatsapp,
    gross_amount, service_fee_amount, tax_amount, net_payout_amount, sales_count,
    status, bank_name, bank_branch, bank_account_holder, bank_account_number, requested_at
  ) VALUES (
    v_wid, v_lec.id, v_lec.full_name, v_lec.email, v_lec.whatsapp,
    v_gross, v_svc, v_tax, v_net, v_count,
    'requested', v_lec.bank_name, v_lec.bank_branch, v_lec.bank_account_holder, v_lec.bank_account_number, NOW()
  );

  UPDATE public.lecturer_sales
  SET withdrawal_id = v_wid
  WHERE lecturer_id = p_lecturer_id
    AND status = 'approved'
    AND withdrawal_id IS NULL;

  INSERT INTO public.lecturer_notifications (
    id, lecturer_id, withdrawal_id, status_step, title, message
  ) VALUES (
    'ln_' || FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::TEXT,
    v_lec.id,
    v_wid,
    'requested',
    'Withdrawal Request Submitted',
    'Net Payout: LKR ' || TO_CHAR(v_net, 'FM999,999,990.00') || ' (Service: LKR ' || TO_CHAR(v_svc, 'FM999,999,990.00') || ', Tax: LKR ' || TO_CHAR(v_tax, 'FM999,999,990.00') || ')'
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'withdrawalId', v_wid,
    'grossAmount', v_gross,
    'serviceFeeAmount', v_svc,
    'taxAmount', v_tax,
    'netPayoutAmount', v_net
  );
END;
$$;

-- 13. REALTIME PUBLICATION (IDEMPOTENT)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.lecturers;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.lecturer_courses;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.lecturer_course_lessons;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.lecturer_payout_settings;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.lecturer_sales;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.lecturer_withdrawals;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.lecturer_notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
