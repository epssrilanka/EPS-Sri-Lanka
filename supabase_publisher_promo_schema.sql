-- ============================================================================
-- EPS Sri Lanka (EPSSL) — Content Creator / Publisher Affiliate Promo System
-- + Bank Accounts Update/Delete Persistence Fix SQL
-- Run this complete script in your Supabase Dashboard -> SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- PART 1: Fix Bank Accounts & QR Methods Update / Delete Persistence
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_save_bank_accounts(
  p_admin_token TEXT,
  p_accounts JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT;
  v_elem JSONB;
  v_idx INTEGER := 0;
  v_primary JSONB := NULL;
BEGIN
  v_admin := public._assert_admin_payment_token(p_admin_token);
  PERFORM set_config('app.admin_payment_ctx', 'verified_admin', true);

  IF p_accounts IS NULL OR jsonb_typeof(p_accounts) <> 'array' THEN
    RAISE EXCEPTION 'p_accounts must be a JSON array';
  END IF;

  DELETE FROM public.bank_accounts WHERE id IS NOT NULL;

  FOR v_elem IN SELECT value FROM jsonb_array_elements(p_accounts)
  LOOP
    v_idx := v_idx + 1;
    INSERT INTO public.bank_accounts (
      id, bank_name, account_name, account_number, branch, logo_url, qr_code_url, is_active, sort_order, created_at, updated_at
    )
    VALUES (
      COALESCE(NULLIF(v_elem->>'id', ''), 'bank_' || v_idx::TEXT),
      COALESCE(v_elem->>'bankName', ''),
      COALESCE(v_elem->>'accountName', ''),
      COALESCE(v_elem->>'accountNumber', ''),
      COALESCE(v_elem->>'branch', ''),
      COALESCE(v_elem->>'logoUrl', ''),
      COALESCE(v_elem->>'qrCodeUrl', ''),
      COALESCE((v_elem->>'isActive')::BOOLEAN, true),
      v_idx,
      COALESCE((v_elem->>'createdAt')::TIMESTAMPTZ, NOW()),
      NOW()
    );

    IF v_primary IS NULL AND COALESCE((v_elem->>'isActive')::BOOLEAN, true) THEN
      v_primary := v_elem;
    END IF;
  END LOOP;

  IF v_primary IS NULL AND jsonb_array_length(p_accounts) > 0 THEN
    v_primary := p_accounts->0;
  END IF;

  IF v_primary IS NOT NULL THEN
    INSERT INTO public.bank_settings (
      id, bank_name, account_name, account_number, branch, qr_code_url, whatsapp_admin_number, support_phone
    )
    VALUES (
      'default',
      COALESCE(v_primary->>'bankName', ''),
      COALESCE(v_primary->>'accountName', ''),
      COALESCE(v_primary->>'accountNumber', ''),
      COALESCE(v_primary->>'branch', ''),
      COALESCE((SELECT qr_code_url FROM public.payment_qr_methods WHERE is_active = true ORDER BY sort_order ASC LIMIT 1), ''),
      '',
      ''
    )
    ON CONFLICT (id) DO UPDATE SET
      bank_name = EXCLUDED.bank_name,
      account_name = EXCLUDED.account_name,
      account_number = EXCLUDED.account_number,
      branch = EXCLUDED.branch;
  ELSE
    UPDATE public.bank_settings
    SET bank_name = '', account_name = '', account_number = '', branch = ''
    WHERE id = 'default';
  END IF;

  INSERT INTO public.notification_ads (
    id, title, message, image_url, action_text, action_url, target_placement, type, is_active
  )
  VALUES (
    'eps_bank_accounts_store',
    'EPS Bank Accounts Store',
    p_accounts::TEXT,
    NULL,
    NULL,
    NULL,
    'home',
    'info',
    false
  )
  ON CONFLICT (id) DO UPDATE SET
    message = EXCLUDED.message;

  RETURN jsonb_build_object('success', true, 'count', v_idx, 'updated_by', v_admin);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_save_bank_accounts(TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_save_bank_accounts(TEXT, JSONB) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_save_payment_qr_methods(
  p_admin_token TEXT,
  p_qr_methods JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT;
  v_elem JSONB;
  v_idx INTEGER := 0;
  v_primary_qr TEXT := '';
BEGIN
  v_admin := public._assert_admin_payment_token(p_admin_token);
  PERFORM set_config('app.admin_payment_ctx', 'verified_admin', true);

  IF p_qr_methods IS NULL OR jsonb_typeof(p_qr_methods) <> 'array' THEN
    RAISE EXCEPTION 'p_qr_methods must be a JSON array';
  END IF;

  DELETE FROM public.payment_qr_methods WHERE id IS NOT NULL;

  FOR v_elem IN SELECT value FROM jsonb_array_elements(p_qr_methods)
  LOOP
    v_idx := v_idx + 1;
    INSERT INTO public.payment_qr_methods (
      id, title, merchant_name, qr_code_url, is_active, sort_order, created_at, updated_at
    )
    VALUES (
      COALESCE(NULLIF(v_elem->>'id', ''), 'qr_' || v_idx::TEXT),
      COALESCE(v_elem->>'title', 'LankaQR'),
      NULLIF(v_elem->>'merchantName', ''),
      COALESCE(v_elem->>'qrCodeUrl', ''),
      COALESCE((v_elem->>'isActive')::BOOLEAN, true),
      v_idx,
      COALESCE((v_elem->>'createdAt')::TIMESTAMPTZ, NOW()),
      NOW()
    );

    IF v_primary_qr = '' AND COALESCE((v_elem->>'isActive')::BOOLEAN, true) THEN
      v_primary_qr := COALESCE(v_elem->>'qrCodeUrl', '');
    END IF;
  END LOOP;

  IF v_primary_qr = '' AND jsonb_array_length(p_qr_methods) > 0 THEN
    v_primary_qr := COALESCE(p_qr_methods->0->>'qrCodeUrl', '');
  END IF;

  UPDATE public.bank_settings
  SET qr_code_url = v_primary_qr
  WHERE id = 'default';

  INSERT INTO public.notification_ads (
    id, title, message, image_url, action_text, action_url, target_placement, type, is_active
  )
  VALUES (
    'eps_payment_qr_store',
    'EPS Payment QR Store',
    p_qr_methods::TEXT,
    NULL,
    NULL,
    NULL,
    'home',
    'info',
    false
  )
  ON CONFLICT (id) DO UPDATE SET
    message = EXCLUDED.message;

  RETURN jsonb_build_object('success', true, 'count', v_idx, 'updated_by', v_admin);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_save_payment_qr_methods(TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_save_payment_qr_methods(TEXT, JSONB) TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- PART 2: Promo Code Columns on Orders & Checkout Intents
-- ----------------------------------------------------------------------------
ALTER TABLE public.payment_orders
  ADD COLUMN IF NOT EXISTS promo_code TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS publisher_id TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS original_amount NUMERIC(12, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS slip_delete_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ DEFAULT NULL;

-- Helper: Safely convert TEXT or TIMESTAMPTZ values to TIMESTAMPTZ without ever throwing COALESCE type mismatch (42804)
DROP FUNCTION IF EXISTS public._safe_timestamptz(TEXT);
CREATE OR REPLACE FUNCTION public._safe_timestamptz(p_val TEXT)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF p_val IS NULL OR trim(p_val) = '' THEN
    RETURN NULL;
  END IF;
  RETURN trim(p_val)::TIMESTAMPTZ;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;

DO $$
BEGIN
  ALTER TABLE public.payhere_checkout_intents
    ADD COLUMN IF NOT EXISTS promo_code TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS publisher_id TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS original_amount NUMERIC(12, 2) DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- ----------------------------------------------------------------------------
-- PART 3: Content Creators / Publishers Tables & Strict RLS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.publishers (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  date_of_birth TEXT NOT NULL,
  nic_number TEXT NOT NULL,
  nic_hash TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  email TEXT NOT NULL,
  bank_name TEXT NOT NULL DEFAULT '',
  bank_branch TEXT NOT NULL DEFAULT '',
  bank_account_holder TEXT NOT NULL DEFAULT '',
  bank_account_number TEXT NOT NULL DEFAULT '',
  promo_code TEXT NOT NULL,
  discount_type TEXT NOT NULL DEFAULT 'percentage' CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC(12, 2) NOT NULL DEFAULT 10 CHECK (discount_value >= 0),
  commission_type TEXT NOT NULL DEFAULT 'percentage' CHECK (commission_type IN ('percentage', 'fixed')),
  commission_value NUMERIC(12, 2) NOT NULL DEFAULT 10 CHECK (commission_value >= 0),
  payhere_fee_percent NUMERIC(5, 2) NOT NULL DEFAULT 4 CHECK (payhere_fee_percent >= 0 AND payhere_fee_percent <= 50),
  service_fee_type TEXT NOT NULL DEFAULT 'fixed' CHECK (service_fee_type IN ('percentage', 'fixed')),
  service_fee_value NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (service_fee_value >= 0),
  transaction_fee_type TEXT NOT NULL DEFAULT 'fixed' CHECK (transaction_fee_type IN ('percentage', 'fixed')),
  transaction_fee_value NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (transaction_fee_value >= 0),
  commission_base TEXT NOT NULL DEFAULT 'net_after_gateway' CHECK (commission_base IN ('net_after_gateway', 'paid_amount')),
  valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until TIMESTAMPTZ DEFAULT NULL,
  is_lifetime BOOLEAN NOT NULL DEFAULT true,
  allowed_packages TEXT[] NOT NULL DEFAULT ARRAY['silver', 'gold', 'premium', 'video_course'],
  channel_url TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  approval_status TEXT NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  requested_promo_code TEXT DEFAULT '',
  rejected_at TIMESTAMPTZ DEFAULT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.publishers
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS requested_promo_code TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS service_fee_type TEXT NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS service_fee_value NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS transaction_fee_type TEXT NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS transaction_fee_value NUMERIC(12, 2) NOT NULL DEFAULT 0;

DO $$
DECLARE
  c_name TEXT;
BEGIN
  FOR c_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.publishers'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%approval_status%'
  LOOP
    EXECUTE format('ALTER TABLE public.publishers DROP CONSTRAINT IF EXISTS %I', c_name);
  END LOOP;
  ALTER TABLE public.publishers
    ADD CONSTRAINT publishers_approval_status_check
    CHECK (approval_status IN ('pending', 'approved', 'rejected'));
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_publishers_email_unique
  ON public.publishers (LOWER(trim(email)));

CREATE UNIQUE INDEX IF NOT EXISTS idx_publishers_promo_code_unique
  ON public.publishers (UPPER(trim(promo_code)));

-- ----------------------------------------------------------------------------
-- PART 2B: Server-Side Admin Action PIN Verification (Hashed PIN in DB)
-- Used ONLY for sensitive edits/toggles/deletes in Bank/QR/PayHere & Packages.
-- NEVER expose or check the PIN in frontend client code or commit PINs to Git.
-- To set/rotate the PIN manually in Supabase SQL Editor:
--   INSERT INTO public.admin_action_pins (id, pin_hash, updated_at)
--   VALUES ('default', crypt('REPLACE_WITH_YOUR_SECRET_PIN', gen_salt('bf')), NOW())
--   ON CONFLICT (id) DO UPDATE SET pin_hash = EXCLUDED.pin_hash, updated_at = NOW();
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_action_pins (
  id TEXT PRIMARY KEY,
  pin_hash TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_action_pins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_action_pins FROM anon, authenticated, PUBLIC;

CREATE OR REPLACE FUNCTION public.verify_admin_action_pin(
  p_pin TEXT,
  p_admin_username TEXT DEFAULT 'admin'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pin TEXT := trim(COALESCE(p_pin, ''));
  v_hash TEXT;
  v_raw_token TEXT;
  v_token_hash TEXT;
  v_expires_at TIMESTAMPTZ := NOW() + INTERVAL '8 hours';
  v_admin TEXT := COALESCE(NULLIF(trim(COALESCE(p_admin_username, '')), ''), 'admin');
BEGIN
  IF v_pin = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'කරුණාකර ආරක්ෂක PIN අංකය ඇතුළත් කරන්න.');
  END IF;

  SELECT pin_hash INTO v_hash FROM public.admin_action_pins WHERE id = 'default' LIMIT 1;
  IF v_hash IS NULL OR crypt(v_pin, v_hash) <> v_hash THEN
    RETURN jsonb_build_object('success', false, 'error', 'ඇතුළත් කළ ආරක්ෂක PIN අංකය වැරදියි!');
  END IF;

  IF to_regclass('public.admin_payment_sessions') IS NOT NULL THEN
    DELETE FROM public.admin_payment_sessions WHERE expires_at <= NOW();
    v_raw_token := replace(gen_random_uuid()::TEXT || gen_random_uuid()::TEXT, '-', '');
    v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');
    INSERT INTO public.admin_payment_sessions (token_hash, admin_id, admin_username, expires_at)
    VALUES (v_token_hash, 'admin', v_admin, v_expires_at);
  ELSE
    v_raw_token := 'pinverified_' || replace(gen_random_uuid()::TEXT, '-', '');
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'token', v_raw_token,
    'expires_at', v_expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_admin_action_pin(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_admin_action_pin(TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public._assert_valid_admin_actor(p_admin_username TEXT DEFAULT 'admin')
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_clean TEXT := trim(COALESCE(p_admin_username, ''));
  v_has_col BOOLEAN := false;
  v_found TEXT;
  v_cnt BIGINT := 0;
BEGIN
  IF v_clean = '' THEN
    v_clean := 'admin';
  END IF;

  IF to_regclass('public.admin_secrets') IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'admin_secrets' AND column_name = 'username'
    ) INTO v_has_col;

    IF v_has_col THEN
      EXECUTE 'SELECT username FROM public.admin_secrets WHERE LOWER(trim(username)) = LOWER(trim($1)) LIMIT 1'
      INTO v_found USING v_clean;
      IF v_found IS NOT NULL THEN
        RETURN v_found;
      END IF;
      EXECUTE 'SELECT COUNT(*) FROM public.admin_secrets' INTO v_cnt;
      IF v_cnt > 0 THEN
        RAISE EXCEPTION 'ADMIN_ACTOR_REQUIRED: Unauthorized admin username.';
      END IF;
    END IF;
  END IF;

  RETURN v_clean;
END;
$$;

REVOKE ALL ON FUNCTION public._assert_valid_admin_actor(TEXT) FROM anon, authenticated, PUBLIC;

CREATE TABLE IF NOT EXISTS public.publisher_sessions (
  token_hash TEXT PRIMARY KEY,
  publisher_id TEXT NOT NULL REFERENCES public.publishers(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.publisher_withdrawals (
  id TEXT PRIMARY KEY,
  publisher_id TEXT NOT NULL REFERENCES public.publishers(id) ON DELETE CASCADE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  commissions_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'accepted', 'checking', 'pending_bank', 'completed')),
  bank_name TEXT NOT NULL DEFAULT '',
  bank_branch TEXT NOT NULL DEFAULT '',
  bank_account_holder TEXT NOT NULL DEFAULT '',
  bank_account_number TEXT NOT NULL DEFAULT '',
  bank_reference TEXT DEFAULT NULL,
  admin_note TEXT DEFAULT NULL,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMPTZ DEFAULT NULL,
  checking_at TIMESTAMPTZ DEFAULT NULL,
  pending_bank_at TIMESTAMPTZ DEFAULT NULL,
  completed_at TIMESTAMPTZ DEFAULT NULL,
  updated_by_admin TEXT DEFAULT NULL
);

CREATE INDEX IF NOT EXISTS idx_publisher_withdrawals_pub_status
  ON public.publisher_withdrawals (publisher_id, status, requested_at DESC);

CREATE TABLE IF NOT EXISTS public.publisher_commissions (
  id TEXT PRIMARY KEY,
  publisher_id TEXT NOT NULL REFERENCES public.publishers(id) ON DELETE CASCADE,
  order_id TEXT NOT NULL UNIQUE,
  promo_code TEXT NOT NULL,
  student_name TEXT NOT NULL,
  student_username TEXT DEFAULT NULL,
  package_tier TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  original_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payhere_fee_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
  payhere_fee_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  service_fee_type TEXT NOT NULL DEFAULT 'fixed',
  service_fee_value NUMERIC(12, 2) NOT NULL DEFAULT 0,
  service_fee_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  transaction_fee_type TEXT NOT NULL DEFAULT 'fixed',
  transaction_fee_value NUMERIC(12, 2) NOT NULL DEFAULT 0,
  transaction_fee_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  net_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  commission_type TEXT NOT NULL DEFAULT 'percentage',
  commission_value NUMERIC(12, 2) NOT NULL DEFAULT 10,
  commission_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  withdrawal_id TEXT REFERENCES public.publisher_withdrawals(id) ON DELETE SET NULL,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.publisher_commissions
  ADD COLUMN IF NOT EXISTS service_fee_type TEXT NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS service_fee_value NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS service_fee_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS transaction_fee_type TEXT NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS transaction_fee_value NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS transaction_fee_amount NUMERIC(12, 2) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_publisher_commissions_pub_wd
  ON public.publisher_commissions (publisher_id, withdrawal_id, earned_at DESC);

CREATE TABLE IF NOT EXISTS public.publisher_notifications (
  id TEXT PRIMARY KEY,
  publisher_id TEXT NOT NULL REFERENCES public.publishers(id) ON DELETE CASCADE,
  withdrawal_id TEXT DEFAULT NULL,
  status_step TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_publisher_notifications_pub_date
  ON public.publisher_notifications (publisher_id, created_at DESC);

-- Enable RLS & Revoke Direct Public Access (Zero Direct Reads of NIC/Bank/PII)
ALTER TABLE public.publishers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publisher_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publisher_withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publisher_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publisher_notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.publishers FROM anon, authenticated, PUBLIC;
REVOKE ALL ON public.publisher_sessions FROM anon, authenticated, PUBLIC;
REVOKE ALL ON public.publisher_withdrawals FROM anon, authenticated, PUBLIC;
REVOKE ALL ON public.publisher_commissions FROM anon, authenticated, PUBLIC;
REVOKE ALL ON public.publisher_notifications FROM anon, authenticated, PUBLIC;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.publisher_withdrawals;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.publisher_commissions;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.publisher_notifications;
EXCEPTION WHEN duplicate_object THEN NULL; WHEN undefined_object THEN NULL;
END $$;

-- Non-PII live change-signal table so /publisher receives instant Supabase Realtime pushes
CREATE TABLE IF NOT EXISTS public.publisher_live_signals (
  publisher_id TEXT PRIMARY KEY,
  version_ts TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  event_type TEXT NOT NULL DEFAULT 'update'
);

ALTER TABLE public.publisher_live_signals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read publisher_live_signals" ON public.publisher_live_signals;
CREATE POLICY "Allow public read publisher_live_signals"
  ON public.publisher_live_signals
  FOR SELECT
  USING (true);

ALTER TABLE public.publisher_live_signals REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'publisher_live_signals'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.publisher_live_signals;
  END IF;
EXCEPTION WHEN undefined_object THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION public._touch_publisher_live_signal(p_publisher_id TEXT, p_event_type TEXT DEFAULT 'update')
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NULLIF(trim(COALESCE(p_publisher_id, '')), '') IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO public.publisher_live_signals (publisher_id, version_ts, event_type)
  VALUES (trim(p_publisher_id), NOW(), COALESCE(NULLIF(trim(p_event_type), ''), 'update'))
  ON CONFLICT (publisher_id) DO UPDATE SET
    version_ts = NOW(),
    event_type = EXCLUDED.event_type;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_emit_publisher_live_signal()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pub_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'publishers' THEN
    v_pub_id := COALESCE(NEW.id, OLD.id);
  ELSE
    v_pub_id := COALESCE(NEW.publisher_id, OLD.publisher_id);
  END IF;
  PERFORM public._touch_publisher_live_signal(v_pub_id, TG_TABLE_NAME || '_' || lower(TG_OP));
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_publishers_live_signal ON public.publishers;
CREATE TRIGGER trg_publishers_live_signal
  AFTER INSERT OR UPDATE OR DELETE ON public.publishers
  FOR EACH ROW EXECUTE FUNCTION public.trg_emit_publisher_live_signal();

DROP TRIGGER IF EXISTS trg_publisher_commissions_live_signal ON public.publisher_commissions;
CREATE TRIGGER trg_publisher_commissions_live_signal
  AFTER INSERT OR UPDATE OR DELETE ON public.publisher_commissions
  FOR EACH ROW EXECUTE FUNCTION public.trg_emit_publisher_live_signal();

DROP TRIGGER IF EXISTS trg_publisher_withdrawals_live_signal ON public.publisher_withdrawals;
CREATE TRIGGER trg_publisher_withdrawals_live_signal
  AFTER INSERT OR UPDATE OR DELETE ON public.publisher_withdrawals
  FOR EACH ROW EXECUTE FUNCTION public.trg_emit_publisher_live_signal();

DROP TRIGGER IF EXISTS trg_publisher_notifications_live_signal ON public.publisher_notifications;
CREATE TRIGGER trg_publisher_notifications_live_signal
  AFTER INSERT OR UPDATE OR DELETE ON public.publisher_notifications
  FOR EACH ROW EXECUTE FUNCTION public.trg_emit_publisher_live_signal();

-- ----------------------------------------------------------------------------
-- PART 4: Internal Publisher Session Validation Helper (72-Hour Sliding Session)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._assert_publisher_token(p_token TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_hash TEXT;
  v_pub_id TEXT;
BEGIN
  IF p_token IS NULL OR length(trim(p_token)) < 16 THEN
    RAISE EXCEPTION 'SESSION_INVALID: Invalid publisher session.';
  END IF;

  v_hash := encode(digest(trim(p_token), 'sha256'), 'hex');
  SELECT s.publisher_id INTO v_pub_id
  FROM public.publisher_sessions s
  JOIN public.publishers p ON p.id = s.publisher_id
  WHERE s.token_hash = v_hash
    AND s.expires_at > NOW()
    AND p.is_active = true
    AND COALESCE(p.approval_status, 'approved') = 'approved'
  LIMIT 1;

  IF v_pub_id IS NULL THEN
    RAISE EXCEPTION 'SESSION_EXPIRED: Session expired or publisher inactive.';
  END IF;

  -- Sliding 72-hour renewal so active creators stay logged in across refreshes
  UPDATE public.publisher_sessions
  SET expires_at = NOW() + INTERVAL '72 hours'
  WHERE token_hash = v_hash;

  RETURN v_pub_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- PART 5: Live Promo Code Validation for Student Checkout
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_promo_code_for_checkout(
  p_promo_code TEXT,
  p_package_tier TEXT,
  p_base_price NUMERIC DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_code TEXT := UPPER(trim(COALESCE(p_promo_code, '')));
  v_tier TEXT := lower(trim(COALESCE(p_package_tier, '')));
  v_pub public.publishers%ROWTYPE;
  v_orig NUMERIC(12, 2);
  v_discount NUMERIC(12, 2);
  v_final NUMERIC(12, 2);
BEGIN
  IF v_code = '' OR v_code LIKE 'PENDING\_%' ESCAPE '\' THEN
    RETURN jsonb_build_object('valid', false, 'error', 'කරුණාකර වලංගු Promo Code එකක් ඇතුළත් කරන්න.');
  END IF;

  SELECT * INTO v_pub
  FROM public.publishers
  WHERE UPPER(trim(promo_code)) = v_code
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'error', 'මෙම Promo Code එක වලංගු නොවේ.');
  END IF;

  IF COALESCE(v_pub.approval_status, 'approved') <> 'approved' OR NOT v_pub.is_active THEN
    RETURN jsonb_build_object('valid', false, 'error', 'මෙම Promo Code එක දැනට අක්‍රිය කර ඇත හෝ අනුමත වී නොමැත.');
  END IF;

  IF v_pub.valid_from IS NOT NULL AND NOW() < v_pub.valid_from THEN
    RETURN jsonb_build_object('valid', false, 'error', 'මෙම Promo Code එක තවම ආරම්භ වී නොමැත.');
  END IF;

  IF NOT v_pub.is_lifetime AND v_pub.valid_until IS NOT NULL AND NOW() > v_pub.valid_until THEN
    RETURN jsonb_build_object('valid', false, 'error', 'මෙම Promo Code එකේ වලංගු කාලසීමාව අවසන් වී ඇත.');
  END IF;

  IF v_tier <> '' AND NOT (v_tier = ANY(v_pub.allowed_packages)) THEN
    RETURN jsonb_build_object('valid', false, 'error', 'මෙම Promo Code එක තෝරාගත් පැකේජය සඳහා වලංගු නොවේ.');
  END IF;

  -- Determine official base price from package_configs if not supplied or for verification
  IF p_base_price IS NOT NULL AND p_base_price > 0 THEN
    v_orig := ROUND(p_base_price, 2);
  ELSIF v_tier IN ('silver', 'gold', 'premium') THEN
    SELECT discounted_price INTO v_orig FROM public.package_configs WHERE tier = v_tier LIMIT 1;
    v_orig := COALESCE(v_orig, CASE v_tier WHEN 'silver' THEN 1500 WHEN 'gold' THEN 4500 ELSE 6000 END);
  ELSIF v_tier = 'video_course' THEN
    v_orig := 5500;
  ELSE
    v_orig := 0;
  END IF;

  IF v_pub.discount_type = 'percentage' THEN
    v_discount := ROUND(GREATEST(0, v_orig * LEAST(100, v_pub.discount_value) / 100.0), 2);
  ELSE
    v_discount := ROUND(LEAST(v_orig, GREATEST(0, v_pub.discount_value)), 2);
  END IF;

  v_final := ROUND(GREATEST(0, v_orig - v_discount), 2);

  RETURN jsonb_build_object(
    'valid', true,
    'publisher_id', v_pub.id,
    'creator_name', v_pub.full_name,
    'promo_code', UPPER(trim(v_pub.promo_code)),
    'discount_type', v_pub.discount_type,
    'discount_value', v_pub.discount_value,
    'original_amount', v_orig,
    'discount_amount', v_discount,
    'final_amount', v_final,
    'is_lifetime', v_pub.is_lifetime,
    'valid_until', v_pub.valid_until
  );
END;
$$;

REVOKE ALL ON FUNCTION public.validate_promo_code_for_checkout(TEXT, TEXT, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_promo_code_for_checkout(TEXT, TEXT, NUMERIC) TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- PART 6: Atomic Commission Crediting on Order Approval (Bank / QR / PayHere)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._credit_publisher_commission_for_order(p_order_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_order public.payment_orders%ROWTYPE;
  v_pub public.publishers%ROWTYPE;
  v_paid NUMERIC(12, 2);
  v_orig NUMERIC(12, 2);
  v_disc NUMERIC(12, 2);
  v_fee_pct NUMERIC(5, 2) := 0;
  v_fee_amt NUMERIC(12, 2) := 0;
  v_svc_type TEXT := 'fixed';
  v_svc_val NUMERIC(12, 2) := 0;
  v_svc_amt NUMERIC(12, 2) := 0;
  v_tx_type TEXT := 'fixed';
  v_tx_val NUMERIC(12, 2) := 0;
  v_tx_amt NUMERIC(12, 2) := 0;
  v_net NUMERIC(12, 2);
  v_comm NUMERIC(12, 2);
  v_stu_username TEXT;
  v_comm_id TEXT;
  v_note_promo TEXT;
  v_note_orig NUMERIC(12, 2);
  v_note_disc NUMERIC(12, 2);
  v_earned_at TIMESTAMPTZ := NOW();
  v_is_payhere BOOLEAN := false;
  v_resolved_method TEXT := 'bank';
BEGIN
  SELECT * INTO v_order FROM public.payment_orders WHERE id = p_order_id LIMIT 1;
  IF NOT FOUND OR v_order.status <> 'approved' THEN
    RETURN;
  END IF;

  IF NULLIF(trim(COALESCE(v_order.promo_code, '')), '') IS NULL AND NULLIF(trim(COALESCE(v_order.admin_notes, '')), '') IS NOT NULL THEN
    v_note_promo := substring(v_order.admin_notes FROM '\[PROMO:([A-Za-z0-9_-]+)\]');
  END IF;

  IF NULLIF(trim(COALESCE(v_order.promo_code, v_note_promo, '')), '') IS NULL AND NULLIF(trim(COALESCE(v_order.publisher_id, '')), '') IS NULL THEN
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM public.publisher_commissions WHERE order_id = v_order.id) THEN
    RETURN;
  END IF;

  SELECT * INTO v_pub
  FROM public.publishers
  WHERE (NULLIF(trim(COALESCE(v_order.publisher_id, '')), '') IS NOT NULL AND id = trim(v_order.publisher_id))
     OR (NULLIF(trim(COALESCE(v_order.promo_code, v_note_promo, '')), '') IS NOT NULL AND UPPER(trim(promo_code)) = UPPER(trim(COALESCE(v_order.promo_code, v_note_promo))))
  LIMIT 1;

  IF NOT FOUND OR COALESCE(v_pub.approval_status, 'approved') <> 'approved' THEN
    RETURN;
  END IF;

  BEGIN
    IF NULLIF(trim(COALESCE(v_order.admin_notes, '')), '') IS NOT NULL THEN
      v_note_orig := NULLIF(substring(v_order.admin_notes FROM '\[ORIG:([0-9]+(?:\.[0-9]+)?)\]'), '')::NUMERIC;
      v_note_disc := NULLIF(substring(v_order.admin_notes FROM '\[DISC:([0-9]+(?:\.[0-9]+)?)\]'), '')::NUMERIC;
    END IF;
  EXCEPTION WHEN others THEN
    v_note_orig := NULL;
    v_note_disc := NULL;
  END;

  v_paid := ROUND(GREATEST(0, COALESCE(v_order.amount, 0)), 2);
  v_disc := ROUND(GREATEST(0, COALESCE(NULLIF(v_order.discount_amount, 0), v_note_disc, 0)), 2);
  v_orig := ROUND(GREATEST(v_paid + v_disc, COALESCE(v_order.original_amount, v_note_orig, v_paid + v_disc)), 2);

  v_is_payhere := (
    lower(trim(COALESCE(v_order.payment_method, ''))) = 'payhere'
    OR COALESCE(v_order.auto_activated, false) = true
    OR v_order.id LIKE 'ord_ph_%'
    OR COALESCE(v_order.admin_notes, '') ILIKE '%[PAYHERE_METHOD]%'
    OR COALESCE(v_order.admin_notes, '') ILIKE '%[PAYHERE_AUTO_ACTIVATED]%'
    OR COALESCE(v_order.admin_notes, '') ILIKE '%PayHere%'
    OR EXISTS (
      SELECT 1 FROM public.payhere_notifications n
      WHERE (n.order_id = v_order.id OR (NULLIF(trim(COALESCE(v_order.transaction_id, '')), '') IS NOT NULL AND n.payment_id = v_order.transaction_id))
        AND n.status_code = 2
    )
  );

  v_resolved_method := CASE
    WHEN v_is_payhere THEN 'payhere'
    ELSE COALESCE(NULLIF(lower(trim(COALESCE(v_order.payment_method, ''))), ''), 'bank')
  END;

  IF v_is_payhere THEN
    v_fee_pct := COALESCE(v_pub.payhere_fee_percent, 4);
    v_fee_amt := ROUND(v_paid * v_fee_pct / 100.0, 2);
  ELSE
    v_fee_pct := 0;
    v_fee_amt := 0;
  END IF;

  v_svc_type := CASE WHEN COALESCE(v_pub.service_fee_type, 'fixed') = 'percentage' THEN 'percentage' ELSE 'fixed' END;
  v_svc_val := GREATEST(0, COALESCE(v_pub.service_fee_value, 0));
  IF v_svc_type = 'percentage' THEN
    v_svc_amt := ROUND(v_paid * LEAST(100, v_svc_val) / 100.0, 2);
  ELSE
    v_svc_amt := ROUND(v_svc_val, 2);
  END IF;

  v_tx_type := CASE WHEN COALESCE(v_pub.transaction_fee_type, 'fixed') = 'percentage' THEN 'percentage' ELSE 'fixed' END;
  v_tx_val := GREATEST(0, COALESCE(v_pub.transaction_fee_value, 0));
  IF v_tx_type = 'percentage' THEN
    v_tx_amt := ROUND(v_paid * LEAST(100, v_tx_val) / 100.0, 2);
  ELSE
    v_tx_amt := ROUND(v_tx_val, 2);
  END IF;

  v_net := ROUND(GREATEST(0, v_paid - v_fee_amt - v_svc_amt - v_tx_amt), 2);

  IF v_pub.commission_type = 'percentage' THEN
    IF v_pub.commission_base = 'paid_amount' THEN
      v_comm := ROUND(v_paid * v_pub.commission_value / 100.0, 2);
    ELSE
      v_comm := ROUND(v_net * v_pub.commission_value / 100.0, 2);
    END IF;
  ELSE
    IF v_pub.commission_base = 'paid_amount' THEN
      v_comm := ROUND(GREATEST(0, v_pub.commission_value), 2);
    ELSE
      v_comm := ROUND(LEAST(v_net, GREATEST(0, v_pub.commission_value)), 2);
    END IF;
  END IF;

  v_earned_at := COALESCE(public._safe_timestamptz(v_order.approved_at::TEXT), NOW());
  v_stu_username := COALESCE(NULLIF(v_order.assigned_username, ''), NULLIF(v_order.nic, ''), v_order.whatsapp, '');
  v_comm_id := 'comm_' || replace(gen_random_uuid()::TEXT, '-', '');

  INSERT INTO public.publisher_commissions (
    id, publisher_id, order_id, promo_code, student_name, student_username,
    package_tier, payment_method, original_amount, discount_amount, paid_amount,
    payhere_fee_percent, payhere_fee_amount,
    service_fee_type, service_fee_value, service_fee_amount,
    transaction_fee_type, transaction_fee_value, transaction_fee_amount,
    net_amount, commission_type, commission_value, commission_amount, withdrawal_id, earned_at
  )
  VALUES (
    v_comm_id, v_pub.id, v_order.id, UPPER(trim(v_pub.promo_code)),
    COALESCE(v_order.full_name, 'EPS Student'), v_stu_username,
    v_order.package_tier, v_resolved_method,
    v_orig, v_disc, v_paid,
    v_fee_pct, v_fee_amt,
    v_svc_type, v_svc_val, v_svc_amt,
    v_tx_type, v_tx_val, v_tx_amt,
    v_net, v_pub.commission_type, v_pub.commission_value, v_comm,
    NULL, v_earned_at
  )
  ON CONFLICT (order_id) DO NOTHING;

  INSERT INTO public.publisher_notifications (
    id, publisher_id, withdrawal_id, status_step, title, message
  )
  VALUES (
    'pnot_' || replace(gen_random_uuid()::TEXT, '-', ''),
    v_pub.id,
    NULL,
    'commission_earned',
    'New Student Enrollment Commission Credited!',
    v_order.full_name || ' subscribed to ' || UPPER(v_order.package_tier) ||
      CASE WHEN v_is_payhere THEN ' via PayHere Online (gateway fee applied)' ELSE ' via Bank/LankaQR' END ||
      CASE WHEN (v_svc_amt + v_tx_amt) > 0 THEN ' after Service & Transaction fees.' ELSE '.' END ||
      ' Net commission LKR ' || trim(to_char(v_comm, 'FM999,999,990.00')) || ' added to your Main Balance.'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_payment_orders_before_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NEW.status = 'rejected' THEN
    IF NEW.rejected_at IS NULL THEN
      NEW.rejected_at := NOW();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payment_orders_before_status ON public.payment_orders;
CREATE TRIGGER trg_payment_orders_before_status
  BEFORE INSERT OR UPDATE OF status ON public.payment_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_payment_orders_before_status();

CREATE OR REPLACE FUNCTION public.trg_credit_publisher_commission()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NEW.status = 'approved' AND (TG_OP = 'INSERT' OR COALESCE(OLD.status, '') <> 'approved') THEN
    PERFORM public._credit_publisher_commission_for_order(NEW.id);
  ELSIF NEW.status = 'rejected' THEN
    DELETE FROM public.publisher_commissions
    WHERE order_id = NEW.id AND withdrawal_id IS NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payment_orders_credit_publisher ON public.payment_orders;
CREATE TRIGGER trg_payment_orders_credit_publisher
  AFTER INSERT OR UPDATE OF status ON public.payment_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_credit_publisher_commission();

-- ----------------------------------------------------------------------------
-- PART 6B: Automatic DB Cleanup (3-Day Viewed Slips + 7-Day Rejected Records)
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.cleanup_expired_payment_slips();

CREATE OR REPLACE FUNCTION public.cleanup_expired_payment_slips()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_slips_cleared INTEGER := 0;
  v_rejected_orders_deleted INTEGER := 0;
  v_rejected_pubs_deleted INTEGER := 0;
BEGIN
  -- 1. Delete payment slip image/PDF 3 days after Admin viewed it (or 3 days after slip_delete_at)
  UPDATE public.payment_orders
  SET
    slip_url = NULL,
    slip_storage_path = NULL
  WHERE slip_url IS NOT NULL
    AND (
      (slip_delete_at IS NOT NULL AND public._safe_timestamptz(slip_delete_at::TEXT) <= NOW())
      OR (
        reviewed_at IS NOT NULL
        AND public._safe_timestamptz(reviewed_at::TEXT) IS NOT NULL
        AND public._safe_timestamptz(reviewed_at::TEXT) <= NOW() - INTERVAL '3 days'
      )
    );
  GET DIAGNOSTICS v_slips_cleared = ROW_COUNT;

  -- 2. Permanently delete rejected payment orders 7 days after rejection
  DELETE FROM public.payment_orders
  WHERE status = 'rejected'
    AND COALESCE(
      public._safe_timestamptz(rejected_at::TEXT),
      public._safe_timestamptz(reviewed_at::TEXT),
      public._safe_timestamptz(submitted_at::TEXT)
    ) <= NOW() - INTERVAL '7 days';
  GET DIAGNOSTICS v_rejected_orders_deleted = ROW_COUNT;

  -- 3. Permanently delete rejected publisher applications 7 days after rejection
  IF to_regclass('public.publishers') IS NOT NULL THEN
    DELETE FROM public.publishers
    WHERE approval_status = 'rejected'
      AND COALESCE(rejected_at, updated_at, created_at) <= NOW() - INTERVAL '7 days';
    GET DIAGNOSTICS v_rejected_pubs_deleted = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'slips_cleared', v_slips_cleared,
    'rejected_orders_deleted', v_rejected_orders_deleted,
    'rejected_publishers_deleted', v_rejected_pubs_deleted
  );
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_expired_payment_slips() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_payment_slips() TO anon, authenticated, service_role;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('epssl_cleanup_expired_slips_and_rejected')
    WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'epssl_cleanup_expired_slips_and_rejected');
    PERFORM cron.schedule(
      'epssl_cleanup_expired_slips_and_rejected',
      '0 * * * *',
      'SELECT public.cleanup_expired_payment_slips();'
    );
  END IF;
EXCEPTION WHEN others THEN NULL;
END $$;

-- ----------------------------------------------------------------------------
-- PART 7: Update PayHere Checkout Intent & Auto-Activate RPCs to Carry Promo Info
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_payhere_checkout_intent(
  p_intent_token TEXT,
  p_full_name TEXT,
  p_whatsapp TEXT,
  p_email TEXT DEFAULT NULL,
  p_nic TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_package_tier TEXT DEFAULT 'premium',
  p_amount NUMERIC DEFAULT 0,
  p_link_id TEXT DEFAULT NULL,
  p_link_title TEXT DEFAULT NULL,
  p_pay_id TEXT DEFAULT NULL,
  p_promo_code TEXT DEFAULT NULL,
  p_publisher_id TEXT DEFAULT NULL,
  p_original_amount NUMERIC DEFAULT NULL,
  p_discount_amount NUMERIC DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_promo JSONB;
  v_resolved_promo TEXT := NULLIF(UPPER(trim(COALESCE(p_promo_code, ''))), '');
  v_resolved_pub_id TEXT := NULLIF(trim(COALESCE(p_publisher_id, '')), '');
  v_resolved_orig NUMERIC := p_original_amount;
  v_resolved_disc NUMERIC := COALESCE(p_discount_amount, 0);
  v_resolved_amt NUMERIC := COALESCE(p_amount, 0);
BEGIN
  IF NULLIF(trim(COALESCE(p_intent_token, '')), '') IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'intent_token is required');
  END IF;

  IF v_resolved_promo IS NOT NULL THEN
    v_promo := public.validate_promo_code_for_checkout(v_resolved_promo, p_package_tier, p_original_amount);
    IF COALESCE((v_promo->>'valid')::BOOLEAN, false) THEN
      v_resolved_pub_id := v_promo->>'publisher_id';
      v_resolved_orig := COALESCE((v_promo->>'original_amount')::NUMERIC, p_original_amount);
      v_resolved_disc := COALESCE((v_promo->>'discount_amount')::NUMERIC, 0);
      IF v_resolved_amt <= 0 THEN
        v_resolved_amt := COALESCE((v_promo->>'final_amount')::NUMERIC, 0);
      END IF;
    ELSE
      v_resolved_promo := NULL;
      v_resolved_pub_id := NULL;
    END IF;
  END IF;

  INSERT INTO public.payhere_checkout_intents (
    intent_token, full_name, whatsapp, email, nic, city,
    package_tier, amount, link_id, link_title, pay_id,
    promo_code, publisher_id, original_amount, discount_amount, status
  )
  VALUES (
    trim(p_intent_token),
    COALESCE(NULLIF(trim(p_full_name), ''), 'EPS Student'),
    trim(p_whatsapp),
    NULLIF(trim(COALESCE(p_email, '')), ''),
    NULLIF(trim(COALESCE(p_nic, '')), ''),
    NULLIF(trim(COALESCE(p_city, '')), ''),
    p_package_tier,
    v_resolved_amt,
    NULLIF(trim(COALESCE(p_link_id, '')), ''),
    NULLIF(trim(COALESCE(p_link_title, '')), ''),
    NULLIF(trim(COALESCE(p_pay_id, '')), ''),
    v_resolved_promo,
    v_resolved_pub_id,
    v_resolved_orig,
    v_resolved_disc,
    'pending'
  )
  ON CONFLICT (intent_token) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    whatsapp = EXCLUDED.whatsapp,
    email = EXCLUDED.email,
    nic = EXCLUDED.nic,
    city = EXCLUDED.city,
    package_tier = EXCLUDED.package_tier,
    amount = EXCLUDED.amount,
    link_id = EXCLUDED.link_id,
    link_title = EXCLUDED.link_title,
    pay_id = EXCLUDED.pay_id,
    promo_code = COALESCE(EXCLUDED.promo_code, public.payhere_checkout_intents.promo_code),
    publisher_id = COALESCE(EXCLUDED.publisher_id, public.payhere_checkout_intents.publisher_id),
    original_amount = COALESCE(EXCLUDED.original_amount, public.payhere_checkout_intents.original_amount),
    discount_amount = COALESCE(EXCLUDED.discount_amount, public.payhere_checkout_intents.discount_amount),
    expires_at = NOW() + INTERVAL '24 hours';

  RETURN jsonb_build_object('success', true, 'intent_token', trim(p_intent_token));
END;
$$;

REVOKE ALL ON FUNCTION public.register_payhere_checkout_intent(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_payhere_checkout_intent(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.auto_activate_payhere_order(
  p_order_id TEXT,
  p_payment_id TEXT DEFAULT NULL,
  p_intent_token TEXT DEFAULT NULL,
  p_full_name TEXT DEFAULT NULL,
  p_whatsapp TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL,
  p_nic TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_package_tier TEXT DEFAULT NULL,
  p_amount NUMERIC DEFAULT NULL,
  p_admin_token TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_notif public.payhere_notifications%ROWTYPE;
  v_intent public.payhere_checkout_intents%ROWTYPE;
  v_existing_order public.payment_orders%ROWTYPE;
  v_existing_student public.students%ROWTYPE;
  v_has_verified_notif BOOLEAN := false;
  v_has_valid_admin BOOLEAN := false;
  v_pkg_tier TEXT;
  v_full_name TEXT;
  v_whatsapp TEXT;
  v_email TEXT;
  v_nic TEXT;
  v_city TEXT;
  v_amount NUMERIC;
  v_duration_days INTEGER;
  v_validity TEXT;
  v_student_id TEXT;
  v_username TEXT;
  v_order_id TEXT;
  v_txn_id TEXT;
  v_is_video BOOLEAN := false;
  v_has_video_col BOOLEAN := false;
  v_preserved_tier TEXT := 'free';
  v_preserved_valid TEXT := 'unlimited';
  v_clean_wa TEXT;
  v_is_new_account BOOLEAN := false;
  v_promo_code TEXT := NULL;
  v_publisher_id TEXT := NULL;
  v_original_amount NUMERIC := NULL;
  v_discount_amount NUMERIC := 0;
BEGIN
  IF NULLIF(trim(COALESCE(p_order_id, '')), '') IS NULL AND NULLIF(trim(COALESCE(p_payment_id, '')), '') IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'MISSING_REFERENCE');
  END IF;

  IF p_admin_token IS NOT NULL AND length(trim(p_admin_token)) >= 16 THEN
    BEGIN
      PERFORM public._assert_admin_payment_token(p_admin_token);
      v_has_valid_admin := true;
    EXCEPTION WHEN others THEN
      v_has_valid_admin := false;
    END;
  END IF;

  SELECT * INTO v_notif
  FROM public.payhere_notifications
  WHERE (
      (NULLIF(trim(COALESCE(p_order_id, '')), '') IS NOT NULL AND order_id = trim(p_order_id))
      OR (NULLIF(trim(COALESCE(p_payment_id, '')), '') IS NOT NULL AND (payment_id = trim(p_payment_id) OR order_id = trim(p_payment_id)))
    )
  ORDER BY received_at DESC
  LIMIT 1;

  IF FOUND AND v_notif.status_code IS NOT NULL AND v_notif.status_code < 0 THEN
    RETURN jsonb_build_object(
      'success', false, 'activated', false, 'failed', true,
      'status_code', v_notif.status_code, 'status_message', v_notif.status_message, 'reason', 'PAYMENT_FAILED'
    );
  END IF;

  IF FOUND AND v_notif.status_code = 0 THEN
    RETURN jsonb_build_object(
      'success', false, 'activated', false, 'pending', true,
      'status_code', 0, 'status_message', v_notif.status_message, 'reason', 'PAYMENT_PENDING'
    );
  END IF;

  SELECT * INTO v_notif
  FROM public.payhere_notifications
  WHERE (
      (NULLIF(trim(COALESCE(p_order_id, '')), '') IS NOT NULL AND order_id = trim(p_order_id))
      OR (NULLIF(trim(COALESCE(p_payment_id, '')), '') IS NOT NULL AND (payment_id = trim(p_payment_id) OR order_id = trim(p_payment_id)))
    )
    AND status_code = 2
    AND (md5sig_verified = true OR COALESCE(raw_payload->>'verified_via_api', '') = 'true')
  ORDER BY received_at DESC
  LIMIT 1;

  IF FOUND THEN v_has_verified_notif := true; END IF;
  IF NOT v_has_verified_notif AND NOT v_has_valid_admin THEN
    RETURN jsonb_build_object('success', false, 'reason', 'VERIFICATION_REQUIRED');
  END IF;

  v_txn_id := COALESCE(
    NULLIF(trim(COALESCE(p_payment_id, '')), ''),
    NULLIF(v_notif.payment_id, ''),
    NULLIF(trim(COALESCE(p_order_id, '')), ''),
    v_notif.order_id
  );

  SELECT * INTO v_existing_order
  FROM public.payment_orders
  WHERE transaction_id = v_txn_id
     OR id = COALESCE(NULLIF(trim(COALESCE(p_order_id, '')), ''), v_notif.order_id)
  ORDER BY submitted_at DESC
  LIMIT 1;

  IF FOUND AND v_existing_order.payment_method <> 'payhere' AND NOT (COALESCE(v_existing_order.admin_notes, '') LIKE '%[PAYHERE_METHOD]%') THEN
    RETURN jsonb_build_object('success', false, 'reason', 'NOT_A_PAYHERE_ORDER');
  END IF;

  IF FOUND AND v_existing_order.status = 'approved' THEN
    SELECT * INTO v_existing_student
    FROM public.students
    WHERE lower(COALESCE(username, '')) = lower(COALESCE(v_existing_order.assigned_username, ''))
       OR regexp_replace(COALESCE(whatsapp, ''), '\D', '', 'g') = regexp_replace(COALESCE(v_existing_order.whatsapp, ''), '\D', '', 'g')
    ORDER BY created_at DESC
    LIMIT 1;

    v_is_new_account := COALESCE(v_existing_order.is_new_account, false);

    RETURN jsonb_build_object(
      'success', true,
      'activated', true,
      'already_activated', true,
      'order_id', v_existing_order.id,
      'transaction_id', v_existing_order.transaction_id,
      'student_name', v_existing_order.full_name,
      'username', COALESCE(v_existing_order.assigned_username, v_existing_student.username),
      'whatsapp', v_existing_order.whatsapp,
      'email', v_existing_order.email,
      'package_tier', v_existing_order.package_tier,
      'amount', v_existing_order.amount,
      'original_amount', v_existing_order.original_amount,
      'discount_amount', v_existing_order.discount_amount,
      'promo_code', v_existing_order.promo_code,
      'package_valid_until', COALESCE(v_existing_student.package_valid_until, 'unlimited'),
      'paid_at', COALESCE(v_existing_order.approved_at, v_existing_order.submitted_at),
      'is_new_student', v_is_new_account,
      'initial_password', CASE WHEN v_is_new_account THEN v_existing_order.whatsapp ELSE NULL END
    );
  END IF;

  IF NULLIF(trim(COALESCE(p_intent_token, '')), '') IS NOT NULL THEN
    SELECT * INTO v_intent FROM public.payhere_checkout_intents WHERE intent_token = trim(p_intent_token) LIMIT 1;
  ELSIF NULLIF(COALESCE(v_notif.custom_1, ''), '') IS NOT NULL THEN
    SELECT * INTO v_intent FROM public.payhere_checkout_intents WHERE intent_token = trim(v_notif.custom_1) LIMIT 1;
  ELSIF NULLIF(COALESCE(v_notif.raw_payload->>'customer_phone', v_notif.raw_payload->>'customer_email', ''), '') IS NOT NULL THEN
    SELECT * INTO v_intent
    FROM public.payhere_checkout_intents
    WHERE status = 'pending' AND expires_at > NOW()
      AND (
        (NULLIF(v_notif.raw_payload->>'customer_email', '') IS NOT NULL AND lower(email) = lower(v_notif.raw_payload->>'customer_email'))
        OR (NULLIF(v_notif.raw_payload->>'customer_phone', '') IS NOT NULL AND regexp_replace(whatsapp, '\D', '', 'g') = regexp_replace(v_notif.raw_payload->>'customer_phone', '\D', '', 'g'))
      )
    ORDER BY created_at DESC
    LIMIT 1;
  END IF;

  v_pkg_tier := COALESCE(
    NULLIF(trim(COALESCE(p_package_tier, '')), ''),
    v_existing_order.package_tier,
    v_intent.package_tier,
    (
      SELECT l.package_tier FROM public.payhere_payment_links l
      WHERE l.is_active = true
        AND COALESCE(p_amount, v_notif.payhere_amount) IS NOT NULL
        AND ROUND(l.amount, 2) = ROUND(COALESCE(p_amount, v_notif.payhere_amount), 2)
      ORDER BY l.sort_order ASC LIMIT 1
    ),
    CASE
      WHEN ROUND(COALESCE(p_amount, v_notif.payhere_amount, 0), 2) = 1500.00 THEN 'silver'
      WHEN ROUND(COALESCE(p_amount, v_notif.payhere_amount, 0), 2) = 4500.00 THEN 'gold'
      WHEN ROUND(COALESCE(p_amount, v_notif.payhere_amount, 0), 2) = 6000.00 THEN 'premium'
      WHEN ROUND(COALESCE(p_amount, v_notif.payhere_amount, 0), 2) IN (5500.00, 5000.00, 4000.00, 3000.00) THEN 'video_course'
      ELSE NULL
    END
  );

  IF v_pkg_tier IS NULL OR v_pkg_tier NOT IN ('silver', 'gold', 'premium', 'video_course') THEN
    RETURN jsonb_build_object('success', false, 'reason', 'PACKAGE_TIER_UNKNOWN');
  END IF;

  v_full_name := COALESCE(NULLIF(trim(COALESCE(p_full_name, '')), ''), v_existing_order.full_name, v_intent.full_name, NULLIF(trim(COALESCE(v_notif.raw_payload->>'customer_name', '')), ''), 'EPS Student');
  v_whatsapp := COALESCE(NULLIF(trim(COALESCE(p_whatsapp, '')), ''), v_existing_order.whatsapp, v_intent.whatsapp, NULLIF(trim(COALESCE(v_notif.raw_payload->>'customer_phone', '')), ''));
  v_email := COALESCE(NULLIF(trim(COALESCE(p_email, '')), ''), v_existing_order.email, v_intent.email, NULLIF(trim(COALESCE(v_notif.raw_payload->>'customer_email', '')), ''), regexp_replace(COALESCE(v_whatsapp, 'student'), '\D', '', 'g') || '@epssrilanka.lk');
  v_nic := COALESCE(NULLIF(trim(COALESCE(p_nic, '')), ''), v_existing_order.nic, v_intent.nic);
  v_city := COALESCE(NULLIF(trim(COALESCE(p_city, '')), ''), v_existing_order.city, v_intent.city);
  v_amount := COALESCE(p_amount, v_notif.payhere_amount, v_existing_order.amount, v_intent.amount, 0);

  v_promo_code := COALESCE(v_existing_order.promo_code, v_intent.promo_code);
  v_publisher_id := COALESCE(v_existing_order.publisher_id, v_intent.publisher_id);
  v_original_amount := COALESCE(v_existing_order.original_amount, v_intent.original_amount, v_amount);
  v_discount_amount := COALESCE(v_existing_order.discount_amount, v_intent.discount_amount, 0);

  IF v_whatsapp IS NULL OR length(trim(v_whatsapp)) < 6 THEN
    RETURN jsonb_build_object('success', false, 'reason', 'STUDENT_DETAILS_MISSING');
  END IF;

  v_clean_wa := regexp_replace(v_whatsapp, '\D', '', 'g');

  SELECT * INTO v_existing_student
  FROM public.students
  WHERE (v_clean_wa <> '' AND regexp_replace(COALESCE(whatsapp, ''), '\D', '', 'g') = v_clean_wa)
     OR (v_nic IS NOT NULL AND lower(COALESCE(username, '')) = lower(v_nic))
     OR (v_email IS NOT NULL AND lower(COALESCE(email, '')) = lower(v_email))
  ORDER BY created_at DESC
  LIMIT 1;

  v_is_video := (v_pkg_tier = 'video_course');

  IF v_is_video THEN
    v_duration_days := -1;
  ELSE
    SELECT duration_days INTO v_duration_days FROM public.package_configs WHERE tier = v_pkg_tier LIMIT 1;
    IF v_duration_days IS NULL THEN
      v_duration_days := CASE v_pkg_tier WHEN 'silver' THEN 30 WHEN 'gold' THEN 180 ELSE -1 END;
    END IF;
  END IF;

  IF v_duration_days <= 0 OR v_duration_days = -1 THEN
    v_validity := 'unlimited';
  ELSE
    v_validity := to_char((NOW() AT TIME ZONE 'UTC') + (v_duration_days || ' days')::INTERVAL, 'YYYY-MM-DD');
  END IF;

  v_student_id := COALESCE(v_existing_student.id, 'user_' || replace(gen_random_uuid()::TEXT, '-', ''));
  v_username := COALESCE(NULLIF(v_existing_student.username, ''), NULLIF(v_nic, ''), v_whatsapp);

  IF v_existing_student.id IS NOT NULL THEN
    v_preserved_tier := COALESCE(NULLIF(v_existing_student.package_tier, ''), 'free');
    IF v_existing_student.package_valid_until IS NOT NULL AND v_existing_student.package_valid_until <> 'pending' THEN
      v_preserved_valid := v_existing_student.package_valid_until;
    END IF;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'students' AND column_name = 'video_package_active'
  ) INTO v_has_video_col;

  IF v_has_video_col THEN
    INSERT INTO public.students (
      id, name, email, whatsapp, role, package_tier, package_valid_until,
      video_package_active, username, daily_questions_solved_today, total_questions_solved, last_active_date
    )
    VALUES (
      v_student_id, v_full_name, v_email, v_whatsapp, 'student',
      CASE WHEN v_is_video THEN v_preserved_tier ELSE v_pkg_tier END,
      CASE WHEN v_is_video THEN v_preserved_valid ELSE v_validity END,
      CASE WHEN v_is_video THEN true ELSE COALESCE(v_existing_student.video_package_active, false) END,
      v_username, COALESCE(v_existing_student.daily_questions_solved_today, 0),
      COALESCE(v_existing_student.total_questions_solved, 0), to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD')
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name, email = EXCLUDED.email, whatsapp = EXCLUDED.whatsapp,
      package_tier = CASE WHEN v_is_video THEN public.students.package_tier ELSE EXCLUDED.package_tier END,
      package_valid_until = CASE WHEN v_is_video THEN public.students.package_valid_until ELSE EXCLUDED.package_valid_until END,
      video_package_active = CASE WHEN v_is_video THEN true ELSE public.students.video_package_active END,
      username = EXCLUDED.username;
  ELSE
    INSERT INTO public.students (
      id, name, email, whatsapp, role, package_tier, package_valid_until,
      username, daily_questions_solved_today, total_questions_solved, last_active_date
    )
    VALUES (
      v_student_id, v_full_name, v_email, v_whatsapp, 'student',
      CASE WHEN v_is_video THEN v_preserved_tier ELSE v_pkg_tier END,
      CASE WHEN v_is_video THEN v_preserved_valid ELSE v_validity END,
      v_username, COALESCE(v_existing_student.daily_questions_solved_today, 0),
      COALESCE(v_existing_student.total_questions_solved, 0), to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD')
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name, email = EXCLUDED.email, whatsapp = EXCLUDED.whatsapp,
      package_tier = CASE WHEN v_is_video THEN public.students.package_tier ELSE EXCLUDED.package_tier END,
      package_valid_until = CASE WHEN v_is_video THEN public.students.package_valid_until ELSE EXCLUDED.package_valid_until END,
      username = EXCLUDED.username;
  END IF;

  v_is_new_account := (
    v_existing_student.id IS NULL
    OR COALESCE(v_existing_student.package_valid_until, '') = 'pending'
  );

  IF v_is_new_account THEN
    PERFORM public.upsert_student_credentials(
      v_student_id, COALESCE(v_nic, ''), v_whatsapp, v_username, v_whatsapp
    );
  END IF;

  v_order_id := COALESCE(v_existing_order.id, 'ord_ph_' || replace(gen_random_uuid()::TEXT, '-', ''));

  IF v_existing_order.id IS NOT NULL THEN
    UPDATE public.payment_orders
    SET
      status = 'approved',
      payment_method = 'payhere',
      auto_activated = true,
      is_new_account = COALESCE(is_new_account, false) OR v_is_new_account,
      promo_code = COALESCE(promo_code, v_promo_code),
      publisher_id = COALESCE(publisher_id, v_publisher_id),
      original_amount = COALESCE(original_amount, v_original_amount),
      discount_amount = COALESCE(discount_amount, v_discount_amount),
      approved_at = NOW(),
      reviewed_at = NOW(),
      assigned_username = v_username,
      admin_notes = COALESCE(admin_notes, '') || ' [PAYHERE_METHOD][PAYHERE_AUTO_ACTIVATED]'
    WHERE id = v_existing_order.id;
  ELSE
    INSERT INTO public.payment_orders (
      id, full_name, whatsapp, email, nic, city,
      package_tier, amount, original_amount, discount_amount, promo_code, publisher_id,
      payment_method, transaction_id, status, auto_activated, is_new_account,
      submitted_at, approved_at, reviewed_at, assigned_username, admin_notes
    )
    VALUES (
      v_order_id, v_full_name, v_whatsapp, v_email, v_nic, v_city,
      v_pkg_tier, v_amount, v_original_amount, v_discount_amount, v_promo_code, v_publisher_id,
      'payhere', v_txn_id, 'approved', true, v_is_new_account,
      NOW(), NOW(), NOW(), v_username, '[PAYHERE_METHOD][PAYHERE_AUTO_ACTIVATED] Auto-activated via verified PayHere payment'
    );
  END IF;

  IF v_intent.intent_token IS NOT NULL THEN
    UPDATE public.payhere_checkout_intents
    SET status = 'activated', activated_order_id = v_order_id
    WHERE intent_token = v_intent.intent_token;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'activated', true,
    'order_id', v_order_id,
    'transaction_id', v_txn_id,
    'student_id', v_student_id,
    'student_name', v_full_name,
    'username', v_username,
    'whatsapp', v_whatsapp,
    'email', v_email,
    'amount', v_amount,
    'original_amount', v_original_amount,
    'discount_amount', v_discount_amount,
    'promo_code', v_promo_code,
    'package_tier', v_pkg_tier,
    'package_valid_until', CASE WHEN v_is_video THEN 'unlimited' ELSE v_validity END,
    'paid_at', NOW(),
    'is_new_student', v_is_new_account,
    'initial_password', CASE WHEN v_is_new_account THEN v_whatsapp ELSE NULL END
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- PART 8: Publisher Login, Dashboard, Withdrawals & Notifications RPCs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_publisher_login(
  p_email TEXT,
  p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_email TEXT := LOWER(regexp_replace(trim(COALESCE(p_email, '')), '\s+', '', 'g'));
  v_pass_raw TEXT := regexp_replace(trim(COALESCE(p_password, '')), '\s+', '', 'g');
  v_pass_upper TEXT := UPPER(v_pass_raw);
  v_pass_lower TEXT := LOWER(v_pass_raw);
  v_pub public.publishers%ROWTYPE;
  v_token TEXT;
  v_hash TEXT;
BEGIN
  IF v_email = '' OR v_pass_raw = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Please enter both your Email address and NIC password.');
  END IF;

  SELECT * INTO v_pub
  FROM public.publishers
  WHERE LOWER(regexp_replace(trim(email), '\s+', '', 'g')) = v_email
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'No active Content Creator account was found for that email.');
  END IF;

  IF COALESCE(v_pub.approval_status, 'approved') = 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Your Creator application is currently pending Admin approval.');
  END IF;

  IF COALESCE(v_pub.approval_status, 'approved') = 'rejected' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Your Creator application was declined. Please contact Support.');
  END IF;

  IF NOT v_pub.is_active THEN
    RETURN jsonb_build_object('success', false, 'error', 'Your Publisher account is currently inactive. Please contact Support.');
  END IF;

  IF NOT (
    (v_pub.nic_hash IS NOT NULL AND (
      crypt(v_pass_raw, v_pub.nic_hash) = v_pub.nic_hash
      OR crypt(v_pass_upper, v_pub.nic_hash) = v_pub.nic_hash
      OR crypt(v_pass_lower, v_pub.nic_hash) = v_pub.nic_hash
    ))
    OR UPPER(regexp_replace(trim(COALESCE(v_pub.nic_number, '')), '\s+', '', 'g')) = v_pass_upper
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid Email or NIC password. Please check your credentials and try again.');
  END IF;

  DELETE FROM public.publisher_sessions WHERE expires_at <= NOW();
  v_token := 'pubsess_' || replace(gen_random_uuid()::TEXT, '-', '') || '_' || encode(gen_random_bytes(16), 'hex');
  v_hash := encode(digest(v_token, 'sha256'), 'hex');

  INSERT INTO public.publisher_sessions (token_hash, publisher_id, expires_at)
  VALUES (v_hash, v_pub.id, NOW() + INTERVAL '72 hours');

  RETURN jsonb_build_object(
    'success', true,
    'token', v_token,
    'publisher_id', v_pub.id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_publisher_login(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_publisher_login(TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_publisher_dashboard(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pub_id TEXT;
  v_pub public.publishers%ROWTYPE;
  v_main_balance NUMERIC(12, 2);
  v_pending_balance NUMERIC(12, 2);
  v_completed_total NUMERIC(12, 2);
  v_this_month_earned NUMERIC(12, 2);
  v_sales JSONB;
  v_withdrawals JSONB;
  v_notifications JSONB;
BEGIN
  v_pub_id := public._assert_publisher_token(p_token);
  DELETE FROM public.publisher_notifications WHERE created_at < NOW() - INTERVAL '14 days';
  SELECT * INTO v_pub FROM public.publishers WHERE id = v_pub_id LIMIT 1;

  -- Main Available Balance: ONLY commissions not yet attached to any withdrawal request & not rejected
  SELECT COALESCE(SUM(c.commission_amount), 0) INTO v_main_balance
  FROM public.publisher_commissions c
  WHERE c.publisher_id = v_pub_id
    AND c.withdrawal_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM public.payment_orders o WHERE o.id = c.order_id AND o.status = 'rejected');

  -- Pending Withdrawal Balance: active withdrawal requests not yet completed
  SELECT COALESCE(SUM(amount), 0) INTO v_pending_balance
  FROM public.publisher_withdrawals
  WHERE publisher_id = v_pub_id AND status IN ('requested', 'accepted', 'checking', 'pending_bank');

  -- Completed Withdrawal Total: completed payouts (never re-enters main or pending balance)
  SELECT COALESCE(SUM(amount), 0) INTO v_completed_total
  FROM public.publisher_withdrawals
  WHERE publisher_id = v_pub_id AND status = 'completed';

  -- This calendar month earnings (Asia/Colombo), excluding any rejected orders
  SELECT COALESCE(SUM(c.commission_amount), 0) INTO v_this_month_earned
  FROM public.publisher_commissions c
  WHERE c.publisher_id = v_pub_id
    AND NOT EXISTS (SELECT 1 FROM public.payment_orders o WHERE o.id = c.order_id AND o.status = 'rejected')
    AND date_trunc('month', c.earned_at AT TIME ZONE 'Asia/Colombo') = date_trunc('month', NOW() AT TIME ZONE 'Asia/Colombo');

  -- Strictly return ONLY student_name & approved (never rejected!) orders for Publisher Dashboard
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'studentName', c.student_name,
      'packageTier', c.package_tier,
      'paymentMethod', c.payment_method,
      'originalAmount', c.original_amount,
      'discountAmount', c.discount_amount,
      'paidAmount', c.paid_amount,
      'payhereFeePercent', c.payhere_fee_percent,
      'payhereFeeAmount', c.payhere_fee_amount,
      'serviceFeeType', COALESCE(c.service_fee_type, 'fixed'),
      'serviceFeeValue', COALESCE(c.service_fee_value, 0),
      'serviceFeeAmount', COALESCE(c.service_fee_amount, 0),
      'transactionFeeType', COALESCE(c.transaction_fee_type, 'fixed'),
      'transactionFeeValue', COALESCE(c.transaction_fee_value, 0),
      'transactionFeeAmount', COALESCE(c.transaction_fee_amount, 0),
      'netAmount', c.net_amount,
      'commissionType', c.commission_type,
      'commissionValue', c.commission_value,
      'commissionAmount', c.commission_amount,
      'withdrawalId', c.withdrawal_id,
      'earnedAt', c.earned_at
    ) ORDER BY c.earned_at DESC
  ), '[]'::jsonb) INTO v_sales
  FROM public.publisher_commissions c
  WHERE c.publisher_id = v_pub_id
    AND NOT EXISTS (SELECT 1 FROM public.payment_orders o WHERE o.id = c.order_id AND o.status = 'rejected');

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', w.id,
      'publisherId', w.publisher_id,
      'amount', w.amount,
      'commissionsCount', w.commissions_count,
      'status', w.status,
      'bankName', w.bank_name,
      'bankBranch', w.bank_branch,
      'bankAccountHolder', w.bank_account_holder,
      'bankAccountNumber', w.bank_account_number,
      'bankReference', w.bank_reference,
      'adminNote', w.admin_note,
      'requestedAt', w.requested_at,
      'acceptedAt', w.accepted_at,
      'checkingAt', w.checking_at,
      'pendingBankAt', w.pending_bank_at,
      'completedAt', w.completed_at,
      'commissions', COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', c.id,
            'orderId', c.order_id,
            'studentName', c.student_name,
            'packageTier', c.package_tier,
            'paymentMethod', c.payment_method,
            'originalAmount', c.original_amount,
            'discountAmount', c.discount_amount,
            'paidAmount', c.paid_amount,
            'payhereFeePercent', c.payhere_fee_percent,
            'payhereFeeAmount', c.payhere_fee_amount,
            'serviceFeeType', COALESCE(c.service_fee_type, 'fixed'),
            'serviceFeeValue', COALESCE(c.service_fee_value, 0),
            'serviceFeeAmount', COALESCE(c.service_fee_amount, 0),
            'transactionFeeType', COALESCE(c.transaction_fee_type, 'fixed'),
            'transactionFeeValue', COALESCE(c.transaction_fee_value, 0),
            'transactionFeeAmount', COALESCE(c.transaction_fee_amount, 0),
            'netAmount', c.net_amount,
            'commissionType', c.commission_type,
            'commissionValue', c.commission_value,
            'commissionAmount', c.commission_amount,
            'earnedAt', c.earned_at
          ) ORDER BY c.earned_at ASC
        )
        FROM public.publisher_commissions c
        WHERE c.withdrawal_id = w.id
      ), '[]'::jsonb)
    ) ORDER BY w.requested_at DESC
  ), '[]'::jsonb) INTO v_withdrawals
  FROM public.publisher_withdrawals w
  WHERE w.publisher_id = v_pub_id;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', n.id,
      'withdrawalId', n.withdrawal_id,
      'statusStep', n.status_step,
      'title', n.title,
      'message', n.message,
      'isRead', n.is_read,
      'createdAt', n.created_at
    ) ORDER BY n.created_at DESC
  ), '[]'::jsonb) INTO v_notifications
  FROM public.publisher_notifications n
  WHERE n.publisher_id = v_pub_id
    AND n.created_at >= NOW() - INTERVAL '14 days';

  RETURN jsonb_build_object(
    'success', true,
    'publisher', jsonb_build_object(
      'id', v_pub.id,
      'fullName', v_pub.full_name,
      'dateOfBirth', v_pub.date_of_birth,
      'whatsapp', v_pub.whatsapp,
      'email', v_pub.email,
      'bankName', v_pub.bank_name,
      'bankBranch', v_pub.bank_branch,
      'bankAccountHolder', v_pub.bank_account_holder,
      'bankAccountNumber', v_pub.bank_account_number,
      'promoCode', v_pub.promo_code,
      'requestedPromoCode', COALESCE(v_pub.requested_promo_code, ''),
      'approvalStatus', COALESCE(v_pub.approval_status, 'approved'),
      'discountType', v_pub.discount_type,
      'discountValue', v_pub.discount_value,
      'commissionType', v_pub.commission_type,
      'commissionValue', v_pub.commission_value,
      'payhereFeePercent', v_pub.payhere_fee_percent,
      'serviceFeeType', COALESCE(v_pub.service_fee_type, 'fixed'),
      'serviceFeeValue', COALESCE(v_pub.service_fee_value, 0),
      'transactionFeeType', COALESCE(v_pub.transaction_fee_type, 'fixed'),
      'transactionFeeValue', COALESCE(v_pub.transaction_fee_value, 0),
      'commissionBase', v_pub.commission_base,
      'validFrom', v_pub.valid_from,
      'validUntil', v_pub.valid_until,
      'isLifetime', v_pub.is_lifetime,
      'allowedPackages', v_pub.allowed_packages,
      'channelUrl', v_pub.channel_url,
      'notes', COALESCE(v_pub.notes, ''),
      'isActive', v_pub.is_active,
      'createdAt', v_pub.created_at
    ),
    'balances', jsonb_build_object(
      'mainBalance', v_main_balance,
      'pendingBalance', v_pending_balance,
      'completedTotal', v_completed_total,
      'thisMonthEarned', v_this_month_earned,
      'totalReferrals', jsonb_array_length(v_sales)
    ),
    'sales', v_sales,
    'withdrawals', v_withdrawals,
    'notifications', v_notifications
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_publisher_dashboard(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_publisher_dashboard(TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.request_publisher_withdrawal(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pub_id TEXT;
  v_pub public.publishers%ROWTYPE;
  v_total NUMERIC(12, 2);
  v_cnt INTEGER;
  v_wd_id TEXT;
BEGIN
  v_pub_id := public._assert_publisher_token(p_token);
  SELECT * INTO v_pub FROM public.publishers WHERE id = v_pub_id LIMIT 1;

  IF NULLIF(trim(COALESCE(v_pub.bank_account_number, '')), '') IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Bank account details are required before requesting a withdrawal. Please contact Admin.');
  END IF;

  -- Lock unpaid commissions cleanly inside transaction
  SELECT COALESCE(SUM(commission_amount), 0), COUNT(*)
  INTO v_total, v_cnt
  FROM public.publisher_commissions
  WHERE publisher_id = v_pub_id AND withdrawal_id IS NULL;

  IF v_total IS NULL OR v_total <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'No available Main Balance to withdraw.');
  END IF;

  v_wd_id := 'wd_' || to_char(NOW(), 'YYYYMMDDHH24MISS') || '_' || substring(replace(gen_random_uuid()::TEXT, '-', ''), 1, 6);

  INSERT INTO public.publisher_withdrawals (
    id, publisher_id, amount, commissions_count, status,
    bank_name, bank_branch, bank_account_holder, bank_account_number, requested_at
  )
  VALUES (
    v_wd_id, v_pub_id, v_total, v_cnt, 'requested',
    v_pub.bank_name, v_pub.bank_branch, v_pub.bank_account_holder, v_pub.bank_account_number, NOW()
  );

  -- Attach ONLY currently unwithdrawn commissions -> Main Balance drops immediately to 0!
  UPDATE public.publisher_commissions
  SET withdrawal_id = v_wd_id
  WHERE publisher_id = v_pub_id AND withdrawal_id IS NULL;

  INSERT INTO public.publisher_notifications (
    id, publisher_id, withdrawal_id, status_step, title, message
  )
  VALUES (
    'pnot_' || replace(gen_random_uuid()::TEXT, '-', ''),
    v_pub_id,
    v_wd_id,
    'requested',
    'Withdrawal Request Submitted',
    'Your withdrawal request for LKR ' || trim(to_char(v_total, 'FM999,999,990.00')) || ' has been submitted to Admin. Your Main Balance is now LKR 0.00 and moved to Pending Payout.'
  );

  RETURN jsonb_build_object(
    'success', true,
    'withdrawal_id', v_wd_id,
    'amount', v_total,
    'commissions_count', v_cnt
  );
END;
$$;

REVOKE ALL ON FUNCTION public.request_publisher_withdrawal(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_publisher_withdrawal(TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mark_publisher_notifications_read(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pub_id TEXT;
BEGIN
  v_pub_id := public._assert_publisher_token(p_token);
  DELETE FROM public.publisher_notifications WHERE created_at < NOW() - INTERVAL '14 days';
  UPDATE public.publisher_notifications SET is_read = true WHERE publisher_id = v_pub_id AND is_read = false;
  RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_cleanup_old_publisher_notifications()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  DELETE FROM public.publisher_notifications WHERE created_at < NOW() - INTERVAL '14 days';
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_publisher_notifications_auto_expire_14d ON public.publisher_notifications;
CREATE TRIGGER trg_publisher_notifications_auto_expire_14d
  AFTER INSERT ON public.publisher_notifications
  FOR EACH STATEMENT EXECUTE FUNCTION public.trg_cleanup_old_publisher_notifications();

REVOKE ALL ON FUNCTION public.mark_publisher_notifications_read(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_publisher_notifications_read(TEXT) TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- PART 8B: Public Creator Self-Registration RPC (/publisher/register)
-- Saves with approval_status = 'pending' & is_active = false until Admin approves
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_pending_publisher(
  p_full_name TEXT,
  p_date_of_birth TEXT DEFAULT '',
  p_nic_number TEXT DEFAULT '',
  p_whatsapp TEXT DEFAULT '',
  p_email TEXT DEFAULT '',
  p_bank_name TEXT DEFAULT '',
  p_bank_branch TEXT DEFAULT '',
  p_bank_account_holder TEXT DEFAULT '',
  p_bank_account_number TEXT DEFAULT '',
  p_channel_url TEXT DEFAULT '',
  p_requested_promo_code TEXT DEFAULT '',
  p_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_email TEXT := LOWER(trim(COALESCE(p_email, '')));
  v_nic TEXT := UPPER(trim(COALESCE(p_nic_number, '')));
  v_wa TEXT := trim(COALESCE(p_whatsapp, ''));
  v_name TEXT := trim(COALESCE(p_full_name, ''));
  v_req_code TEXT := UPPER(regexp_replace(trim(COALESCE(p_requested_promo_code, '')), '\s+', '', 'g'));
  v_existing public.publishers%ROWTYPE;
  v_id TEXT;
  v_placeholder_code TEXT;
BEGIN
  IF v_name = '' OR v_wa = '' OR v_email = '' OR v_nic = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'කරුණාකර නම, NIC අංකය, WhatsApp අංකය සහ Email ලිපිනය සම්පූර්ණ කරන්න.');
  END IF;

  SELECT * INTO v_existing FROM public.publishers WHERE LOWER(trim(email)) = v_email LIMIT 1;
  IF FOUND THEN
    IF COALESCE(v_existing.approval_status, 'approved') = 'pending' THEN
      RETURN jsonb_build_object('success', false, 'error', 'මෙම Email ලිපිනයෙන් දැනටමත් අයදුම්පතක් යොමු කර ඇති අතර Admin අනුමැතිය බලාපොරොත්තුවෙන් පවතී.');
    END IF;
    RETURN jsonb_build_object('success', false, 'error', 'මෙම Email ලිපිනය දැනටමත් ලියාපදිංචි කර ඇත.');
  END IF;

  v_id := 'pub_' || replace(gen_random_uuid()::TEXT, '-', '');
  v_placeholder_code := 'PENDING_' || UPPER(substring(replace(v_id, 'pub_', '') from 1 for 10));

  INSERT INTO public.publishers (
    id, full_name, date_of_birth, nic_number, nic_hash, whatsapp, email,
    bank_name, bank_branch, bank_account_holder, bank_account_number,
    promo_code, requested_promo_code, discount_type, discount_value,
    commission_type, commission_value, payhere_fee_percent, commission_base,
    valid_from, valid_until, is_lifetime, allowed_packages,
    channel_url, notes, approval_status, is_active, updated_at
  )
  VALUES (
    v_id,
    v_name,
    COALESCE(trim(p_date_of_birth), ''),
    v_nic,
    crypt(v_nic, gen_salt('bf')),
    v_wa,
    v_email,
    COALESCE(trim(p_bank_name), ''),
    COALESCE(trim(p_bank_branch), ''),
    COALESCE(trim(p_bank_account_holder), ''),
    COALESCE(trim(p_bank_account_number), ''),
    v_placeholder_code,
    v_req_code,
    'percentage',
    10,
    'percentage',
    10,
    4,
    'net_after_gateway',
    NOW(),
    NULL,
    true,
    ARRAY['silver', 'gold', 'premium', 'video_course'],
    COALESCE(trim(p_channel_url), ''),
    COALESCE(trim(p_notes), ''),
    'pending',
    false,
    NOW()
  );

  RETURN jsonb_build_object(
    'success', true,
    'id', v_id,
    'requested_promo_code', v_req_code
  );
END;
$$;

REVOKE ALL ON FUNCTION public.register_pending_publisher(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_pending_publisher(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- PART 9: Admin-Only Publisher & Withdrawal Workflow RPCs (No Secondary Unlock)
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.admin_upsert_publisher(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC, TEXT, BOOLEAN, TIMESTAMPTZ, TEXT[], TEXT, TEXT, BOOLEAN);
DROP FUNCTION IF EXISTS public.admin_upsert_publisher(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC, TEXT, BOOLEAN, TIMESTAMPTZ, TEXT[], TEXT, TEXT, BOOLEAN, TEXT);
DROP FUNCTION IF EXISTS public.admin_upsert_publisher(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC, TEXT, NUMERIC, TEXT, NUMERIC, TEXT, BOOLEAN, TIMESTAMPTZ, TEXT[], TEXT, TEXT, BOOLEAN, TEXT);
DROP FUNCTION IF EXISTS public.admin_approve_pending_publisher(TEXT, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC, TEXT, BOOLEAN, TIMESTAMPTZ, TEXT[], TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_approve_pending_publisher(TEXT, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC, TEXT, NUMERIC, TEXT, NUMERIC, TEXT, BOOLEAN, TIMESTAMPTZ, TEXT[], TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_delete_publisher(TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_list_publishers_and_withdrawals(TEXT);
DROP FUNCTION IF EXISTS public.admin_update_withdrawal_status(TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.admin_upsert_publisher(
  p_admin_username TEXT DEFAULT 'admin',
  p_id TEXT DEFAULT NULL,
  p_full_name TEXT DEFAULT '',
  p_date_of_birth TEXT DEFAULT '',
  p_nic_number TEXT DEFAULT '',
  p_whatsapp TEXT DEFAULT '',
  p_email TEXT DEFAULT '',
  p_bank_name TEXT DEFAULT '',
  p_bank_branch TEXT DEFAULT '',
  p_bank_account_holder TEXT DEFAULT '',
  p_bank_account_number TEXT DEFAULT '',
  p_promo_code TEXT DEFAULT '',
  p_discount_type TEXT DEFAULT 'percentage',
  p_discount_value NUMERIC DEFAULT 10,
  p_commission_type TEXT DEFAULT 'percentage',
  p_commission_value NUMERIC DEFAULT 10,
  p_payhere_fee_percent NUMERIC DEFAULT 4,
  p_service_fee_type TEXT DEFAULT 'fixed',
  p_service_fee_value NUMERIC DEFAULT 0,
  p_transaction_fee_type TEXT DEFAULT 'fixed',
  p_transaction_fee_value NUMERIC DEFAULT 0,
  p_commission_base TEXT DEFAULT 'net_after_gateway',
  p_is_lifetime BOOLEAN DEFAULT true,
  p_valid_until TIMESTAMPTZ DEFAULT NULL,
  p_allowed_packages TEXT[] DEFAULT ARRAY['silver', 'gold', 'premium', 'video_course'],
  p_channel_url TEXT DEFAULT '',
  p_notes TEXT DEFAULT '',
  p_is_active BOOLEAN DEFAULT true,
  p_approval_status TEXT DEFAULT 'approved'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin TEXT;
  v_id TEXT := COALESCE(NULLIF(trim(COALESCE(p_id, '')), ''), 'pub_' || replace(gen_random_uuid()::TEXT, '-', ''));
  v_code TEXT := UPPER(regexp_replace(trim(COALESCE(p_promo_code, '')), '\s+', '', 'g'));
  v_email TEXT := LOWER(trim(COALESCE(p_email, '')));
  v_nic TEXT := UPPER(trim(COALESCE(p_nic_number, '')));
  v_status TEXT := CASE WHEN lower(trim(COALESCE(p_approval_status, 'approved'))) IN ('pending', 'approved', 'rejected') THEN lower(trim(p_approval_status)) ELSE 'approved' END;
  v_svc_type TEXT := CASE WHEN lower(trim(COALESCE(p_service_fee_type, 'fixed'))) = 'percentage' THEN 'percentage' ELSE 'fixed' END;
  v_tx_type TEXT := CASE WHEN lower(trim(COALESCE(p_transaction_fee_type, 'fixed'))) = 'percentage' THEN 'percentage' ELSE 'fixed' END;
  v_existing public.publishers%ROWTYPE;
BEGIN
  v_admin := public._assert_valid_admin_actor(p_admin_username);

  IF v_code = '' OR length(v_code) < 3 OR v_code LIKE 'PENDING\_%' ESCAPE '\' THEN
    RETURN jsonb_build_object('success', false, 'error', 'වලංගු Promo Code එකක් ඇතුළත් කරන්න (අවම අක්ෂර 3ක්).');
  END IF;

  IF v_email = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'කන්ටෙන්ට් ක්‍රියේටර්ගේ Email ලිපිනය අත්‍යවශ්‍යයි (Username ලෙස භාවිතා වේ).');
  END IF;

  IF trim(COALESCE(p_full_name, '')) = '' OR trim(COALESCE(p_whatsapp, '')) = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'නම සහ WhatsApp අංකය ඇතුළත් කරන්න.');
  END IF;

  SELECT * INTO v_existing FROM public.publishers WHERE id = v_id LIMIT 1;
  IF NOT FOUND AND v_nic = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'NIC අංකය අත්‍යවශ්‍යයි (Password ලෙස භාවිතා වේ).');
  END IF;

  IF EXISTS (SELECT 1 FROM public.publishers WHERE UPPER(trim(promo_code)) = v_code AND id <> v_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'මෙම Promo Code (' || v_code || ') දැනටමත් වෙනත් කන්ටෙන්ට් ක්‍රියේටර් කෙනෙකුට භාවිතා වේ!');
  END IF;

  IF EXISTS (SELECT 1 FROM public.publishers WHERE LOWER(trim(email)) = v_email AND id <> v_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'මෙම Email ලිපිනය දැනටමත් වෙනත් Publisher ගිණුමකට භාවිතා වේ!');
  END IF;

  INSERT INTO public.publishers (
    id, full_name, date_of_birth, nic_number, nic_hash, whatsapp, email,
    bank_name, bank_branch, bank_account_holder, bank_account_number,
    promo_code, discount_type, discount_value, commission_type, commission_value,
    payhere_fee_percent, service_fee_type, service_fee_value, transaction_fee_type, transaction_fee_value,
    commission_base, valid_from, valid_until, is_lifetime,
    allowed_packages, channel_url, notes, approval_status, is_active, updated_at
  )
  VALUES (
    v_id,
    trim(p_full_name),
    COALESCE(trim(p_date_of_birth), ''),
    COALESCE(NULLIF(v_nic, ''), v_existing.nic_number),
    crypt(COALESCE(NULLIF(v_nic, ''), v_existing.nic_number), gen_salt('bf')),
    trim(p_whatsapp),
    v_email,
    COALESCE(trim(p_bank_name), ''),
    COALESCE(trim(p_bank_branch), ''),
    COALESCE(trim(p_bank_account_holder), ''),
    COALESCE(trim(p_bank_account_number), ''),
    v_code,
    COALESCE(NULLIF(p_discount_type, ''), 'percentage'),
    COALESCE(p_discount_value, 10),
    COALESCE(NULLIF(p_commission_type, ''), 'percentage'),
    COALESCE(p_commission_value, 10),
    COALESCE(p_payhere_fee_percent, 4),
    v_svc_type,
    GREATEST(0, COALESCE(p_service_fee_value, 0)),
    v_tx_type,
    GREATEST(0, COALESCE(p_transaction_fee_value, 0)),
    COALESCE(NULLIF(p_commission_base, ''), 'net_after_gateway'),
    NOW(),
    CASE WHEN COALESCE(p_is_lifetime, true) THEN NULL ELSE p_valid_until END,
    COALESCE(p_is_lifetime, true),
    COALESCE(p_allowed_packages, ARRAY['silver', 'gold', 'premium', 'video_course']),
    COALESCE(trim(p_channel_url), ''),
    COALESCE(trim(p_notes), ''),
    v_status,
    COALESCE(p_is_active, true),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    date_of_birth = EXCLUDED.date_of_birth,
    nic_number = EXCLUDED.nic_number,
    nic_hash = CASE WHEN NULLIF(v_nic, '') IS NOT NULL THEN crypt(v_nic, gen_salt('bf')) ELSE public.publishers.nic_hash END,
    whatsapp = EXCLUDED.whatsapp,
    email = EXCLUDED.email,
    bank_name = EXCLUDED.bank_name,
    bank_branch = EXCLUDED.bank_branch,
    bank_account_holder = EXCLUDED.bank_account_holder,
    bank_account_number = EXCLUDED.bank_account_number,
    promo_code = EXCLUDED.promo_code,
    discount_type = EXCLUDED.discount_type,
    discount_value = EXCLUDED.discount_value,
    commission_type = EXCLUDED.commission_type,
    commission_value = EXCLUDED.commission_value,
    payhere_fee_percent = EXCLUDED.payhere_fee_percent,
    service_fee_type = EXCLUDED.service_fee_type,
    service_fee_value = EXCLUDED.service_fee_value,
    transaction_fee_type = EXCLUDED.transaction_fee_type,
    transaction_fee_value = EXCLUDED.transaction_fee_value,
    commission_base = EXCLUDED.commission_base,
    valid_until = EXCLUDED.valid_until,
    is_lifetime = EXCLUDED.is_lifetime,
    allowed_packages = EXCLUDED.allowed_packages,
    channel_url = EXCLUDED.channel_url,
    notes = EXCLUDED.notes,
    approval_status = EXCLUDED.approval_status,
    is_active = EXCLUDED.is_active,
    updated_at = NOW();

  RETURN jsonb_build_object('success', true, 'id', v_id, 'promo_code', v_code, 'updated_by', v_admin);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_publisher(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC, TEXT, NUMERIC, TEXT, NUMERIC, TEXT, BOOLEAN, TIMESTAMPTZ, TEXT[], TEXT, TEXT, BOOLEAN, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_upsert_publisher(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC, TEXT, NUMERIC, TEXT, NUMERIC, TEXT, BOOLEAN, TIMESTAMPTZ, TEXT[], TEXT, TEXT, BOOLEAN, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_approve_pending_publisher(
  p_publisher_id TEXT,
  p_promo_code TEXT,
  p_discount_type TEXT DEFAULT 'percentage',
  p_discount_value NUMERIC DEFAULT 10,
  p_commission_type TEXT DEFAULT 'percentage',
  p_commission_value NUMERIC DEFAULT 10,
  p_payhere_fee_percent NUMERIC DEFAULT 4,
  p_service_fee_type TEXT DEFAULT 'fixed',
  p_service_fee_value NUMERIC DEFAULT 0,
  p_transaction_fee_type TEXT DEFAULT 'fixed',
  p_transaction_fee_value NUMERIC DEFAULT 0,
  p_commission_base TEXT DEFAULT 'net_after_gateway',
  p_is_lifetime BOOLEAN DEFAULT true,
  p_valid_until TIMESTAMPTZ DEFAULT NULL,
  p_allowed_packages TEXT[] DEFAULT ARRAY['silver', 'gold', 'premium', 'video_course'],
  p_notes TEXT DEFAULT NULL,
  p_admin_username TEXT DEFAULT 'admin'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin TEXT;
  v_pub public.publishers%ROWTYPE;
  v_code TEXT := UPPER(regexp_replace(trim(COALESCE(p_promo_code, '')), '\s+', '', 'g'));
  v_svc_type TEXT := CASE WHEN lower(trim(COALESCE(p_service_fee_type, 'fixed'))) = 'percentage' THEN 'percentage' ELSE 'fixed' END;
  v_tx_type TEXT := CASE WHEN lower(trim(COALESCE(p_transaction_fee_type, 'fixed'))) = 'percentage' THEN 'percentage' ELSE 'fixed' END;
BEGIN
  v_admin := public._assert_valid_admin_actor(p_admin_username);

  IF v_code = '' OR length(v_code) < 3 OR v_code LIKE 'PENDING\_%' ESCAPE '\' THEN
    RETURN jsonb_build_object('success', false, 'error', 'වලංගු අනන්‍ය Promo Code එකක් ඇතුළත් කරන්න (අවම අක්ෂර 3ක්).');
  END IF;

  SELECT * INTO v_pub FROM public.publishers WHERE id = trim(p_publisher_id) LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Pending Creator ගිණුම හමු නොවීය.');
  END IF;

  IF EXISTS (SELECT 1 FROM public.publishers WHERE UPPER(trim(promo_code)) = v_code AND id <> v_pub.id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'මෙම Promo Code (' || v_code || ') දැනටමත් වෙනත් Creator කෙනෙකුට භාවිතා වේ!');
  END IF;

  UPDATE public.publishers
  SET
    promo_code = v_code,
    discount_type = COALESCE(NULLIF(p_discount_type, ''), 'percentage'),
    discount_value = COALESCE(p_discount_value, 10),
    commission_type = COALESCE(NULLIF(p_commission_type, ''), 'percentage'),
    commission_value = COALESCE(p_commission_value, 10),
    payhere_fee_percent = COALESCE(p_payhere_fee_percent, 4),
    service_fee_type = v_svc_type,
    service_fee_value = GREATEST(0, COALESCE(p_service_fee_value, 0)),
    transaction_fee_type = v_tx_type,
    transaction_fee_value = GREATEST(0, COALESCE(p_transaction_fee_value, 0)),
    commission_base = COALESCE(NULLIF(p_commission_base, ''), 'net_after_gateway'),
    is_lifetime = COALESCE(p_is_lifetime, true),
    valid_until = CASE WHEN COALESCE(p_is_lifetime, true) THEN NULL ELSE p_valid_until END,
    allowed_packages = COALESCE(p_allowed_packages, ARRAY['silver', 'gold', 'premium', 'video_course']),
    notes = COALESCE(NULLIF(trim(COALESCE(p_notes, '')), ''), notes),
    approval_status = 'approved',
    is_active = true,
    updated_at = NOW()
  WHERE id = v_pub.id;

  INSERT INTO public.publisher_notifications (
    id, publisher_id, withdrawal_id, status_step, title, message
  )
  VALUES (
    'pnot_' || replace(gen_random_uuid()::TEXT, '-', ''),
    v_pub.id,
    NULL,
    'account_approved',
    'Your Content Creator Account Has Been Approved!',
    'Your unique Promo Code ' || v_code || ' is now active. Start sharing your referral link and earning commissions!'
  );

  RETURN jsonb_build_object('success', true, 'id', v_pub.id, 'promo_code', v_code, 'approved_by', v_admin);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_approve_pending_publisher(TEXT, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC, TEXT, NUMERIC, TEXT, NUMERIC, TEXT, BOOLEAN, TIMESTAMPTZ, TEXT[], TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_approve_pending_publisher(TEXT, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC, TEXT, NUMERIC, TEXT, NUMERIC, TEXT, BOOLEAN, TIMESTAMPTZ, TEXT[], TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_reject_pending_publisher(
  p_publisher_id TEXT,
  p_reason TEXT DEFAULT '',
  p_admin_username TEXT DEFAULT 'admin'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin TEXT;
BEGIN
  v_admin := public._assert_valid_admin_actor(p_admin_username);
  UPDATE public.publishers
  SET
    approval_status = 'rejected',
    is_active = false,
    rejected_at = COALESCE(rejected_at, NOW()),
    notes = COALESCE(NULLIF(trim(COALESCE(p_reason, '')), ''), notes),
    updated_at = NOW()
  WHERE id = trim(p_publisher_id);
  RETURN jsonb_build_object('success', true, 'rejected_by', v_admin);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_reject_pending_publisher(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_reject_pending_publisher(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_delete_publisher(
  p_publisher_id TEXT,
  p_admin_username TEXT DEFAULT 'admin'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin TEXT;
BEGIN
  v_admin := public._assert_valid_admin_actor(p_admin_username);
  DELETE FROM public.publishers WHERE id = trim(p_publisher_id);
  RETURN jsonb_build_object('success', true, 'deleted_by', v_admin);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_publisher(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_publisher(TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_list_publishers_and_withdrawals(
  p_admin_username TEXT DEFAULT 'admin'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin TEXT;
  v_publishers JSONB;
  v_withdrawals JSONB;
BEGIN
  v_admin := public._assert_valid_admin_actor(p_admin_username);

  -- Auto-purge expired 3-day viewed slips and 7-day rejected records
  PERFORM public.cleanup_expired_payment_slips();

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'fullName', p.full_name,
      'dateOfBirth', p.date_of_birth,
      'nicNumber', p.nic_number,
      'whatsapp', p.whatsapp,
      'email', p.email,
      'bankName', p.bank_name,
      'bankBranch', p.bank_branch,
      'bankAccountHolder', p.bank_account_holder,
      'bankAccountNumber', p.bank_account_number,
      'promoCode', p.promo_code,
      'requestedPromoCode', COALESCE(p.requested_promo_code, ''),
      'approvalStatus', COALESCE(p.approval_status, 'approved'),
      'rejectedAt', p.rejected_at,
      'discountType', p.discount_type,
      'discountValue', p.discount_value,
      'commissionType', p.commission_type,
      'commissionValue', p.commission_value,
      'payhereFeePercent', p.payhere_fee_percent,
      'serviceFeeType', COALESCE(p.service_fee_type, 'fixed'),
      'serviceFeeValue', COALESCE(p.service_fee_value, 0),
      'transactionFeeType', COALESCE(p.transaction_fee_type, 'fixed'),
      'transactionFeeValue', COALESCE(p.transaction_fee_value, 0),
      'commissionBase', p.commission_base,
      'validFrom', p.valid_from,
      'validUntil', p.valid_until,
      'isLifetime', p.is_lifetime,
      'allowedPackages', p.allowed_packages,
      'channelUrl', p.channel_url,
      'notes', p.notes,
      'isActive', p.is_active,
      'createdAt', p.created_at,
      'mainBalance', COALESCE((SELECT SUM(c.commission_amount) FROM public.publisher_commissions c WHERE c.publisher_id = p.id AND c.withdrawal_id IS NULL), 0),
      'pendingBalance', COALESCE((SELECT SUM(w.amount) FROM public.publisher_withdrawals w WHERE w.publisher_id = p.id AND w.status IN ('requested', 'accepted', 'checking', 'pending_bank')), 0),
      'completedTotal', COALESCE((SELECT SUM(w.amount) FROM public.publisher_withdrawals w WHERE w.publisher_id = p.id AND w.status = 'completed'), 0),
      'totalReferrals', COALESCE((SELECT COUNT(*) FROM public.publisher_commissions c WHERE c.publisher_id = p.id), 0)
    ) ORDER BY p.created_at DESC
  ), '[]'::jsonb) INTO v_publishers
  FROM public.publishers p;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', w.id,
      'publisherId', w.publisher_id,
      'publisherName', p.full_name,
      'publisherEmail', p.email,
      'publisherWhatsapp', p.whatsapp,
      'promoCode', p.promo_code,
      'amount', w.amount,
      'commissionsCount', w.commissions_count,
      'status', w.status,
      'bankName', COALESCE(NULLIF(w.bank_name, ''), p.bank_name),
      'bankBranch', COALESCE(NULLIF(w.bank_branch, ''), p.bank_branch),
      'bankAccountHolder', COALESCE(NULLIF(w.bank_account_holder, ''), p.bank_account_holder),
      'bankAccountNumber', COALESCE(NULLIF(w.bank_account_number, ''), p.bank_account_number),
      'bankReference', w.bank_reference,
      'adminNote', w.admin_note,
      'requestedAt', w.requested_at,
      'acceptedAt', w.accepted_at,
      'checkingAt', w.checking_at,
      'pendingBankAt', w.pending_bank_at,
      'completedAt', w.completed_at,
      'updatedByAdmin', w.updated_by_admin,
      'commissions', COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', c.id,
            'orderId', c.order_id,
            'studentName', c.student_name,
            'studentUsername', COALESCE(c.student_username, ''),
            'packageTier', c.package_tier,
            'paymentMethod', c.payment_method,
            'originalAmount', c.original_amount,
            'discountAmount', c.discount_amount,
            'paidAmount', c.paid_amount,
            'payhereFeePercent', c.payhere_fee_percent,
            'payhereFeeAmount', c.payhere_fee_amount,
            'serviceFeeType', COALESCE(c.service_fee_type, 'fixed'),
            'serviceFeeValue', COALESCE(c.service_fee_value, 0),
            'serviceFeeAmount', COALESCE(c.service_fee_amount, 0),
            'transactionFeeType', COALESCE(c.transaction_fee_type, 'fixed'),
            'transactionFeeValue', COALESCE(c.transaction_fee_value, 0),
            'transactionFeeAmount', COALESCE(c.transaction_fee_amount, 0),
            'netAmount', c.net_amount,
            'commissionType', c.commission_type,
            'commissionValue', c.commission_value,
            'commissionAmount', c.commission_amount,
            'earnedAt', c.earned_at
          ) ORDER BY c.earned_at ASC
        )
        FROM public.publisher_commissions c
        WHERE c.withdrawal_id = w.id
      ), '[]'::jsonb)
    ) ORDER BY w.requested_at DESC
  ), '[]'::jsonb) INTO v_withdrawals
  FROM public.publisher_withdrawals w
  JOIN public.publishers p ON p.id = w.publisher_id;

  RETURN jsonb_build_object(
    'success', true,
    'publishers', v_publishers,
    'withdrawals', v_withdrawals,
    'loaded_by', v_admin
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_publishers_and_withdrawals(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_publishers_and_withdrawals(TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_update_withdrawal_status(
  p_withdrawal_id TEXT,
  p_status TEXT,
  p_bank_reference TEXT DEFAULT NULL,
  p_admin_note TEXT DEFAULT NULL,
  p_admin_username TEXT DEFAULT 'admin'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin TEXT;
  v_wd public.publisher_withdrawals%ROWTYPE;
  v_next TEXT := lower(trim(COALESCE(p_status, '')));
  v_title TEXT;
  v_msg TEXT;
BEGIN
  v_admin := public._assert_valid_admin_actor(p_admin_username);

  IF v_next NOT IN ('accepted', 'checking', 'pending_bank', 'completed') THEN
    RETURN jsonb_build_object('success', false, 'error', 'වලංගු නොවන Withdrawal තත්ත්වයකි.');
  END IF;

  SELECT * INTO v_wd FROM public.publisher_withdrawals WHERE id = trim(p_withdrawal_id) LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Withdrawal ඉල්ලීම හමු නොවීය.');
  END IF;

  -- Strict guarantee: completed withdrawals can NEVER be reverted back to main/pending balances
  IF v_wd.status = 'completed' AND v_next <> 'completed' THEN
    RETURN jsonb_build_object('success', false, 'error', 'දැනටමත් ගෙවා අවසන් කළ Withdrawal එකක් ආපසු හැරවිය නොහැක.');
  END IF;

  UPDATE public.publisher_withdrawals
  SET
    status = v_next,
    bank_reference = COALESCE(NULLIF(trim(COALESCE(p_bank_reference, '')), ''), bank_reference),
    admin_note = COALESCE(NULLIF(trim(COALESCE(p_admin_note, '')), ''), admin_note),
    accepted_at = CASE WHEN v_next IN ('accepted', 'checking', 'pending_bank', 'completed') THEN COALESCE(accepted_at, NOW()) ELSE accepted_at END,
    checking_at = CASE WHEN v_next IN ('checking', 'pending_bank', 'completed') THEN COALESCE(checking_at, NOW()) ELSE checking_at END,
    pending_bank_at = CASE WHEN v_next IN ('pending_bank', 'completed') THEN COALESCE(pending_bank_at, NOW()) ELSE pending_bank_at END,
    completed_at = CASE WHEN v_next = 'completed' THEN COALESCE(completed_at, NOW()) ELSE completed_at END,
    updated_by_admin = v_admin
  WHERE id = v_wd.id;

  IF v_next = 'accepted' THEN
    v_title := 'Withdrawal Request Accepted by Admin';
    v_msg := 'Your withdrawal request for LKR ' || trim(to_char(v_wd.amount, 'FM999,999,990.00')) || ' has been accepted for processing.';
  ELSIF v_next = 'checking' THEN
    v_title := 'Payout Account Verification in Progress';
    v_msg := 'Admin is currently verifying promo code enrollments totaling LKR ' || trim(to_char(v_wd.amount, 'FM999,999,990.00')) || '.';
  ELSIF v_next = 'pending_bank' THEN
    v_title := 'Pending Bank Transfer Settlement';
    v_msg := 'LKR ' || trim(to_char(v_wd.amount, 'FM999,999,990.00')) || ' has been queued for bank transfer to your ' || v_wd.bank_name || ' (' || v_wd.bank_account_number || ') account.';
  ELSE
    v_title := 'Payout Completed!';
    v_msg := 'LKR ' || trim(to_char(v_wd.amount, 'FM999,999,990.00')) || ' has been paid to your bank account. Download your official Pay Sheet PDF from the Withdrawals tab.';
  END IF;

  INSERT INTO public.publisher_notifications (
    id, publisher_id, withdrawal_id, status_step, title, message
  )
  VALUES (
    'pnot_' || replace(gen_random_uuid()::TEXT, '-', ''),
    v_wd.publisher_id,
    v_wd.id,
    v_next,
    v_title,
    v_msg
  );

  RETURN jsonb_build_object('success', true, 'id', v_wd.id, 'publisher_id', v_wd.publisher_id, 'status', v_next);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_withdrawal_status(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_withdrawal_status(TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- PART 10: Publisher Live Chat Tables, Non-PII Realtime Signals & Secure RPCs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.publisher_chat_sessions (
  id TEXT PRIMARY KEY,
  publisher_id TEXT REFERENCES public.publishers(id) ON DELETE SET NULL,
  chat_token_hash TEXT NOT NULL,
  publisher_name TEXT NOT NULL,
  publisher_email TEXT NOT NULL,
  publisher_whatsapp TEXT DEFAULT '',
  promo_code TEXT DEFAULT '',
  is_approved_publisher BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  unread_for_admin INTEGER NOT NULL DEFAULT 0,
  unread_for_publisher INTEGER NOT NULL DEFAULT 0,
  last_message_text TEXT DEFAULT '',
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_publisher_chat_sessions_updated
  ON public.publisher_chat_sessions (status, last_message_at DESC);

CREATE TABLE IF NOT EXISTS public.publisher_chat_messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES public.publisher_chat_sessions(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('publisher', 'admin')),
  sender_name TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  attachment_name TEXT DEFAULT NULL,
  attachment_type TEXT DEFAULT NULL,
  attachment_data TEXT DEFAULT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ DEFAULT NULL
);

CREATE INDEX IF NOT EXISTS idx_publisher_chat_messages_session
  ON public.publisher_chat_messages (session_id, created_at ASC);

ALTER TABLE public.publisher_chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publisher_chat_messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.publisher_chat_sessions FROM anon, authenticated, PUBLIC;
REVOKE ALL ON public.publisher_chat_messages FROM anon, authenticated, PUBLIC;

-- Non-PII realtime signal table so chat updates broadcast without exposing chat transcripts to anon
CREATE TABLE IF NOT EXISTS public.publisher_chat_signals (
  session_id TEXT PRIMARY KEY,
  version_ts TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_sender TEXT NOT NULL DEFAULT 'publisher'
);

ALTER TABLE public.publisher_chat_signals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public read publisher_chat_signals" ON public.publisher_chat_signals;
CREATE POLICY "Allow public read publisher_chat_signals"
  ON public.publisher_chat_signals
  FOR SELECT
  USING (true);

ALTER TABLE public.publisher_chat_signals REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'publisher_chat_signals'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.publisher_chat_signals;
  END IF;
EXCEPTION WHEN undefined_object THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION public._touch_publisher_chat_signal(p_session_id TEXT, p_sender TEXT DEFAULT 'publisher')
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NULLIF(trim(COALESCE(p_session_id, '')), '') IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO public.publisher_chat_signals (session_id, version_ts, last_sender)
  VALUES (trim(p_session_id), NOW(), COALESCE(NULLIF(trim(p_sender), ''), 'publisher'))
  ON CONFLICT (session_id) DO UPDATE SET
    version_ts = NOW(),
    last_sender = EXCLUDED.last_sender;
END;
$$;

CREATE OR REPLACE FUNCTION public._assert_publisher_chat_access(
  p_session_id TEXT,
  p_publisher_token TEXT DEFAULT NULL,
  p_chat_token TEXT DEFAULT NULL
)
RETURNS public.publisher_chat_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_session public.publisher_chat_sessions%ROWTYPE;
  v_pub_id TEXT := NULL;
  v_chat_hash TEXT := NULL;
BEGIN
  SELECT * INTO v_session FROM public.publisher_chat_sessions WHERE id = trim(COALESCE(p_session_id, '')) LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'CHAT_SESSION_NOT_FOUND';
  END IF;

  IF NULLIF(trim(COALESCE(p_publisher_token, '')), '') IS NOT NULL THEN
    BEGIN
      v_pub_id := public._assert_publisher_token(p_publisher_token);
    EXCEPTION WHEN others THEN
      v_pub_id := NULL;
    END;
  END IF;

  IF v_pub_id IS NOT NULL AND v_session.publisher_id = v_pub_id THEN
    RETURN v_session;
  END IF;

  IF NULLIF(trim(COALESCE(p_chat_token, '')), '') IS NOT NULL THEN
    v_chat_hash := encode(digest(trim(p_chat_token), 'sha256'), 'hex');
    IF v_session.chat_token_hash = v_chat_hash THEN
      RETURN v_session;
    END IF;
  END IF;

  RAISE EXCEPTION 'CHAT_SESSION_UNAUTHORIZED';
END;
$$;

DROP FUNCTION IF EXISTS public.open_publisher_chat_session(TEXT, TEXT, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.open_publisher_chat_session(
  p_publisher_token TEXT DEFAULT NULL,
  p_name TEXT DEFAULT '',
  p_email TEXT DEFAULT '',
  p_whatsapp TEXT DEFAULT '',
  p_existing_chat_token TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pub_id TEXT := NULL;
  v_pub public.publishers%ROWTYPE;
  v_session public.publisher_chat_sessions%ROWTYPE;
  v_raw_chat_token TEXT := NULL;
  v_chat_hash TEXT := NULL;
  v_messages JSONB;
  v_name TEXT := trim(COALESCE(p_name, ''));
  v_email TEXT := LOWER(trim(COALESCE(p_email, '')));
  v_wa TEXT := trim(COALESCE(p_whatsapp, ''));
BEGIN
  IF NULLIF(trim(COALESCE(p_publisher_token, '')), '') IS NOT NULL THEN
    v_pub_id := public._assert_publisher_token(p_publisher_token);
    SELECT * INTO v_pub FROM public.publishers WHERE id = v_pub_id LIMIT 1;

    SELECT * INTO v_session
    FROM public.publisher_chat_sessions
    WHERE publisher_id = v_pub_id AND status = 'active'
    ORDER BY last_message_at DESC
    LIMIT 1;

    IF NOT FOUND AND NULLIF(trim(COALESCE(p_existing_chat_token, '')), '') IS NOT NULL THEN
      v_chat_hash := encode(digest(trim(p_existing_chat_token), 'sha256'), 'hex');
      SELECT * INTO v_session
      FROM public.publisher_chat_sessions
      WHERE chat_token_hash = v_chat_hash AND status = 'active' AND publisher_id IS NULL
      ORDER BY last_message_at DESC
      LIMIT 1;

      IF FOUND THEN
        v_raw_chat_token := trim(p_existing_chat_token);
        UPDATE public.publisher_chat_sessions
        SET
          publisher_id = v_pub.id,
          publisher_name = v_pub.full_name,
          publisher_email = v_pub.email,
          publisher_whatsapp = v_pub.whatsapp,
          promo_code = COALESCE(v_pub.promo_code, ''),
          is_approved_publisher = true,
          updated_at = NOW()
        WHERE id = v_session.id
        RETURNING * INTO v_session;
      END IF;
    END IF;

    IF v_session.id IS NULL THEN
      v_raw_chat_token := 'pubchat_' || replace(gen_random_uuid()::TEXT, '-', '') || encode(gen_random_bytes(8), 'hex');
      v_chat_hash := encode(digest(v_raw_chat_token, 'sha256'), 'hex');

      INSERT INTO public.publisher_chat_sessions (
        id, publisher_id, chat_token_hash, publisher_name, publisher_email,
        publisher_whatsapp, promo_code, is_approved_publisher, status
      )
      VALUES (
        'pcs_' || replace(gen_random_uuid()::TEXT, '-', ''),
        v_pub.id, v_chat_hash, v_pub.full_name, v_pub.email,
        v_pub.whatsapp, COALESCE(v_pub.promo_code, ''), true, 'active'
      )
      RETURNING * INTO v_session;
    ELSE
      UPDATE public.publisher_chat_sessions
      SET
        publisher_name = v_pub.full_name,
        publisher_email = v_pub.email,
        publisher_whatsapp = v_pub.whatsapp,
        promo_code = COALESCE(v_pub.promo_code, ''),
        is_approved_publisher = true,
        updated_at = NOW()
      WHERE id = v_session.id
      RETURNING * INTO v_session;
    END IF;
  ELSE
    IF NULLIF(trim(COALESCE(p_existing_chat_token, '')), '') IS NOT NULL THEN
      v_chat_hash := encode(digest(trim(p_existing_chat_token), 'sha256'), 'hex');
      SELECT * INTO v_session
      FROM public.publisher_chat_sessions
      WHERE chat_token_hash = v_chat_hash AND status = 'active'
      ORDER BY last_message_at DESC
      LIMIT 1;
      IF FOUND THEN
        v_raw_chat_token := trim(p_existing_chat_token);
      END IF;
    END IF;

    IF v_session.id IS NULL THEN
      IF v_name = '' THEN
        v_name := 'Partner Visitor #' || UPPER(substring(replace(gen_random_uuid()::TEXT, '-', ''), 1, 5));
      END IF;
      v_raw_chat_token := 'pubchat_' || replace(gen_random_uuid()::TEXT, '-', '') || encode(gen_random_bytes(8), 'hex');
      v_chat_hash := encode(digest(v_raw_chat_token, 'sha256'), 'hex');

      INSERT INTO public.publisher_chat_sessions (
        id, publisher_id, chat_token_hash, publisher_name, publisher_email,
        publisher_whatsapp, promo_code, is_approved_publisher, status
      )
      VALUES (
        'pcs_' || replace(gen_random_uuid()::TEXT, '-', ''),
        NULL, v_chat_hash, v_name, v_email,
        v_wa, '', false, 'active'
      )
      RETURNING * INTO v_session;
    END IF;
  END IF;

  PERFORM public._touch_publisher_chat_signal(v_session.id, 'session_open');

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', m.id,
      'sessionId', m.session_id,
      'senderRole', m.sender_role,
      'senderName', m.sender_name,
      'message', m.message,
      'attachmentName', m.attachment_name,
      'attachmentType', m.attachment_type,
      'attachmentData', m.attachment_data,
      'isRead', m.is_read,
      'createdAt', m.created_at,
      'readAt', m.read_at
    ) ORDER BY m.created_at ASC
  ), '[]'::jsonb) INTO v_messages
  FROM public.publisher_chat_messages m
  WHERE m.session_id = v_session.id;

  RETURN jsonb_build_object(
    'success', true,
    'chatToken', v_raw_chat_token,
    'session', jsonb_build_object(
      'id', v_session.id,
      'publisherId', v_session.publisher_id,
      'publisherName', v_session.publisher_name,
      'publisherEmail', v_session.publisher_email,
      'publisherWhatsapp', v_session.publisher_whatsapp,
      'promoCode', v_session.promo_code,
      'isApprovedPublisher', v_session.is_approved_publisher,
      'status', v_session.status,
      'unreadForAdmin', v_session.unread_for_admin,
      'unreadForPublisher', v_session.unread_for_publisher,
      'lastMessageText', v_session.last_message_text,
      'lastMessageAt', v_session.last_message_at,
      'createdAt', v_session.created_at
    ),
    'messages', v_messages
  );
END;
$$;

REVOKE ALL ON FUNCTION public.open_publisher_chat_session(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.open_publisher_chat_session(TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_publisher_chat_snapshot(
  p_session_id TEXT,
  p_publisher_token TEXT DEFAULT NULL,
  p_chat_token TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_session public.publisher_chat_sessions%ROWTYPE;
  v_messages JSONB;
BEGIN
  v_session := public._assert_publisher_chat_access(p_session_id, p_publisher_token, p_chat_token);

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', m.id,
      'sessionId', m.session_id,
      'senderRole', m.sender_role,
      'senderName', m.sender_name,
      'message', m.message,
      'attachmentName', m.attachment_name,
      'attachmentType', m.attachment_type,
      'attachmentData', m.attachment_data,
      'isRead', m.is_read,
      'createdAt', m.created_at,
      'readAt', m.read_at
    ) ORDER BY m.created_at ASC
  ), '[]'::jsonb) INTO v_messages
  FROM public.publisher_chat_messages m
  WHERE m.session_id = v_session.id;

  RETURN jsonb_build_object(
    'success', true,
    'session', jsonb_build_object(
      'id', v_session.id,
      'publisherId', v_session.publisher_id,
      'publisherName', v_session.publisher_name,
      'publisherEmail', v_session.publisher_email,
      'publisherWhatsapp', v_session.publisher_whatsapp,
      'promoCode', v_session.promo_code,
      'isApprovedPublisher', v_session.is_approved_publisher,
      'status', v_session.status,
      'unreadForAdmin', v_session.unread_for_admin,
      'unreadForPublisher', v_session.unread_for_publisher,
      'lastMessageText', v_session.last_message_text,
      'lastMessageAt', v_session.last_message_at,
      'createdAt', v_session.created_at
    ),
    'messages', v_messages
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_publisher_chat_snapshot(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_publisher_chat_snapshot(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.send_publisher_chat_message(
  p_session_id TEXT,
  p_message TEXT,
  p_attachment_name TEXT DEFAULT NULL,
  p_attachment_type TEXT DEFAULT NULL,
  p_attachment_data TEXT DEFAULT NULL,
  p_publisher_token TEXT DEFAULT NULL,
  p_chat_token TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_session public.publisher_chat_sessions%ROWTYPE;
  v_msg_id TEXT := 'pcm_' || replace(gen_random_uuid()::TEXT, '-', '');
  v_clean_msg TEXT := trim(COALESCE(p_message, ''));
  v_preview TEXT;
BEGIN
  v_session := public._assert_publisher_chat_access(p_session_id, p_publisher_token, p_chat_token);

  IF v_session.status <> 'active' THEN
    RETURN jsonb_build_object('success', false, 'error', 'This support chat session has ended.');
  END IF;

  IF v_clean_msg = '' AND NULLIF(trim(COALESCE(p_attachment_data, '')), '') IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Message cannot be empty.');
  END IF;

  INSERT INTO public.publisher_chat_messages (
    id, session_id, sender_role, sender_name, message,
    attachment_name, attachment_type, attachment_data, is_read
  )
  VALUES (
    v_msg_id, v_session.id, 'publisher', v_session.publisher_name, v_clean_msg,
    NULLIF(trim(COALESCE(p_attachment_name, '')), ''),
    NULLIF(trim(COALESCE(p_attachment_type, '')), ''),
    NULLIF(trim(COALESCE(p_attachment_data, '')), ''),
    false
  );

  v_preview := COALESCE(NULLIF(v_clean_msg, ''), '[Attachment] ' || COALESCE(p_attachment_name, 'File'));
  UPDATE public.publisher_chat_sessions
  SET
    unread_for_admin = unread_for_admin + 1,
    last_message_text = left(v_preview, 180),
    last_message_at = NOW(),
    updated_at = NOW()
  WHERE id = v_session.id;

  PERFORM public._touch_publisher_chat_signal(v_session.id, 'publisher');

  RETURN jsonb_build_object('success', true, 'id', v_msg_id);
END;
$$;

REVOKE ALL ON FUNCTION public.send_publisher_chat_message(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.send_publisher_chat_message(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mark_publisher_chat_read(
  p_session_id TEXT,
  p_publisher_token TEXT DEFAULT NULL,
  p_chat_token TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_session public.publisher_chat_sessions%ROWTYPE;
BEGIN
  v_session := public._assert_publisher_chat_access(p_session_id, p_publisher_token, p_chat_token);

  UPDATE public.publisher_chat_messages
  SET is_read = true, read_at = COALESCE(read_at, NOW())
  WHERE session_id = v_session.id AND sender_role = 'admin' AND is_read = false;

  UPDATE public.publisher_chat_sessions
  SET unread_for_publisher = 0, updated_at = NOW()
  WHERE id = v_session.id;

  PERFORM public._touch_publisher_chat_signal(v_session.id, 'publisher_read');
  RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.mark_publisher_chat_read(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_publisher_chat_read(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

DROP FUNCTION IF EXISTS public.admin_list_publisher_chats(TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_list_publisher_chats(
  p_admin_username TEXT DEFAULT 'admin',
  p_session_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin TEXT;
  v_sessions JSONB;
  v_messages JSONB := '[]'::jsonb;
  v_total_unread INTEGER := 0;
BEGIN
  v_admin := public._assert_valid_admin_actor(p_admin_username);

  SELECT COALESCE(SUM(unread_for_admin), 0) INTO v_total_unread
  FROM public.publisher_chat_sessions
  WHERE status = 'active';

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', s.id,
      'publisherId', s.publisher_id,
      'publisherName', s.publisher_name,
      'publisherEmail', s.publisher_email,
      'publisherWhatsapp', s.publisher_whatsapp,
      'promoCode', s.promo_code,
      'isApprovedPublisher', s.is_approved_publisher,
      'status', s.status,
      'unreadForAdmin', s.unread_for_admin,
      'unreadForPublisher', s.unread_for_publisher,
      'lastMessageText', s.last_message_text,
      'lastMessageAt', s.last_message_at,
      'createdAt', s.created_at,
      'publisherDetails', CASE WHEN p.id IS NULL THEN NULL ELSE jsonb_build_object(
        'id', p.id,
        'fullName', p.full_name,
        'dateOfBirth', p.date_of_birth,
        'whatsapp', p.whatsapp,
        'email', p.email,
        'bankName', p.bank_name,
        'bankBranch', p.bank_branch,
        'bankAccountHolder', p.bank_account_holder,
        'bankAccountNumber', p.bank_account_number,
        'promoCode', p.promo_code,
        'requestedPromoCode', COALESCE(p.requested_promo_code, ''),
        'approvalStatus', COALESCE(p.approval_status, 'approved'),
        'discountType', p.discount_type,
        'discountValue', p.discount_value,
        'commissionType', p.commission_type,
        'commissionValue', p.commission_value,
        'payhereFeePercent', p.payhere_fee_percent,
        'serviceFeeType', COALESCE(p.service_fee_type, 'fixed'),
        'serviceFeeValue', COALESCE(p.service_fee_value, 0),
        'transactionFeeType', COALESCE(p.transaction_fee_type, 'fixed'),
        'transactionFeeValue', COALESCE(p.transaction_fee_value, 0),
        'commissionBase', p.commission_base,
        'isLifetime', p.is_lifetime,
        'validUntil', p.valid_until,
        'allowedPackages', p.allowed_packages,
        'channelUrl', COALESCE(p.channel_url, ''),
        'notes', COALESCE(p.notes, ''),
        'isActive', p.is_active,
        'createdAt', p.created_at,
        'mainBalance', COALESCE((SELECT SUM(c.commission_amount) FROM public.publisher_commissions c WHERE c.publisher_id = p.id AND c.withdrawal_id IS NULL), 0),
        'pendingBalance', COALESCE((SELECT SUM(w.amount) FROM public.publisher_withdrawals w WHERE w.publisher_id = p.id AND w.status IN ('requested', 'accepted', 'checking', 'pending_bank')), 0),
        'completedTotal', COALESCE((SELECT SUM(w.amount) FROM public.publisher_withdrawals w WHERE w.publisher_id = p.id AND w.status = 'completed'), 0),
        'totalReferrals', COALESCE((SELECT COUNT(*) FROM public.publisher_commissions c WHERE c.publisher_id = p.id), 0)
      ) END
    ) ORDER BY (CASE WHEN s.status = 'active' THEN 0 ELSE 1 END), s.last_message_at DESC
  ), '[]'::jsonb) INTO v_sessions
  FROM public.publisher_chat_sessions s
  LEFT JOIN public.publishers p
    ON p.id = s.publisher_id
    OR (s.publisher_id IS NULL AND NULLIF(trim(COALESCE(s.publisher_email, '')), '') IS NOT NULL AND LOWER(trim(p.email)) = LOWER(trim(s.publisher_email)));

  IF NULLIF(trim(COALESCE(p_session_id, '')), '') IS NOT NULL THEN
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'id', m.id,
        'sessionId', m.session_id,
        'senderRole', m.sender_role,
        'senderName', m.sender_name,
        'message', m.message,
        'attachmentName', m.attachment_name,
        'attachmentType', m.attachment_type,
        'attachmentData', m.attachment_data,
        'isRead', m.is_read,
        'createdAt', m.created_at,
        'readAt', m.read_at
      ) ORDER BY m.created_at ASC
    ), '[]'::jsonb) INTO v_messages
    FROM public.publisher_chat_messages m
    WHERE m.session_id = trim(p_session_id);
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'sessions', v_sessions,
    'messages', v_messages,
    'totalUnread', v_total_unread,
    'loaded_by', v_admin
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_publisher_chats(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_publisher_chats(TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_send_publisher_chat_reply(
  p_session_id TEXT,
  p_message TEXT,
  p_attachment_name TEXT DEFAULT NULL,
  p_attachment_type TEXT DEFAULT NULL,
  p_attachment_data TEXT DEFAULT NULL,
  p_admin_username TEXT DEFAULT 'admin'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin TEXT;
  v_session public.publisher_chat_sessions%ROWTYPE;
  v_msg_id TEXT := 'pcm_' || replace(gen_random_uuid()::TEXT, '-', '');
  v_clean_msg TEXT := trim(COALESCE(p_message, ''));
  v_preview TEXT;
BEGIN
  v_admin := public._assert_valid_admin_actor(p_admin_username);
  SELECT * INTO v_session FROM public.publisher_chat_sessions WHERE id = trim(COALESCE(p_session_id, '')) LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Chat session not found.');
  END IF;

  IF v_clean_msg = '' AND NULLIF(trim(COALESCE(p_attachment_data, '')), '') IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Reply message cannot be empty.');
  END IF;

  INSERT INTO public.publisher_chat_messages (
    id, session_id, sender_role, sender_name, message,
    attachment_name, attachment_type, attachment_data, is_read
  )
  VALUES (
    v_msg_id, v_session.id, 'admin', 'EPS Partner Support (' || v_admin || ')', v_clean_msg,
    NULLIF(trim(COALESCE(p_attachment_name, '')), ''),
    NULLIF(trim(COALESCE(p_attachment_type, '')), ''),
    NULLIF(trim(COALESCE(p_attachment_data, '')), ''),
    false
  );

  v_preview := COALESCE(NULLIF(v_clean_msg, ''), '[Attachment] ' || COALESCE(p_attachment_name, 'File'));
  UPDATE public.publisher_chat_sessions
  SET
    unread_for_publisher = unread_for_publisher + 1,
    unread_for_admin = 0,
    last_message_text = left(v_preview, 180),
    last_message_at = NOW(),
    updated_at = NOW()
  WHERE id = v_session.id;

  PERFORM public._touch_publisher_chat_signal(v_session.id, 'admin');
  IF v_session.publisher_id IS NOT NULL THEN
    PERFORM public._touch_publisher_live_signal(v_session.publisher_id, 'chat_reply');
  END IF;

  RETURN jsonb_build_object('success', true, 'id', v_msg_id);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_send_publisher_chat_reply(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_send_publisher_chat_reply(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_mark_publisher_chat_read(
  p_session_id TEXT,
  p_admin_username TEXT DEFAULT 'admin'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin TEXT;
BEGIN
  v_admin := public._assert_valid_admin_actor(p_admin_username);

  UPDATE public.publisher_chat_messages
  SET is_read = true, read_at = COALESCE(read_at, NOW())
  WHERE session_id = trim(COALESCE(p_session_id, '')) AND sender_role = 'publisher' AND is_read = false;

  UPDATE public.publisher_chat_sessions
  SET unread_for_admin = 0, updated_at = NOW()
  WHERE id = trim(COALESCE(p_session_id, ''));

  PERFORM public._touch_publisher_chat_signal(trim(COALESCE(p_session_id, '')), 'admin_read');
  RETURN jsonb_build_object('success', true, 'marked_by', v_admin);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_mark_publisher_chat_read(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_mark_publisher_chat_read(TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_end_publisher_chat_session(
  p_session_id TEXT,
  p_admin_username TEXT DEFAULT 'admin'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin TEXT;
  v_pub_id TEXT;
BEGIN
  v_admin := public._assert_valid_admin_actor(p_admin_username);
  UPDATE public.publisher_chat_sessions
  SET status = 'ended', updated_at = NOW()
  WHERE id = trim(COALESCE(p_session_id, ''))
  RETURNING publisher_id INTO v_pub_id;

  PERFORM public._touch_publisher_chat_signal(trim(COALESCE(p_session_id, '')), 'session_ended');
  IF v_pub_id IS NOT NULL THEN
    PERFORM public._touch_publisher_live_signal(v_pub_id, 'chat_ended');
  END IF;

  RETURN jsonb_build_object('success', true, 'ended_by', v_admin);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_end_publisher_chat_session(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_end_publisher_chat_session(TEXT, TEXT) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';


