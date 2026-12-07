-- ============================================================================
-- EPS Sri Lanka (EPSSL) — Manual PayHere Approval (md5sig) & Paid-Student Reviews
-- Run this idempotent migration once in your Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- 1. Add PayHere signature & metadata columns to payment_orders
DO $$
BEGIN
  ALTER TABLE public.payment_orders
    ADD COLUMN IF NOT EXISTS payhere_signature TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS payhere_signature_verified BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS payhere_payment_id TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS payhere_status_code INTEGER DEFAULT NULL;
EXCEPTION WHEN undefined_table THEN
  NULL;
END $$;

-- 2. Add Paid-Student Review Approval & One-Time Notification columns to student_reviews
DO $$
BEGIN
  ALTER TABLE public.student_reviews
    ADD COLUMN IF NOT EXISTS student_id TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS student_username TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS package_tier TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'approved',
    ADD COLUMN IF NOT EXISTS notified_accepted BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ DEFAULT NULL;

  UPDATE public.student_reviews
  SET
    approval_status = CASE WHEN COALESCE(is_visible, false) THEN 'approved' ELSE 'pending' END,
    notified_accepted = CASE WHEN COALESCE(is_visible, false) THEN true ELSE false END
  WHERE approval_status IS NULL;
EXCEPTION WHEN undefined_table THEN
  NULL;
END $$;

-- 3. Update admin_list_payhere_notifications so Webhook Logs include md5sig hash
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
           status_code, status_message, method, md5sig_verified,
           NULLIF(COALESCE(raw_payload->>'md5sig', ''), '') AS md5sig,
           custom_1, custom_2, received_at
    FROM public.payhere_notifications
    ORDER BY received_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200)
  ) t;

  RETURN jsonb_build_object('success', true, 'items', v_items);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_payhere_notifications(TEXT, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_payhere_notifications(TEXT, INTEGER) TO anon, authenticated;

-- 4. Record Verified PayHere Payment as PENDING Order for Manual Admin Approval (Zero Auto-Activation)
CREATE OR REPLACE FUNCTION public.record_pending_payhere_order(
  p_order_id TEXT,
  p_payment_id TEXT DEFAULT NULL,
  p_intent_token TEXT DEFAULT NULL,
  p_md5sig TEXT DEFAULT NULL,
  p_md5sig_verified BOOLEAN DEFAULT false,
  p_status_code INTEGER DEFAULT 2,
  p_full_name TEXT DEFAULT NULL,
  p_whatsapp TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL,
  p_nic TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_package_tier TEXT DEFAULT NULL,
  p_amount NUMERIC DEFAULT NULL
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
  v_pkg_tier TEXT;
  v_full_name TEXT;
  v_whatsapp TEXT;
  v_email TEXT;
  v_nic TEXT;
  v_city TEXT;
  v_amount NUMERIC;
  v_order_id TEXT;
  v_txn_id TEXT;
  v_md5sig TEXT;
  v_verified BOOLEAN;
  v_meta_tags TEXT;
BEGIN
  IF NULLIF(trim(COALESCE(p_order_id, '')), '') IS NULL AND NULLIF(trim(COALESCE(p_payment_id, '')), '') IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'MISSING_REFERENCE');
  END IF;

  SELECT * INTO v_notif
  FROM public.payhere_notifications
  WHERE (
      (NULLIF(trim(COALESCE(p_order_id, '')), '') IS NOT NULL AND order_id = trim(p_order_id))
      OR (NULLIF(trim(COALESCE(p_payment_id, '')), '') IS NOT NULL AND (payment_id = trim(p_payment_id) OR order_id = trim(p_payment_id)))
    )
  ORDER BY received_at DESC
  LIMIT 1;

  v_txn_id := COALESCE(
    NULLIF(trim(COALESCE(p_payment_id, '')), ''),
    NULLIF(v_notif.payment_id, ''),
    NULLIF(trim(COALESCE(p_order_id, '')), ''),
    v_notif.order_id
  );
  v_md5sig := COALESCE(
    NULLIF(trim(COALESCE(p_md5sig, '')), ''),
    NULLIF(COALESCE(v_notif.raw_payload->>'md5sig', ''), '')
  );
  v_verified := COALESCE(p_md5sig_verified, false) OR COALESCE(v_notif.md5sig_verified, false);

  SELECT * INTO v_existing_order
  FROM public.payment_orders
  WHERE transaction_id = v_txn_id
     OR transaction_id = COALESCE(NULLIF(trim(COALESCE(p_order_id, '')), ''), v_notif.order_id)
     OR id = COALESCE(NULLIF(trim(COALESCE(p_order_id, '')), ''), v_notif.order_id)
  ORDER BY submitted_at DESC
  LIMIT 1;

  IF FOUND AND v_existing_order.status = 'approved' THEN
    SELECT * INTO v_existing_student
    FROM public.students
    WHERE lower(COALESCE(username, '')) = lower(COALESCE(v_existing_order.assigned_username, ''))
       OR regexp_replace(COALESCE(whatsapp, ''), '\D', '', 'g') = regexp_replace(COALESCE(v_existing_order.whatsapp, ''), '\D', '', 'g')
    ORDER BY created_at DESC
    LIMIT 1;

    RETURN jsonb_build_object(
      'success', true,
      'already_approved', true,
      'already_activated', true,
      'activated', true,
      'pending_admin_approval', false,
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
      'is_new_student', COALESCE(v_existing_order.is_new_account, false)
    );
  END IF;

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
      ELSE 'silver'
    END
  );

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
    NULLIF(trim(COALESCE(v_notif.raw_payload->>'customer_phone', '')), ''),
    'N/A'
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

  v_meta_tags := '[PAYHERE_METHOD]'
    || CASE WHEN v_md5sig IS NOT NULL THEN '[PH_SIG:' || v_md5sig || ']' ELSE '' END
    || CASE WHEN v_txn_id IS NOT NULL THEN '[PH_PID:' || v_txn_id || ']' ELSE '' END
    || '[PH_SC:' || COALESCE(p_status_code, v_notif.status_code, 2)::TEXT || ']'
    || CASE WHEN v_verified THEN '[PH_VERIFIED:true]' ELSE '' END;

  v_order_id := COALESCE(
    v_existing_order.id,
    CASE
      WHEN NULLIF(trim(COALESCE(p_order_id, '')), '') IS NOT NULL AND trim(p_order_id) LIKE 'ord_%' THEN trim(p_order_id)
      ELSE 'ord_ph_' || replace(gen_random_uuid()::TEXT, '-', '')
    END
  );

  IF v_existing_order.id IS NOT NULL THEN
    UPDATE public.payment_orders
    SET
      status = 'pending',
      payment_method = 'payhere',
      auto_activated = false,
      transaction_id = COALESCE(NULLIF(v_txn_id, ''), transaction_id),
      payhere_signature = COALESCE(v_md5sig, payhere_signature),
      payhere_signature_verified = COALESCE(payhere_signature_verified, false) OR v_verified,
      payhere_payment_id = COALESCE(NULLIF(v_txn_id, ''), payhere_payment_id),
      payhere_status_code = COALESCE(p_status_code, v_notif.status_code, payhere_status_code, 2),
      admin_notes = CASE
        WHEN COALESCE(admin_notes, '') LIKE '%[PH_SIG:%' THEN admin_notes
        ELSE trim(COALESCE(admin_notes, '') || ' ' || v_meta_tags)
      END
    WHERE id = v_existing_order.id;
  ELSE
    INSERT INTO public.payment_orders (
      id, full_name, whatsapp, email, nic, city,
      package_tier, amount, payment_method, transaction_id,
      status, auto_activated, is_new_account, submitted_at,
      payhere_signature, payhere_signature_verified, payhere_payment_id, payhere_status_code,
      admin_notes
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
      'pending',
      false,
      false,
      NOW(),
      v_md5sig,
      v_verified,
      v_txn_id,
      COALESCE(p_status_code, v_notif.status_code, 2),
      v_meta_tags || ' PayHere payment verified — awaiting manual Admin approval'
    );
  END IF;

  IF v_intent.intent_token IS NOT NULL THEN
    UPDATE public.payhere_checkout_intents
    SET activated_order_id = v_order_id
    WHERE intent_token = v_intent.intent_token;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'verified', v_verified,
    'activated', false,
    'already_approved', false,
    'pending_admin_approval', true,
    'order_id', v_order_id,
    'transaction_id', v_txn_id,
    'student_name', v_full_name,
    'whatsapp', v_whatsapp,
    'email', v_email,
    'amount', v_amount,
    'package_tier', v_pkg_tier,
    'paid_at', NOW(),
    'md5sig', v_md5sig,
    'md5sig_verified', v_verified
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_pending_payhere_order(TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_pending_payhere_order(TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC) TO anon, authenticated, service_role;

-- 5. Update legacy RPC wrappers to also require manual Admin approval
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
BEGIN
  RETURN public.record_pending_payhere_order(
    p_order_id,
    p_payment_id,
    p_intent_token,
    NULL,
    true,
    2,
    p_full_name,
    p_whatsapp,
    p_email,
    p_nic,
    p_city,
    p_package_tier,
    p_amount
  );
END;
$$;

REVOKE ALL ON FUNCTION public.auto_activate_payhere_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auto_activate_payhere_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT) TO anon, authenticated, service_role;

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

  IF v_intent.activated_order_id IS NOT NULL THEN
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
        'verified', true,
        'activated', true,
        'already_activated', true,
        'already_approved', true,
        'pending_admin_approval', false,
        'order_id', v_order.id,
        'transaction_id', v_order.transaction_id,
        'student_name', v_order.full_name,
        'username', COALESCE(v_order.assigned_username, v_student.username),
        'whatsapp', v_order.whatsapp,
        'email', v_order.email,
        'amount', v_order.amount,
        'package_tier', v_order.package_tier,
        'package_valid_until', COALESCE(v_student.package_valid_until, 'unlimited'),
        'paid_at', COALESCE(v_order.approved_at, v_order.submitted_at)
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
    RETURN public.record_pending_payhere_order(
      v_notif.order_id,
      v_notif.payment_id,
      v_intent.intent_token,
      NULLIF(COALESCE(v_notif.raw_payload->>'md5sig', ''), ''),
      true,
      2,
      v_intent.full_name,
      v_intent.whatsapp,
      v_intent.email,
      v_intent.nic,
      v_intent.city,
      v_intent.package_tier,
      v_intent.amount
    );
  END IF;

  RETURN jsonb_build_object('success', false, 'activated', false, 'reason', 'VERIFICATION_REQUIRED');
END;
$$;

REVOKE ALL ON FUNCTION public.verify_payhere_intent_status_and_activate(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_payhere_intent_status_and_activate(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;
