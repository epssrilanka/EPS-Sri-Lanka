-- ============================================================================
-- EPS Sri Lanka (EPSSL) — PayHere Payment Links & 100% Admin-Locked Security SQL
-- Run this complete script in your Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- 1. Normalized Payment Configuration Tables
CREATE TABLE IF NOT EXISTS public.payhere_payment_links (
  id TEXT PRIMARY KEY,
  package_tier TEXT NOT NULL CHECK (package_tier IN ('silver', 'gold', 'premium', 'video_course')),
  title TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  payhere_url TEXT NOT NULL CHECK (payhere_url ~* '^https://([a-z0-9-]+\.)?payhere\.lk/'),
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.bank_accounts (
  id TEXT PRIMARY KEY,
  bank_name TEXT NOT NULL,
  account_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  branch TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '',
  qr_code_url TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_qr_methods (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  merchant_name TEXT,
  qr_code_url TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. PayHere Server-to-Server Notify URL Audit Table
CREATE TABLE IF NOT EXISTS public.payhere_notifications (
  id TEXT PRIMARY KEY,
  merchant_id TEXT,
  order_id TEXT NOT NULL,
  payment_id TEXT,
  payhere_amount NUMERIC(12, 2),
  payhere_currency TEXT,
  status_code INTEGER,
  status_message TEXT,
  method TEXT,
  md5sig_verified BOOLEAN NOT NULL DEFAULT false,
  custom_1 TEXT,
  custom_2 TEXT,
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payhere_notifications_order_id
  ON public.payhere_notifications (order_id, received_at DESC);

-- 3. Short-Lived Cryptographic Admin Session Tokens (Hashed SHA-256)
CREATE TABLE IF NOT EXISTS public.admin_payment_sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  admin_username TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Allow 'payhere' in payment_orders.payment_method, 'video_course' in package_tier, and add auto_activated flag
DO $$
DECLARE
  c_name TEXT;
BEGIN
  ALTER TABLE public.payment_orders
    ADD COLUMN IF NOT EXISTS auto_activated BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS is_new_account BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS credentials_sent_at TIMESTAMPTZ DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS credentials_sent_by TEXT DEFAULT NULL;

  FOR c_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.payment_orders'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%payment_method%'
        OR pg_get_constraintdef(oid) ILIKE '%package_tier%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.payment_orders DROP CONSTRAINT IF EXISTS %I', c_name);
  END LOOP;

  ALTER TABLE public.payment_orders
    ADD CONSTRAINT payment_orders_payment_method_check
    CHECK (payment_method IN ('bank', 'qr', 'payhere'));

  ALTER TABLE public.payment_orders
    ADD CONSTRAINT payment_orders_package_tier_check
    CHECK (package_tier IN ('free', 'silver', 'gold', 'premium', 'video_course'));
EXCEPTION WHEN undefined_table THEN
  NULL;
END $$;

-- 4B. Pending PayHere Checkout Intents (Server-Matched for PayHere Auto-Activation)
CREATE TABLE IF NOT EXISTS public.payhere_checkout_intents (
  intent_token TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  email TEXT,
  nic TEXT,
  city TEXT,
  package_tier TEXT NOT NULL CHECK (package_tier IN ('silver', 'gold', 'premium', 'video_course')),
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  link_id TEXT,
  link_title TEXT,
  pay_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'activated', 'expired')),
  activated_order_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours')
);

CREATE INDEX IF NOT EXISTS idx_payhere_intents_lookup
  ON public.payhere_checkout_intents (whatsapp, email, status, created_at DESC);

-- 5. Enable Row Level Security & Revoke ALL Direct Write Privileges from Public/Anon/Authenticated
ALTER TABLE public.payhere_payment_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_qr_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payhere_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_payment_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payhere_checkout_intents ENABLE ROW LEVEL SECURITY;

-- Drop any legacy permissive policies on payment tables
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'payhere_payment_links',
        'bank_accounts',
        'payment_qr_methods',
        'bank_settings',
        'payhere_notifications',
        'admin_payment_sessions',
        'payhere_checkout_intents'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

-- Hard revoke direct table mutations from anon & authenticated roles
REVOKE ALL ON public.admin_payment_sessions FROM anon, authenticated, PUBLIC;
REVOKE ALL ON public.payhere_notifications FROM anon, authenticated, PUBLIC;
REVOKE ALL ON public.payhere_checkout_intents FROM anon, authenticated, PUBLIC;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payhere_payment_links FROM anon, authenticated, PUBLIC;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.bank_accounts FROM anon, authenticated, PUBLIC;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payment_qr_methods FROM anon, authenticated, PUBLIC;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.bank_settings FROM anon, authenticated, PUBLIC;

-- Read-only SELECT access for checkout & UI display (ONLY Admin RPCs can write!)
GRANT SELECT ON public.payhere_payment_links TO anon, authenticated;
GRANT SELECT ON public.bank_accounts TO anon, authenticated;
GRANT SELECT ON public.payment_qr_methods TO anon, authenticated;
GRANT SELECT ON public.bank_settings TO anon, authenticated;

CREATE POLICY "Public read payhere links"
  ON public.payhere_payment_links FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read bank accounts"
  ON public.bank_accounts FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read payment qr methods"
  ON public.payment_qr_methods FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read bank settings"
  ON public.bank_settings FOR SELECT
  TO anon, authenticated
  USING (true);

-- 6. Tamper-Protection Trigger on notification_ads for Payment Config Mirror Rows
CREATE OR REPLACE FUNCTION public.protect_payment_config_store_rows()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_id TEXT;
BEGIN
  target_id := COALESCE(NEW.id, OLD.id);
  IF target_id IN ('eps_bank_accounts_store', 'eps_payment_qr_store', 'eps_payhere_links_store') THEN
    IF current_setting('app.admin_payment_ctx', true) IS DISTINCT FROM 'verified_admin' THEN
      RAISE EXCEPTION 'Unauthorized: Payment configurations can only be modified or deleted by a verified Admin.';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_payment_config_store_rows ON public.notification_ads;
CREATE TRIGGER trg_protect_payment_config_store_rows
  BEFORE INSERT OR UPDATE OR DELETE ON public.notification_ads
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_payment_config_store_rows();

-- 7. Admin Session Creation & Internal Token Assertion (Zero Client Secrets)
CREATE OR REPLACE FUNCTION public.admin_create_payment_session(
  p_username TEXT,
  p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth JSONB;
  v_raw_token TEXT;
  v_token_hash TEXT;
  v_expires_at TIMESTAMPTZ := NOW() + INTERVAL '8 hours';
BEGIN
  v_auth := public.verify_admin_login(p_username, p_password);
  IF v_auth IS NULL OR COALESCE((v_auth->>'success')::BOOLEAN, false) IS NOT TRUE THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid administrator credentials');
  END IF;

  DELETE FROM public.admin_payment_sessions WHERE expires_at <= NOW();

  v_raw_token := replace(gen_random_uuid()::TEXT || gen_random_uuid()::TEXT, '-', '');
  v_token_hash := encode(sha256(convert_to(v_raw_token, 'UTF8')), 'hex');

  INSERT INTO public.admin_payment_sessions (token_hash, admin_id, admin_username, expires_at)
  VALUES (
    v_token_hash,
    COALESCE(v_auth->'user'->>'id', 'admin'),
    COALESCE(v_auth->'user'->>'username', p_username),
    v_expires_at
  );

  RETURN jsonb_build_object(
    'success', true,
    'token', v_raw_token,
    'expires_at', v_expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_create_payment_session(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_create_payment_session(TEXT, TEXT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public._assert_admin_payment_token(p_token TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hash TEXT;
  v_username TEXT;
BEGIN
  IF p_token IS NULL OR length(trim(p_token)) < 16 THEN
    RAISE EXCEPTION 'ADMIN_SESSION_REQUIRED: Missing or invalid admin verification token.';
  END IF;

  v_hash := encode(sha256(convert_to(trim(p_token), 'UTF8')), 'hex');

  SELECT admin_username INTO v_username
  FROM public.admin_payment_sessions
  WHERE token_hash = v_hash
    AND expires_at > NOW();

  IF v_username IS NULL THEN
    RAISE EXCEPTION 'ADMIN_SESSION_REQUIRED: Admin verification session expired or invalid.';
  END IF;

  UPDATE public.admin_payment_sessions
  SET expires_at = NOW() + INTERVAL '8 hours'
  WHERE token_hash = v_hash;

  RETURN v_username;
END;
$$;

REVOKE ALL ON FUNCTION public._assert_admin_payment_token(TEXT) FROM anon, authenticated, PUBLIC;

-- Token verification helper for server API proxies (/api/payhere/merchant-api)
CREATE OR REPLACE FUNCTION public.verify_admin_payment_token(p_admin_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_username TEXT;
BEGIN
  v_username := public._assert_admin_payment_token(p_admin_token);
  RETURN jsonb_build_object('valid', true, 'admin_username', v_username);
EXCEPTION WHEN others THEN
  RETURN jsonb_build_object('valid', false);
END;
$$;

REVOKE ALL ON FUNCTION public.verify_admin_payment_token(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_admin_payment_token(TEXT) TO anon, authenticated, service_role;

-- 8. Admin-Only PayHere Payment Link Upsert & Delete RPCs
CREATE OR REPLACE FUNCTION public.admin_upsert_payhere_link(
  p_admin_token TEXT,
  p_id TEXT,
  p_package_tier TEXT,
  p_title TEXT,
  p_amount NUMERIC,
  p_payhere_url TEXT,
  p_description TEXT DEFAULT NULL,
  p_is_active BOOLEAN DEFAULT true,
  p_sort_order INTEGER DEFAULT 1
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT;
  v_id TEXT;
  v_url TEXT;
  v_row public.payhere_payment_links%ROWTYPE;
BEGIN
  v_admin := public._assert_admin_payment_token(p_admin_token);
  PERFORM set_config('app.admin_payment_ctx', 'verified_admin', true);

  IF p_package_tier NOT IN ('silver', 'gold', 'premium', 'video_course') THEN
    RAISE EXCEPTION 'Invalid package tier: %', p_package_tier;
  END IF;

  IF p_title IS NULL OR length(trim(p_title)) = 0 THEN
    RAISE EXCEPTION 'Title is required';
  END IF;

  v_url := trim(COALESCE(p_payhere_url, ''));
  -- Accept PayHere Button HTML Embed Code (<div data-pay-id="..."> or <div data-payid="...">) or short PayID code
  IF v_url ~* 'data-pay-?id\s*=\s*["'']([a-z0-9_-]{5,36})["'']' THEN
    v_url := COALESCE(
      CASE
        WHEN v_url ~* 'sandbox\.payhere\.lk' THEN 'https://sandbox.payhere.lk/pay/' || (regexp_match(v_url, 'data-pay-?id\s*=\s*["'']([a-z0-9_-]{5,36})["'']', 'i'))[1]
        ELSE 'https://www.payhere.lk/pay/' || (regexp_match(v_url, 'data-pay-?id\s*=\s*["'']([a-z0-9_-]{5,36})["'']', 'i'))[1]
      END,
      v_url
    );
  ELSIF v_url ~* '^[a-z0-9_-]{5,36}$' THEN
    v_url := 'https://www.payhere.lk/pay/' || v_url;
  END IF;

  IF v_url !~* '^https://([a-z0-9-]+\.)?payhere\.lk/' THEN
    RAISE EXCEPTION 'Invalid PayHere URL or Button Code. Must contain a valid PayHere link or data-payid.';
  END IF;

  IF COALESCE(p_amount, 0) < 0 THEN
    RAISE EXCEPTION 'Amount must be non-negative';
  END IF;

  v_id := NULLIF(trim(COALESCE(p_id, '')), '');
  IF v_id IS NULL THEN
    v_id := 'ph_' || replace(gen_random_uuid()::TEXT, '-', '');
  END IF;

  INSERT INTO public.payhere_payment_links (
    id, package_tier, title, amount, payhere_url, description, is_active, sort_order, created_at, updated_at
  )
  VALUES (
    v_id,
    p_package_tier,
    trim(p_title),
    COALESCE(p_amount, 0),
    v_url,
    NULLIF(trim(COALESCE(p_description, '')), ''),
    COALESCE(p_is_active, true),
    COALESCE(p_sort_order, 1),
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    package_tier = EXCLUDED.package_tier,
    title = EXCLUDED.title,
    amount = EXCLUDED.amount,
    payhere_url = EXCLUDED.payhere_url,
    description = EXCLUDED.description,
    is_active = EXCLUDED.is_active,
    sort_order = EXCLUDED.sort_order,
    updated_at = NOW()
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'success', true,
    'updated_by', v_admin,
    'link', row_to_json(v_row)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_payhere_link(TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, BOOLEAN, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_upsert_payhere_link(TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, BOOLEAN, INTEGER) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_delete_payhere_link(
  p_admin_token TEXT,
  p_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT;
BEGIN
  v_admin := public._assert_admin_payment_token(p_admin_token);
  PERFORM set_config('app.admin_payment_ctx', 'verified_admin', true);

  DELETE FROM public.payhere_payment_links WHERE id = p_id;

  RETURN jsonb_build_object('success', true, 'deleted_id', p_id, 'deleted_by', v_admin);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_payhere_link(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_payhere_link(TEXT, TEXT) TO anon, authenticated;

-- 9. Admin-Only Bank Accounts & QR Payment Methods RPCs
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
GRANT EXECUTE ON FUNCTION public.admin_save_bank_accounts(TEXT, JSONB) TO anon, authenticated;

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
GRANT EXECUTE ON FUNCTION public.admin_save_payment_qr_methods(TEXT, JSONB) TO anon, authenticated;

-- 10. PayHere Webhook Recording & Safe Status Check RPCs
CREATE OR REPLACE FUNCTION public.record_payhere_notification(
  p_merchant_id TEXT,
  p_order_id TEXT,
  p_payment_id TEXT DEFAULT NULL,
  p_payhere_amount NUMERIC DEFAULT NULL,
  p_payhere_currency TEXT DEFAULT NULL,
  p_status_code INTEGER DEFAULT NULL,
  p_status_message TEXT DEFAULT NULL,
  p_method TEXT DEFAULT NULL,
  p_md5sig_verified BOOLEAN DEFAULT false,
  p_custom_1 TEXT DEFAULT NULL,
  p_custom_2 TEXT DEFAULT NULL,
  p_raw_payload JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id TEXT;
BEGIN
  IF p_order_id IS NULL OR length(trim(p_order_id)) = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'order_id is required');
  END IF;

  v_id := 'phn_' || replace(gen_random_uuid()::TEXT, '-', '');

  INSERT INTO public.payhere_notifications (
    id, merchant_id, order_id, payment_id, payhere_amount, payhere_currency,
    status_code, status_message, method, md5sig_verified, custom_1, custom_2, raw_payload
  )
  VALUES (
    v_id,
    NULLIF(trim(COALESCE(p_merchant_id, '')), ''),
    trim(p_order_id),
    NULLIF(trim(COALESCE(p_payment_id, '')), ''),
    p_payhere_amount,
    NULLIF(trim(COALESCE(p_payhere_currency, '')), ''),
    p_status_code,
    NULLIF(trim(COALESCE(p_status_message, '')), ''),
    NULLIF(trim(COALESCE(p_method, '')), ''),
    COALESCE(p_md5sig_verified, false),
    NULLIF(trim(COALESCE(p_custom_1, '')), ''),
    NULLIF(trim(COALESCE(p_custom_2, '')), ''),
    COALESCE(p_raw_payload, '{}'::jsonb)
  );

  RETURN jsonb_build_object('success', true, 'id', v_id);
END;
$$;

REVOKE ALL ON FUNCTION public.record_payhere_notification(TEXT, TEXT, TEXT, NUMERIC, TEXT, INTEGER, TEXT, TEXT, BOOLEAN, TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_payhere_notification(TEXT, TEXT, TEXT, NUMERIC, TEXT, INTEGER, TEXT, TEXT, BOOLEAN, TEXT, TEXT, JSONB) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.check_payhere_order_status(p_order_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.payhere_notifications%ROWTYPE;
BEGIN
  IF p_order_id IS NULL OR length(trim(p_order_id)) = 0 THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  SELECT * INTO v_row
  FROM public.payhere_notifications
  WHERE order_id = trim(p_order_id)
  ORDER BY received_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  RETURN jsonb_build_object(
    'found', true,
    'order_id', v_row.order_id,
    'payment_id', v_row.payment_id,
    'status_code', v_row.status_code,
    'status_message', v_row.status_message,
    'method', v_row.method,
    'payhere_amount', v_row.payhere_amount,
    'payhere_currency', v_row.payhere_currency,
    'md5sig_verified', v_row.md5sig_verified,
    'received_at', v_row.received_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_payhere_order_status(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_payhere_order_status(TEXT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_list_payhere_notifications(
  p_admin_token TEXT,
  p_limit INTEGER DEFAULT 50
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_items JSONB;
BEGIN
  PERFORM public._assert_admin_payment_token(p_admin_token);

  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_items
  FROM (
    SELECT id, merchant_id, order_id, payment_id, payhere_amount, payhere_currency,
           status_code, status_message, method, md5sig_verified, custom_1, custom_2, received_at
    FROM public.payhere_notifications
    ORDER BY received_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200)
  ) t;

  RETURN jsonb_build_object('success', true, 'items', v_items);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_payhere_notifications(TEXT, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_payhere_notifications(TEXT, INTEGER) TO anon, authenticated;

-- 10B. Register Checkout Intent before redirecting student to PayHere
CREATE OR REPLACE FUNCTION public.register_payhere_checkout_intent(
  p_intent_token TEXT,
  p_full_name TEXT,
  p_whatsapp TEXT,
  p_email TEXT DEFAULT NULL,
  p_nic TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_package_tier TEXT DEFAULT 'silver',
  p_amount NUMERIC DEFAULT 0,
  p_link_id TEXT DEFAULT NULL,
  p_link_title TEXT DEFAULT NULL,
  p_pay_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token TEXT;
BEGIN
  IF p_package_tier NOT IN ('silver', 'gold', 'premium', 'video_course') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid package tier');
  END IF;
  IF length(trim(COALESCE(p_whatsapp, ''))) < 6 THEN
    RETURN jsonb_build_object('success', false, 'error', 'WhatsApp number is required');
  END IF;

  v_token := NULLIF(trim(COALESCE(p_intent_token, '')), '');
  IF v_token IS NULL THEN
    v_token := 'phi_' || replace(gen_random_uuid()::TEXT, '-', '');
  END IF;

  DELETE FROM public.payhere_checkout_intents WHERE expires_at <= NOW() AND status = 'pending';

  INSERT INTO public.payhere_checkout_intents (
    intent_token, full_name, whatsapp, email, nic, city,
    package_tier, amount, link_id, link_title, pay_id, status, expires_at
  )
  VALUES (
    v_token,
    COALESCE(NULLIF(trim(p_full_name), ''), 'EPS Student'),
    trim(p_whatsapp),
    NULLIF(trim(COALESCE(p_email, '')), ''),
    NULLIF(trim(COALESCE(p_nic, '')), ''),
    NULLIF(trim(COALESCE(p_city, '')), ''),
    p_package_tier,
    GREATEST(COALESCE(p_amount, 0), 0),
    NULLIF(trim(COALESCE(p_link_id, '')), ''),
    NULLIF(trim(COALESCE(p_link_title, '')), ''),
    NULLIF(trim(COALESCE(p_pay_id, '')), ''),
    'pending',
    NOW() + INTERVAL '24 hours'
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
    expires_at = NOW() + INTERVAL '24 hours';

  RETURN jsonb_build_object('success', true, 'intent_token', v_token);
END;
$$;

REVOKE ALL ON FUNCTION public.register_payhere_checkout_intent(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_payhere_checkout_intent(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

-- 10C. Strictly PayHere-Only Auto-Activation RPC (Requires Verified PayHere Notification/API or Valid Admin Token)
-- Bank Transfer ('bank') and LankaQR ('qr') orders are NEVER auto-activated here.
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
BEGIN
  IF NULLIF(trim(COALESCE(p_order_id, '')), '') IS NULL AND NULLIF(trim(COALESCE(p_payment_id, '')), '') IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'MISSING_REFERENCE');
  END IF;

  -- Check if valid Admin token was passed
  IF p_admin_token IS NOT NULL AND length(trim(p_admin_token)) >= 16 THEN
    BEGIN
      PERFORM public._assert_admin_payment_token(p_admin_token);
      v_has_valid_admin := true;
    EXCEPTION WHEN others THEN
      v_has_valid_admin := false;
    END;
  END IF;

  -- Explicitly reject failed/cancelled or pending payments (strictly NO auto-access!)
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
      'success', false,
      'activated', false,
      'failed', true,
      'status_code', v_notif.status_code,
      'status_message', v_notif.status_message,
      'reason', 'PAYMENT_FAILED'
    );
  END IF;

  IF FOUND AND v_notif.status_code = 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'activated', false,
      'pending', true,
      'status_code', 0,
      'status_message', v_notif.status_message,
      'reason', 'PAYMENT_PENDING'
    );
  END IF;

  -- Look up matching PayHere webhook/API verified success notification (status_code = 2)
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

  IF FOUND THEN
    v_has_verified_notif := true;
  END IF;

  IF NOT v_has_verified_notif AND NOT v_has_valid_admin THEN
    RETURN jsonb_build_object('success', false, 'reason', 'VERIFICATION_REQUIRED');
  END IF;

  v_txn_id := COALESCE(
    NULLIF(trim(COALESCE(p_payment_id, '')), ''),
    NULLIF(v_notif.payment_id, ''),
    NULLIF(trim(COALESCE(p_order_id, '')), ''),
    v_notif.order_id
  );

  -- Idempotency: check if an order with this transaction_id or id already exists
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
      'package_valid_until', COALESCE(v_existing_student.package_valid_until, 'unlimited'),
      'paid_at', COALESCE(v_existing_order.approved_at, v_existing_order.submitted_at),
      'is_new_student', v_is_new_account,
      'initial_password', CASE WHEN v_is_new_account THEN v_existing_order.whatsapp ELSE NULL END
    );
  END IF;

  -- Resolve checkout intent if provided or via notification custom_1 / email / phone
  IF NULLIF(trim(COALESCE(p_intent_token, '')), '') IS NOT NULL THEN
    SELECT * INTO v_intent FROM public.payhere_checkout_intents WHERE intent_token = trim(p_intent_token) LIMIT 1;
  ELSIF NULLIF(COALESCE(v_notif.custom_1, ''), '') IS NOT NULL THEN
    SELECT * INTO v_intent FROM public.payhere_checkout_intents WHERE intent_token = trim(v_notif.custom_1) LIMIT 1;
  ELSIF NULLIF(COALESCE(v_notif.raw_payload->>'customer_phone', v_notif.raw_payload->>'customer_email', ''), '') IS NOT NULL THEN
    SELECT * INTO v_intent
    FROM public.payhere_checkout_intents
    WHERE status = 'pending'
      AND expires_at > NOW()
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
      SELECT l.package_tier
      FROM public.payhere_payment_links l
      WHERE l.is_active = true
        AND COALESCE(p_amount, v_notif.payhere_amount) IS NOT NULL
        AND ROUND(l.amount, 2) = ROUND(COALESCE(p_amount, v_notif.payhere_amount), 2)
      ORDER BY l.sort_order ASC
      LIMIT 1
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

  v_full_name := COALESCE(
    NULLIF(trim(COALESCE(p_full_name, '')), ''),
    v_existing_order.full_name,
    v_intent.full_name,
    NULLIF(trim(COALESCE(v_notif.raw_payload->>'customer_name', '')), ''),
    'EPS Student'
  );
  v_whatsapp := COALESCE(
    NULLIF(trim(COALESCE(p_whatsapp, '')), ''),
    v_existing_order.whatsapp,
    v_intent.whatsapp,
    NULLIF(trim(COALESCE(v_notif.raw_payload->>'customer_phone', '')), '')
  );
  v_email := COALESCE(
    NULLIF(trim(COALESCE(p_email, '')), ''),
    v_existing_order.email,
    v_intent.email,
    NULLIF(trim(COALESCE(v_notif.raw_payload->>'customer_email', '')), ''),
    regexp_replace(COALESCE(v_whatsapp, 'student'), '\D', '', 'g') || '@epssrilanka.lk'
  );
  v_nic := COALESCE(
    NULLIF(trim(COALESCE(p_nic, '')), ''),
    v_existing_order.nic,
    v_intent.nic
  );
  v_city := COALESCE(
    NULLIF(trim(COALESCE(p_city, '')), ''),
    v_existing_order.city,
    v_intent.city
  );
  v_amount := COALESCE(
    p_amount,
    v_notif.payhere_amount,
    v_existing_order.amount,
    v_intent.amount,
    0
  );

  IF v_whatsapp IS NULL OR length(trim(v_whatsapp)) < 6 THEN
    RETURN jsonb_build_object('success', false, 'reason', 'STUDENT_DETAILS_MISSING');
  END IF;

  v_clean_wa := regexp_replace(v_whatsapp, '\D', '', 'g');

  -- Find matching student record if existing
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
    SELECT duration_days INTO v_duration_days
    FROM public.package_configs
    WHERE tier = v_pkg_tier
    LIMIT 1;

    IF v_duration_days IS NULL THEN
      v_duration_days := CASE v_pkg_tier
        WHEN 'silver' THEN 30
        WHEN 'gold' THEN 180
        ELSE -1
      END;
    END IF;
  END IF;

  IF v_duration_days <= 0 OR v_duration_days = -1 THEN
    v_validity := 'unlimited';
  ELSE
    v_validity := to_char((NOW() AT TIME ZONE 'UTC') + (v_duration_days || ' days')::INTERVAL, 'YYYY-MM-DD');
  END IF;

  v_student_id := COALESCE(v_existing_student.id, 'user_' || replace(gen_random_uuid()::TEXT, '-', ''));
  v_username := COALESCE(
    NULLIF(v_existing_student.username, ''),
    NULLIF(v_nic, ''),
    v_whatsapp
  );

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
      v_student_id,
      v_full_name,
      v_email,
      v_whatsapp,
      'student',
      CASE WHEN v_is_video THEN v_preserved_tier ELSE v_pkg_tier END,
      CASE WHEN v_is_video THEN v_preserved_valid ELSE v_validity END,
      CASE WHEN v_is_video THEN true ELSE COALESCE(v_existing_student.video_package_active, false) END,
      v_username,
      COALESCE(v_existing_student.daily_questions_solved_today, 0),
      COALESCE(v_existing_student.total_questions_solved, 0),
      to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD')
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name,
      email = EXCLUDED.email,
      whatsapp = EXCLUDED.whatsapp,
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
      v_student_id,
      v_full_name,
      v_email,
      v_whatsapp,
      'student',
      CASE WHEN v_is_video THEN v_preserved_tier ELSE v_pkg_tier END,
      CASE WHEN v_is_video THEN v_preserved_valid ELSE v_validity END,
      v_username,
      COALESCE(v_existing_student.daily_questions_solved_today, 0),
      COALESCE(v_existing_student.total_questions_solved, 0),
      to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD')
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name,
      email = EXCLUDED.email,
      whatsapp = EXCLUDED.whatsapp,
      package_tier = CASE WHEN v_is_video THEN public.students.package_tier ELSE EXCLUDED.package_tier END,
      package_valid_until = CASE WHEN v_is_video THEN public.students.package_valid_until ELSE EXCLUDED.package_valid_until END,
      username = EXCLUDED.username;
  END IF;

  v_is_new_account := (
    v_existing_student.id IS NULL
    OR COALESCE(v_existing_student.package_valid_until, '') = 'pending'
  );

  -- Upsert login credentials for newly provisioned accounts (safe idempotent call)
  IF v_is_new_account THEN
    PERFORM public.upsert_student_credentials(
      v_student_id,
      COALESCE(v_nic, ''),
      v_whatsapp,
      v_username,
      v_whatsapp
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
      approved_at = NOW(),
      reviewed_at = NOW(),
      assigned_username = v_username,
      admin_notes = COALESCE(admin_notes, '') || ' [PAYHERE_METHOD][PAYHERE_AUTO_ACTIVATED]'
    WHERE id = v_existing_order.id;
  ELSE
    INSERT INTO public.payment_orders (
      id, full_name, whatsapp, email, nic, city,
      package_tier, amount, payment_method, transaction_id,
      status, auto_activated, is_new_account, submitted_at, approved_at, reviewed_at,
      assigned_username, admin_notes
    )
    VALUES (
      v_order_id,
      v_full_name,
      v_whatsapp,
      v_email,
      v_nic,
      v_city,
      v_pkg_tier,
      v_amount,
      'payhere',
      v_txn_id,
      'approved',
      true,
      v_is_new_account,
      NOW(),
      NOW(),
      NOW(),
      v_username,
      '[PAYHERE_METHOD][PAYHERE_AUTO_ACTIVATED] Auto-activated via verified PayHere payment'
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
    'package_tier', v_pkg_tier,
    'package_valid_until', CASE WHEN v_is_video THEN 'unlimited' ELSE v_validity END,
    'paid_at', NOW(),
    'is_new_student', v_is_new_account,
    'initial_password', CASE WHEN v_is_new_account THEN v_whatsapp ELSE NULL END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.auto_activate_payhere_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auto_activate_payhere_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT) TO anon, authenticated, service_role;

-- 10D. Verify Checkout Intent when returning to /thankyou without query parameters
CREATE OR REPLACE FUNCTION public.verify_payhere_intent_status_and_activate(
  p_intent_token TEXT,
  p_whatsapp TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_intent public.payhere_checkout_intents%ROWTYPE;
  v_order public.payment_orders%ROWTYPE;
  v_student public.students%ROWTYPE;
  v_notif public.payhere_notifications%ROWTYPE;
  v_wa_digits TEXT;
BEGIN
  IF NULLIF(trim(COALESCE(p_intent_token, '')), '') IS NULL THEN
    RETURN jsonb_build_object('success', false, 'activated', false, 'reason', 'MISSING_INTENT');
  END IF;

  SELECT * INTO v_intent
  FROM public.payhere_checkout_intents
  WHERE intent_token = trim(p_intent_token)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'activated', false, 'reason', 'INTENT_NOT_FOUND');
  END IF;

  -- 1. If already activated by PayHere Notify webhook, return full verified receipt data
  IF v_intent.status = 'activated' AND v_intent.activated_order_id IS NOT NULL THEN
    SELECT * INTO v_order FROM public.payment_orders WHERE id = v_intent.activated_order_id LIMIT 1;
    IF FOUND AND v_order.status = 'approved' THEN
      SELECT * INTO v_student
      FROM public.students
      WHERE lower(COALESCE(username, '')) = lower(COALESCE(v_order.assigned_username, ''))
         OR regexp_replace(COALESCE(whatsapp, ''), '\D', '', 'g') = regexp_replace(COALESCE(v_order.whatsapp, ''), '\D', '', 'g')
      ORDER BY created_at DESC
      LIMIT 1;

      RETURN jsonb_build_object(
        'success', true,
        'activated', true,
        'already_activated', true,
        'order_id', v_order.id,
        'transaction_id', v_order.transaction_id,
        'student_name', v_order.full_name,
        'username', COALESCE(v_order.assigned_username, v_student.username),
        'whatsapp', v_order.whatsapp,
        'email', v_order.email,
        'amount', v_order.amount,
        'package_tier', v_order.package_tier,
        'package_valid_until', COALESCE(v_student.package_valid_until, 'unlimited'),
        'paid_at', COALESCE(v_order.approved_at, v_order.submitted_at),
        'is_new_student', COALESCE(v_order.is_new_account, false),
        'initial_password', CASE WHEN COALESCE(v_order.is_new_account, false) THEN v_order.whatsapp ELSE NULL END
      );
    END IF;
  END IF;

  -- 2. Look up any PayHere notification matching custom_1 OR customer phone/email after checkout start
  v_wa_digits := regexp_replace(COALESCE(NULLIF(trim(COALESCE(p_whatsapp, '')), ''), v_intent.whatsapp, ''), '\D', '', 'g');

  SELECT * INTO v_notif
  FROM public.payhere_notifications
  WHERE received_at >= (v_intent.created_at - INTERVAL '2 minutes')
    AND (
      custom_1 = v_intent.intent_token
      OR (v_wa_digits <> '' AND regexp_replace(COALESCE(raw_payload->>'customer_phone', ''), '\D', '', 'g') = v_wa_digits)
      OR (
        NULLIF(COALESCE(p_email, v_intent.email, ''), '') IS NOT NULL
        AND lower(COALESCE(raw_payload->>'customer_email', '')) = lower(COALESCE(NULLIF(trim(COALESCE(p_email, '')), ''), v_intent.email))
      )
    )
  ORDER BY received_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'activated', false, 'reason', 'NOT_RECEIVED_YET');
  END IF;

  IF v_notif.status_code IS NOT NULL AND v_notif.status_code < 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'activated', false,
      'failed', true,
      'status_code', v_notif.status_code,
      'status_message', v_notif.status_message,
      'reason', 'PAYMENT_FAILED'
    );
  END IF;

  IF v_notif.status_code = 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'activated', false,
      'pending', true,
      'status_code', 0,
      'status_message', v_notif.status_message,
      'reason', 'PAYMENT_PENDING'
    );
  END IF;

  IF v_notif.status_code = 2 AND (v_notif.md5sig_verified = true OR COALESCE(v_notif.raw_payload->>'verified_via_api', '') = 'true') THEN
    RETURN public.auto_activate_payhere_order(
      v_notif.order_id,
      v_notif.payment_id,
      v_intent.intent_token,
      v_intent.full_name,
      v_intent.whatsapp,
      v_intent.email,
      v_intent.nic,
      v_intent.city,
      v_intent.package_tier,
      v_intent.amount,
      NULL
    );
  END IF;

  RETURN jsonb_build_object('success', false, 'activated', false, 'reason', 'VERIFICATION_REQUIRED');
END;
$$;

REVOKE ALL ON FUNCTION public.verify_payhere_intent_status_and_activate(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_payhere_intent_status_and_activate(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

-- 10E. Admin-Only RPC to Track WhatsApp Login Credentials Sent State (100% Live DB)
CREATE OR REPLACE FUNCTION public.admin_mark_payhere_credentials_sent(
  p_admin_token TEXT,
  p_order_id TEXT,
  p_sent BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT;
  v_sent_at TIMESTAMPTZ;
  v_sent_by TEXT;
BEGIN
  v_admin := public._assert_admin_payment_token(p_admin_token);

  IF NULLIF(trim(COALESCE(p_order_id, '')), '') IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'order_id is required');
  END IF;

  IF COALESCE(p_sent, true) THEN
    v_sent_at := NOW();
    v_sent_by := v_admin;
  ELSE
    v_sent_at := NULL;
    v_sent_by := NULL;
  END IF;

  UPDATE public.payment_orders
  SET
    credentials_sent_at = v_sent_at,
    credentials_sent_by = v_sent_by
  WHERE id = trim(p_order_id);

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'order_id', trim(p_order_id),
    'credentials_sent_at', v_sent_at,
    'credentials_sent_by', v_sent_by
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_mark_payhere_credentials_sent(TEXT, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_mark_payhere_credentials_sent(TEXT, TEXT, BOOLEAN) TO anon, authenticated, service_role;

-- 11. One-Time Migration from Legacy notification_ads JSON Store into Normalized Tables
DO $$
DECLARE
  v_bank_json TEXT;
  v_qr_json TEXT;
  v_elem JSONB;
  v_idx INTEGER;
BEGIN
  IF (SELECT count(*) FROM public.bank_accounts) = 0 THEN
    SELECT message INTO v_bank_json FROM public.notification_ads WHERE id = 'eps_bank_accounts_store';
    IF v_bank_json IS NOT NULL AND v_bank_json LIKE '[%' THEN
      v_idx := 0;
      FOR v_elem IN SELECT value FROM jsonb_array_elements(v_bank_json::JSONB)
      LOOP
        v_idx := v_idx + 1;
        INSERT INTO public.bank_accounts (
          id, bank_name, account_name, account_number, branch, logo_url, qr_code_url, is_active, sort_order
        )
        VALUES (
          COALESCE(NULLIF(v_elem->>'id', ''), 'bank_mig_' || v_idx::TEXT),
          COALESCE(v_elem->>'bankName', ''),
          COALESCE(v_elem->>'accountName', ''),
          COALESCE(v_elem->>'accountNumber', ''),
          COALESCE(v_elem->>'branch', ''),
          COALESCE(v_elem->>'logoUrl', ''),
          COALESCE(v_elem->>'qrCodeUrl', ''),
          COALESCE((v_elem->>'isActive')::BOOLEAN, true),
          v_idx
        )
        ON CONFLICT (id) DO NOTHING;
      END LOOP;
    END IF;
  END IF;

  IF (SELECT count(*) FROM public.payment_qr_methods) = 0 THEN
    SELECT message INTO v_qr_json FROM public.notification_ads WHERE id = 'eps_payment_qr_store';
    IF v_qr_json IS NOT NULL AND v_qr_json LIKE '[%' THEN
      v_idx := 0;
      FOR v_elem IN SELECT value FROM jsonb_array_elements(v_qr_json::JSONB)
      LOOP
        v_idx := v_idx + 1;
        INSERT INTO public.payment_qr_methods (
          id, title, merchant_name, qr_code_url, is_active, sort_order
        )
        VALUES (
          COALESCE(NULLIF(v_elem->>'id', ''), 'qr_mig_' || v_idx::TEXT),
          COALESCE(v_elem->>'title', 'LankaQR'),
          NULLIF(v_elem->>'merchantName', ''),
          COALESCE(v_elem->>'qrCodeUrl', ''),
          COALESCE((v_elem->>'isActive')::BOOLEAN, true),
          v_idx
        )
        ON CONFLICT (id) DO NOTHING;
      END LOOP;
    END IF;
  END IF;
EXCEPTION WHEN others THEN
  NULL;
END $$;

-- 12. Register Tables for Live Supabase Realtime Sync
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.payhere_payment_links;
EXCEPTION WHEN duplicate_object THEN NULL; WHEN undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.bank_accounts;
EXCEPTION WHEN duplicate_object THEN NULL; WHEN undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.payment_qr_methods;
EXCEPTION WHEN duplicate_object THEN NULL; WHEN undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.payment_orders;
EXCEPTION WHEN duplicate_object THEN NULL; WHEN undefined_object THEN NULL;
END $$;

-- 13. Seed All 7 Official Live PayHere Payment Links (100% Idempotent)
INSERT INTO public.payhere_payment_links (
  id, package_tier, title, amount, payhere_url, description, is_active, sort_order
)
VALUES
  (
    'ph_live_silver_1500',
    'silver',
    'Silver Package - Rs. 1,500.00',
    1500.00,
    'https://www.payhere.lk/pay/ofd09063a',
    'මාස 1 (දින 30) සම්පූර්ණ ප්‍රවේශය · Visa / Mastercard / Frimi / eZ Cash',
    true,
    1
  ),
  (
    'ph_live_gold_4500',
    'gold',
    'Gold Package - Rs. 4,500.00',
    4500.00,
    'https://www.payhere.lk/pay/oc2226472',
    'මාස 6 (දින 180) සම්පූර්ණ ප්‍රවේශය · Visa / Mastercard / Frimi / eZ Cash',
    true,
    2
  ),
  (
    'ph_live_premium_6000',
    'premium',
    'Premium Package - Rs. 6,000.00',
    6000.00,
    'https://www.payhere.lk/pay/ob52554e4',
    'සදාකාලික ප්‍රවේශය (Lifetime) · Visa / Mastercard / Frimi / eZ Cash',
    true,
    3
  ),
  (
    'ph_live_video_free_5500',
    'video_course',
    'Video Package - Free Plan - Rs. 5,500.00',
    5500.00,
    'https://www.payhere.lk/pay/o2c2c055e',
    'Free සැලැස්මේ සිසුන් සහ නව සිසුන් සඳහා පාඩම් 60 වීඩියෝ පැකේජය (Lifetime)',
    true,
    4
  ),
  (
    'ph_live_video_silver_5000',
    'video_course',
    'Video Package - Silver Plan - Rs. 5,000.00',
    5000.00,
    'https://www.payhere.lk/pay/o5b2b35c8',
    'Silver පැකේජ සිසුන් සඳහා විශේෂ වට්ටම් මිල (රු. 5,000 · Lifetime)',
    true,
    5
  ),
  (
    'ph_live_video_gold_4000',
    'video_course',
    'Video Package - Gold Plan - Rs. 4,000.00',
    4000.00,
    'https://www.payhere.lk/pay/oc54fa06b',
    'Gold පැකේජ සිසුන් සඳහා විශේෂ වට්ටම් මිල (රු. 4,000 · Lifetime)',
    true,
    6
  ),
  (
    'ph_live_video_premium_3000',
    'video_course',
    'Video Package - Premium Plan - Rs. 3,000.00',
    3000.00,
    'https://www.payhere.lk/pay/ob24890fd',
    'Premium පැකේජ සිසුන් සඳහා උපරිම වට්ටම් මිල (රු. 3,000 · Lifetime)',
    true,
    7
  )
ON CONFLICT (id) DO UPDATE SET
  package_tier = EXCLUDED.package_tier,
  title = EXCLUDED.title,
  amount = EXCLUDED.amount,
  payhere_url = EXCLUDED.payhere_url,
  description = EXCLUDED.description,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order,
  updated_at = NOW();
