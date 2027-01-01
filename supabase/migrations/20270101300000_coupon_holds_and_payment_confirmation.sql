-- Coupon holds for unpaid checkouts, and one-step payment confirmation shared by
-- the Cashfree webhook and the return page. Apply before deploying those functions.

-- A pending redemption counts against the coupon's limits until this time.
ALTER TABLE public.coupon_redemptions ADD COLUMN IF NOT EXISTS reserved_until timestamptz;

CREATE OR REPLACE FUNCTION public.validate_coupon(
  p_code text,
  p_scope text,
  p_subtotal numeric,
  p_user_id uuid DEFAULT NULL,
  p_identifier text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c public.coupons%ROWTYPE;
  v_paid integer;
  v_held integer;
  v_user_used integer;
  v_discount numeric;
BEGIN
  SELECT * INTO c FROM public.coupons WHERE code = upper(btrim(coalesce(p_code, '')));
  IF NOT FOUND OR NOT c.is_active THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Invalid coupon code');
  END IF;
  IF NOT (p_scope = ANY (c.applicable_scope)) THEN
    RETURN jsonb_build_object('valid', false, 'message', 'This coupon is not valid for this purchase');
  END IF;
  IF c.valid_from IS NOT NULL AND now() < c.valid_from THEN
    RETURN jsonb_build_object('valid', false, 'message', 'This coupon is not active yet');
  END IF;
  IF c.valid_until IS NOT NULL AND now() > c.valid_until THEN
    RETURN jsonb_build_object('valid', false, 'message', 'This coupon has expired');
  END IF;

  IF c.usage_limit IS NOT NULL THEN
    -- The caller's own holds are left to reserve_coupon, so a retry is not refused here.
    SELECT count(*) FILTER (WHERE status = 'confirmed'),
           count(*) FILTER (WHERE status = 'pending'
             AND coalesce(reserved_until, created_at + interval '45 minutes') > now()
             AND NOT coalesce(user_id = p_user_id, false)
             AND NOT coalesce(lower(identifier) = lower(p_identifier), false))
      INTO v_paid, v_held
      FROM public.coupon_redemptions WHERE coupon_id = c.id;
    IF v_paid >= c.usage_limit THEN
      RETURN jsonb_build_object('valid', false, 'message', 'This coupon has reached its usage limit');
    END IF;
    IF v_paid + v_held >= c.usage_limit THEN
      RETURN jsonb_build_object('valid', false, 'message', 'This coupon is in use in another checkout. Please try again later.');
    END IF;
  END IF;

  IF p_user_id IS NOT NULL OR p_identifier IS NOT NULL THEN
    SELECT count(*) INTO v_user_used
      FROM public.coupon_redemptions
      WHERE coupon_id = c.id AND status = 'confirmed'
        AND ((p_user_id IS NOT NULL AND user_id = p_user_id)
          OR (p_identifier IS NOT NULL AND lower(identifier) = lower(p_identifier)));
    IF v_user_used >= c.per_user_limit THEN
      RETURN jsonb_build_object('valid', false, 'message', 'You have already used this coupon');
    END IF;
  END IF;

  IF c.discount_type = 'percent' THEN
    v_discount := round(p_subtotal * c.discount_value / 100, 2);
    IF c.max_discount_amount IS NOT NULL THEN
      v_discount := least(v_discount, c.max_discount_amount);
    END IF;
  ELSE
    v_discount := c.discount_value;
  END IF;
  v_discount := greatest(0, least(v_discount, p_subtotal));

  RETURN jsonb_build_object(
    'valid', true,
    'message', 'Coupon applied',
    'coupon_id', c.id,
    'code', c.code,
    'discount_amount', v_discount
  );
END;
$$;

REVOKE ALL ON FUNCTION public.validate_coupon(text, text, numeric, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_coupon(text, text, numeric, uuid, text) TO service_role;

-- Checks the limits and records (or renews) the hold for one order or registration.
-- "held" in a refusal means only unpaid holds stand in the way.
CREATE OR REPLACE FUNCTION public.reserve_coupon(
  p_coupon_id uuid,
  p_discount numeric,
  p_order_id uuid DEFAULT NULL,
  p_boost_registration_id uuid DEFAULT NULL,
  p_user_id uuid DEFAULT NULL,
  p_identifier text DEFAULT NULL,
  p_hold_minutes integer DEFAULT 45
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c public.coupons%ROWTYPE;
  r public.coupon_redemptions%ROWTYPE;
  v_paid integer;
  v_all integer;
  v_user_paid integer;
  v_user_all integer;
BEGIN
  IF (p_order_id IS NULL) = (p_boost_registration_id IS NULL) THEN
    RAISE EXCEPTION 'Give an order or a registration';
  END IF;

  -- One reservation per coupon at a time.
  SELECT * INTO c FROM public.coupons WHERE id = p_coupon_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'held', false, 'message', 'Invalid coupon code');
  END IF;

  SELECT * INTO r FROM public.coupon_redemptions
    WHERE coupon_id = c.id AND (order_id = p_order_id OR boost_registration_id = p_boost_registration_id)
    LIMIT 1;
  IF r.status = 'confirmed' THEN
    RETURN jsonb_build_object('ok', true);
  END IF;

  WITH used AS (
    SELECT status = 'confirmed' AS paid,
           coalesce(user_id = p_user_id, false)
             OR coalesce(lower(identifier) = lower(p_identifier), false) AS mine
    FROM public.coupon_redemptions
    WHERE coupon_id = c.id
      AND id IS DISTINCT FROM r.id
      AND (status = 'confirmed'
        OR (status = 'pending' AND coalesce(reserved_until, created_at + interval '45 minutes') > now()))
  )
  SELECT count(*) FILTER (WHERE paid), count(*),
         count(*) FILTER (WHERE paid AND mine), count(*) FILTER (WHERE mine)
    INTO v_paid, v_all, v_user_paid, v_user_all
    FROM used;

  IF v_user_paid >= c.per_user_limit THEN
    RETURN jsonb_build_object('ok', false, 'held', false, 'message', 'You have already used this coupon');
  END IF;
  IF c.usage_limit IS NOT NULL AND v_paid >= c.usage_limit THEN
    RETURN jsonb_build_object('ok', false, 'held', false, 'message', 'This coupon has reached its usage limit');
  END IF;
  IF v_user_all >= c.per_user_limit OR (c.usage_limit IS NOT NULL AND v_all >= c.usage_limit) THEN
    RETURN jsonb_build_object('ok', false, 'held', true,
      'message', 'This coupon is in use in another checkout. Please try again later.');
  END IF;

  IF r.id IS NULL THEN
    INSERT INTO public.coupon_redemptions
      (coupon_id, user_id, identifier, order_id, boost_registration_id, discount_amount, status, reserved_until)
    VALUES
      (c.id, p_user_id, p_identifier, p_order_id, p_boost_registration_id, p_discount, 'pending',
       now() + make_interval(mins => p_hold_minutes));
  ELSE
    UPDATE public.coupon_redemptions
      SET status = 'pending', reserved_until = now() + make_interval(mins => p_hold_minutes)
      WHERE id = r.id;
  END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_coupon(uuid, numeric, uuid, uuid, uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_coupon(uuid, numeric, uuid, uuid, uuid, text, integer) TO service_role;

-- Marks an order paid and applies everything that follows, in one transaction.
-- Returns true only to the caller that made the change.
CREATE OR REPLACE FUNCTION public.confirm_order_payment(p_order_id uuid, p_payment_id text DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  o public.orders%ROWTYPE;
  it record;
BEGIN
  UPDATE public.orders SET status = 'paid'
    WHERE id = p_order_id AND status IN ('pending', 'failed', 'cancelled')
    RETURNING * INTO o;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  UPDATE public.coupon_redemptions SET status = 'confirmed' WHERE order_id = o.id;

  UPDATE public.course_enquiries
    SET payment_status = 'paid', payment_id = p_payment_id, paid_at = now(), status = 'converted'
    WHERE payment_order_id = o.id::text;

  FOR it IN SELECT item_type, item_id, item_title FROM public.order_items WHERE order_id = o.id LOOP
    IF it.item_type = 'course' THEN
      -- Access runs to the end of the course's last day (UTC).
      INSERT INTO public.enrollments
        (user_id, course_id, is_active, expires_at, last_accessed_at, centre_id, offering_id)
      SELECT o.user_id, cr.id, true, (cr.end_date + time '23:59:59') AT TIME ZONE 'UTC', now(),
             o.resolved_centre_id, o.resolved_offering_id
        FROM public.courses cr WHERE cr.id = it.item_id
      ON CONFLICT (user_id, course_id) DO UPDATE SET
        is_active = true,
        expires_at = EXCLUDED.expires_at,
        last_accessed_at = EXCLUDED.last_accessed_at,
        centre_id = EXCLUDED.centre_id,
        offering_id = EXCLUDED.offering_id;
    END IF;

    INSERT INTO public.notifications (user_id, title, body, type, link)
    VALUES (
      o.user_id,
      'Payment successful',
      'Your payment for ' || it.item_title || ' is confirmed.',
      CASE WHEN it.item_type = 'course' THEN 'course' ELSE 'order' END,
      CASE WHEN it.item_type = 'course' THEN '/my-courses' ELSE '/orders' END
    );
  END LOOP;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_order_payment(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_order_payment(uuid, text) TO service_role;

-- The same for a BOOST registration.
CREATE OR REPLACE FUNCTION public.confirm_boost_payment(p_registration_id uuid, p_payment_id text DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.boost_registrations
    SET payment_status = 'paid', status = 'confirmed', paid_at = now(),
        payment_ref = coalesce(p_payment_id, payment_ref)
    WHERE id = p_registration_id AND payment_status IN ('pending', 'failed');
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  UPDATE public.coupon_redemptions SET status = 'confirmed' WHERE boost_registration_id = p_registration_id;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_boost_payment(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_boost_payment(uuid, text) TO service_role;
