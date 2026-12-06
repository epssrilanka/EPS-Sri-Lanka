-- ============================================================================
-- EPS SRI LANKA (EPSSL) — PUBLISHER UPDATES PATCH (2026)
-- Idempotent Patch Script (Safe to Run Directly in Supabase SQL Editor)
-- Includes:
--   0. Service Fee & Transaction Fee Columns on publishers & publisher_commissions
--   1. Dedicated Publisher Legal Policies ('publisher_terms', 'publisher_privacy')
--   2. Non-PII Real-Time Signals ('publisher_live_signals') + 72-Hour Sliding Sessions
--   3. PayHere 4% + Service Fee + Transaction Fee Deduction & Commission Crediting
--   4. 100% English Publisher Notifications, Login Errors & Dashboard RPCs
--   5. Admin Upsert, Pending Approval & Audit RPCs (with Service & Transaction Fees)
--   6. Publisher Live Chat Tables, Instant Visitor Chat & Account-Linked Admin Chat
--   7. Automatic PostgREST Schema Cache Reload (NOTIFY pgrst, 'reload schema')
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 0. Ensure Service Fee & Transaction Fee Columns Exist
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.publishers') IS NOT NULL THEN
    ALTER TABLE public.publishers
      ADD COLUMN IF NOT EXISTS service_fee_type TEXT NOT NULL DEFAULT 'fixed',
      ADD COLUMN IF NOT EXISTS service_fee_value NUMERIC(12, 2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS transaction_fee_type TEXT NOT NULL DEFAULT 'fixed',
      ADD COLUMN IF NOT EXISTS transaction_fee_value NUMERIC(12, 2) NOT NULL DEFAULT 0;
  END IF;

  IF to_regclass('public.publisher_commissions') IS NOT NULL THEN
    ALTER TABLE public.publisher_commissions
      ADD COLUMN IF NOT EXISTS service_fee_type TEXT NOT NULL DEFAULT 'fixed',
      ADD COLUMN IF NOT EXISTS service_fee_value NUMERIC(12, 2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS service_fee_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS transaction_fee_type TEXT NOT NULL DEFAULT 'fixed',
      ADD COLUMN IF NOT EXISTS transaction_fee_value NUMERIC(12, 2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS transaction_fee_amount NUMERIC(12, 2) NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Safety helper in case patch is run independently
DROP FUNCTION IF EXISTS public._safe_timestamptz(TEXT);
CREATE OR REPLACE FUNCTION public._safe_timestamptz(p_val TEXT)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF p_val IS NULL OR length(trim(p_val)) = 0 THEN
    RETURN NULL;
  END IF;
  RETURN trim(p_val)::TIMESTAMPTZ;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. Legal Policies: Allow 'publisher_terms' & 'publisher_privacy'
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_con RECORD;
BEGIN
  IF to_regclass('public.legal_policies') IS NOT NULL THEN
    FOR v_con IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'legal_policies'
        AND c.contype = 'c'
    LOOP
      EXECUTE format('ALTER TABLE public.legal_policies DROP CONSTRAINT IF EXISTS %I', v_con.conname);
    END LOOP;

    ALTER TABLE public.legal_policies
      ADD CONSTRAINT legal_policies_id_check
      CHECK (id IN ('terms', 'privacy', 'refund', 'publisher_terms', 'publisher_privacy'));

    -- Remove any legacy database vendor phrasing from cached publisher_privacy rows
    UPDATE public.legal_policies
    SET
      en_doc = replace(
        en_doc::TEXT,
        'and protected server-side RPC access controls inside Supabase.',
        'and protected server-side access controls within our secure cloud database infrastructure.'
      )::JSONB,
      si_doc = replace(
        si_doc::TEXT,
        'Supabase හි',
        'අපගේ ආරක්ෂිත වලාකුළු දත්ත ගබඩා පද්ධතිය තුළ'
      )::JSONB,
      updated_at = NOW()
    WHERE id = 'publisher_privacy'
      AND (en_doc::TEXT ILIKE '%Supabase%' OR si_doc::TEXT ILIKE '%Supabase%');
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. Non-PII Publisher Real-Time Live Signals
-- ----------------------------------------------------------------------------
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

DROP FUNCTION IF EXISTS public._touch_publisher_live_signal(TEXT, TEXT);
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
-- 3. 72-Hour Sliding Publisher Session Validation + Login RPC
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public._assert_publisher_token(TEXT);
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

  UPDATE public.publisher_sessions
  SET expires_at = NOW() + INTERVAL '72 hours'
  WHERE token_hash = v_hash;

  RETURN v_pub_id;
END;
$$;

DROP FUNCTION IF EXISTS public.verify_publisher_login(TEXT, TEXT);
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

-- ----------------------------------------------------------------------------
-- 4. Fix PayHere 4%, Service Fee & Transaction Fee Deduction + English Alerts
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public._credit_publisher_commission_for_order(TEXT);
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

-- Ensure trigger on payment_orders exists and points to latest function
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

-- Retroactive Backfill for unwithdrawn PayHere commissions recorded with 0% fee
DO $$
DECLARE
  v_rec RECORD;
  v_fee_pct NUMERIC(5, 2);
  v_fee_amt NUMERIC(12, 2);
  v_svc_amt NUMERIC(12, 2);
  v_tx_amt NUMERIC(12, 2);
  v_net NUMERIC(12, 2);
  v_comm NUMERIC(12, 2);
BEGIN
  FOR v_rec IN
    SELECT
      c.id AS comm_id,
      c.publisher_id,
      c.paid_amount,
      COALESCE(p.payhere_fee_percent, 4) AS pub_fee_pct,
      COALESCE(p.service_fee_type, 'fixed') AS pub_svc_type,
      COALESCE(p.service_fee_value, 0) AS pub_svc_val,
      COALESCE(p.transaction_fee_type, 'fixed') AS pub_tx_type,
      COALESCE(p.transaction_fee_value, 0) AS pub_tx_val,
      COALESCE(p.commission_type, c.commission_type) AS pub_comm_type,
      COALESCE(p.commission_base, 'net_after_gateway') AS pub_comm_base,
      COALESCE(p.commission_value, c.commission_value) AS pub_comm_val
    FROM public.publisher_commissions c
    JOIN public.payment_orders o ON o.id = c.order_id
    JOIN public.publishers p ON p.id = c.publisher_id
    WHERE c.withdrawal_id IS NULL
      AND COALESCE(c.payhere_fee_amount, 0) = 0
      AND (
        lower(trim(COALESCE(o.payment_method, ''))) = 'payhere'
        OR COALESCE(o.auto_activated, false) = true
        OR o.id LIKE 'ord_ph_%'
        OR COALESCE(o.admin_notes, '') ILIKE '%[PAYHERE_METHOD]%'
        OR COALESCE(o.admin_notes, '') ILIKE '%[PAYHERE_AUTO_ACTIVATED]%'
        OR COALESCE(o.admin_notes, '') ILIKE '%PayHere%'
        OR EXISTS (
          SELECT 1 FROM public.payhere_notifications n
          WHERE (n.order_id = o.id OR (NULLIF(trim(COALESCE(o.transaction_id, '')), '') IS NOT NULL AND n.payment_id = o.transaction_id))
            AND n.status_code = 2
        )
      )
  LOOP
    v_fee_pct := COALESCE(v_rec.pub_fee_pct, 4);
    v_fee_amt := ROUND(GREATEST(0, COALESCE(v_rec.paid_amount, 0)) * v_fee_pct / 100.0, 2);

    v_svc_amt := CASE WHEN v_rec.pub_svc_type = 'percentage'
      THEN ROUND(GREATEST(0, COALESCE(v_rec.paid_amount, 0)) * LEAST(100, GREATEST(0, v_rec.pub_svc_val)) / 100.0, 2)
      ELSE ROUND(GREATEST(0, v_rec.pub_svc_val), 2)
    END;

    v_tx_amt := CASE WHEN v_rec.pub_tx_type = 'percentage'
      THEN ROUND(GREATEST(0, COALESCE(v_rec.paid_amount, 0)) * LEAST(100, GREATEST(0, v_rec.pub_tx_val)) / 100.0, 2)
      ELSE ROUND(GREATEST(0, v_rec.pub_tx_val), 2)
    END;

    v_net := ROUND(GREATEST(0, COALESCE(v_rec.paid_amount, 0) - v_fee_amt - v_svc_amt - v_tx_amt), 2);

    IF v_rec.pub_comm_type = 'percentage' THEN
      IF v_rec.pub_comm_base = 'paid_amount' THEN
        v_comm := ROUND(GREATEST(0, COALESCE(v_rec.paid_amount, 0)) * v_rec.pub_comm_val / 100.0, 2);
      ELSE
        v_comm := ROUND(v_net * v_rec.pub_comm_val / 100.0, 2);
      END IF;
    ELSE
      IF v_rec.pub_comm_base = 'paid_amount' THEN
        v_comm := ROUND(GREATEST(0, v_rec.pub_comm_val), 2);
      ELSE
        v_comm := ROUND(LEAST(v_net, GREATEST(0, v_rec.pub_comm_val)), 2);
      END IF;
    END IF;

    UPDATE public.publisher_commissions
    SET
      payment_method = 'payhere',
      payhere_fee_percent = v_fee_pct,
      payhere_fee_amount = v_fee_amt,
      service_fee_type = v_rec.pub_svc_type,
      service_fee_value = v_rec.pub_svc_val,
      service_fee_amount = v_svc_amt,
      transaction_fee_type = v_rec.pub_tx_type,
      transaction_fee_value = v_rec.pub_tx_val,
      transaction_fee_amount = v_tx_amt,
      net_amount = v_net,
      commission_amount = v_comm
    WHERE id = v_rec.comm_id;

    PERFORM public._touch_publisher_live_signal(v_rec.publisher_id, 'payhere_fee_backfill');
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 5. Updated Dashboard, Withdrawal & Admin Workflow RPCs (English Alerts + Fee Breakdown)
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_publisher_dashboard(TEXT);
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

  SELECT COALESCE(SUM(c.commission_amount), 0) INTO v_main_balance
  FROM public.publisher_commissions c
  WHERE c.publisher_id = v_pub_id
    AND c.withdrawal_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM public.payment_orders o WHERE o.id = c.order_id AND o.status = 'rejected');

  SELECT COALESCE(SUM(amount), 0) INTO v_pending_balance
  FROM public.publisher_withdrawals
  WHERE publisher_id = v_pub_id AND status IN ('requested', 'accepted', 'checking', 'pending_bank');

  SELECT COALESCE(SUM(amount), 0) INTO v_completed_total
  FROM public.publisher_withdrawals
  WHERE publisher_id = v_pub_id AND status = 'completed';

  SELECT COALESCE(SUM(c.commission_amount), 0) INTO v_this_month_earned
  FROM public.publisher_commissions c
  WHERE c.publisher_id = v_pub_id
    AND NOT EXISTS (SELECT 1 FROM public.payment_orders o WHERE o.id = c.order_id AND o.status = 'rejected')
    AND date_trunc('month', c.earned_at AT TIME ZONE 'Asia/Colombo') = date_trunc('month', NOW() AT TIME ZONE 'Asia/Colombo');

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

DROP FUNCTION IF EXISTS public.mark_publisher_notifications_read(TEXT);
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

REVOKE ALL ON FUNCTION public.mark_publisher_notifications_read(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_publisher_notifications_read(TEXT) TO anon, authenticated, service_role;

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

-- Immediate cleanup of notifications older than 14 days
DELETE FROM public.publisher_notifications WHERE created_at < NOW() - INTERVAL '14 days';

DROP FUNCTION IF EXISTS public.request_publisher_withdrawal(TEXT);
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

DROP FUNCTION IF EXISTS public.admin_upsert_publisher(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC, TEXT, BOOLEAN, TIMESTAMPTZ, TEXT[], TEXT, TEXT, BOOLEAN);
DROP FUNCTION IF EXISTS public.admin_upsert_publisher(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC, TEXT, BOOLEAN, TIMESTAMPTZ, TEXT[], TEXT, TEXT, BOOLEAN, TEXT);
DROP FUNCTION IF EXISTS public.admin_upsert_publisher(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC, TEXT, NUMERIC, TEXT, NUMERIC, TEXT, BOOLEAN, TIMESTAMPTZ, TEXT[], TEXT, TEXT, BOOLEAN, TEXT);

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

DROP FUNCTION IF EXISTS public.admin_approve_pending_publisher(TEXT, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC, TEXT, BOOLEAN, TIMESTAMPTZ, TEXT[], TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_approve_pending_publisher(TEXT, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC, TEXT, NUMERIC, TEXT, NUMERIC, TEXT, BOOLEAN, TIMESTAMPTZ, TEXT[], TEXT, TEXT);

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

DROP FUNCTION IF EXISTS public.admin_list_publishers_and_withdrawals(TEXT);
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

  IF to_regprocedure('public.cleanup_expired_payment_slips()') IS NOT NULL THEN
    PERFORM public.cleanup_expired_payment_slips();
  END IF;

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

DROP FUNCTION IF EXISTS public.admin_update_withdrawal_status(TEXT, TEXT, TEXT, TEXT, TEXT);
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
    RETURN jsonb_build_object('success', false, 'error', 'Invalid withdrawal status.');
  END IF;

  SELECT * INTO v_wd FROM public.publisher_withdrawals WHERE id = trim(p_withdrawal_id) LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Withdrawal request not found.');
  END IF;

  IF v_wd.status = 'completed' AND v_next <> 'completed' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Completed withdrawals cannot be reverted.');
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
-- 6. Publisher Live Chat Tables, Non-PII Signals & 8 Secure RPCs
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

DROP FUNCTION IF EXISTS public._touch_publisher_chat_signal(TEXT, TEXT);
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

DROP FUNCTION IF EXISTS public._assert_publisher_chat_access(TEXT, TEXT, TEXT);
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

    -- If publisher started a visitor chat before logging in, link it seamlessly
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

DROP FUNCTION IF EXISTS public.get_publisher_chat_snapshot(TEXT, TEXT, TEXT);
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

DROP FUNCTION IF EXISTS public.send_publisher_chat_message(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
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

DROP FUNCTION IF EXISTS public.mark_publisher_chat_read(TEXT, TEXT, TEXT);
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

DROP FUNCTION IF EXISTS public.admin_send_publisher_chat_reply(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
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

DROP FUNCTION IF EXISTS public.admin_mark_publisher_chat_read(TEXT, TEXT);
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

DROP FUNCTION IF EXISTS public.admin_end_publisher_chat_session(TEXT, TEXT);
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

-- Refresh PostgREST API schema cache immediately so all updated RPC signatures resolve without delay
NOTIFY pgrst, 'reload schema';
