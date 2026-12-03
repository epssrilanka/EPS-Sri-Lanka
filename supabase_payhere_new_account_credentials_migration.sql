-- ============================================================================
-- EPS Sri Lanka — PayHere Auto-Account Credentials & Admin WhatsApp Dispatch SQL
-- Run this script in Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Add tracking columns to payment_orders for new accounts & WhatsApp credential dispatch
ALTER TABLE public.payment_orders
  ADD COLUMN IF NOT EXISTS auto_activated BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_new_account BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS credentials_sent_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS credentials_sent_by TEXT DEFAULT NULL;

-- 2. Enable Realtime updates for payment_orders so Admin UI reflects sent/unsent live
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.payment_orders;
EXCEPTION WHEN duplicate_object THEN NULL; WHEN undefined_object THEN NULL;
END $$;

-- 3. Update PayHere-Only Auto-Activation RPC to return initial credentials for new accounts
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

  IF p_admin_token IS NOT NULL AND length(trim(p_admin_token)) >= 16 THEN
    BEGIN
      PERFORM public._assert_admin_payment_token(p_admin_token);
      v_has_valid_admin := true;
    EXCEPTION WHEN others THEN
      v_has_valid_admin := false;
    END;
  END IF;

  -- Strictly reject failed/cancelled or pending notifications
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
      v_order_id, v_full_name, v_whatsapp, v_email, v_nic, v_city,
      v_pkg_tier, v_amount, 'payhere', v_txn_id,
      'approved', true, v_is_new_account, NOW(), NOW(), NOW(),
      v_username, '[PAYHERE_METHOD][PAYHERE_AUTO_ACTIVATED] Auto-activated via verified PayHere payment'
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

-- 4. Update Intent Verification RPC to return new account credentials cleanly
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

  SELECT * INTO v_intent FROM public.payhere_checkout_intents WHERE intent_token = trim(p_intent_token) LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'activated', false, 'reason', 'INTENT_NOT_FOUND');
  END IF;

  IF v_intent.status = 'activated' AND v_intent.activated_order_id IS NOT NULL THEN
    SELECT * INTO v_order FROM public.payment_orders WHERE id = v_intent.activated_order_id LIMIT 1;
    IF FOUND AND v_order.status = 'approved' THEN
      SELECT * INTO v_student
      FROM public.students
      WHERE lower(COALESCE(username, '')) = lower(COALESCE(v_order.assigned_username, ''))
         OR regexp_replace(COALESCE(whatsapp, ''), '\D', '', 'g') = regexp_replace(COALESCE(v_order.whatsapp, ''), '\D', '', 'g')
      ORDER BY created_at DESC LIMIT 1;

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
  ORDER BY received_at DESC LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'activated', false, 'reason', 'NOT_RECEIVED_YET');
  END IF;

  IF v_notif.status_code IS NOT NULL AND v_notif.status_code < 0 THEN
    RETURN jsonb_build_object(
      'success', false, 'activated', false, 'failed', true,
      'status_code', v_notif.status_code, 'status_message', v_notif.status_message, 'reason', 'PAYMENT_FAILED'
    );
  END IF;

  IF v_notif.status_code = 0 THEN
    RETURN jsonb_build_object(
      'success', false, 'activated', false, 'pending', true,
      'status_code', 0, 'status_message', v_notif.status_message, 'reason', 'PAYMENT_PENDING'
    );
  END IF;

  IF v_notif.status_code = 2 AND (v_notif.md5sig_verified = true OR COALESCE(v_notif.raw_payload->>'verified_via_api', '') = 'true') THEN
    RETURN public.auto_activate_payhere_order(
      v_notif.order_id, v_notif.payment_id, v_intent.intent_token,
      v_intent.full_name, v_intent.whatsapp, v_intent.email,
      v_intent.nic, v_intent.city, v_intent.package_tier, v_intent.amount, NULL
    );
  END IF;

  RETURN jsonb_build_object('success', false, 'activated', false, 'reason', 'VERIFICATION_REQUIRED');
END;
$$;

-- 5. Admin-Only RPC to Track WhatsApp Credentials Sent / Unsent Live in DB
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
