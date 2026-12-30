-- Fixes permission errors found by the role sign-in test (2026-12-26).

-- 1. live_classes: signed-in users had no SELECT on any column. Grant every column
--    except the join/recording links, which stay behind the functions below.
GRANT SELECT (
  id, title, subject, educator_name, educator_avatar, target_exam, starts_at, ends_at,
  status, created_at, updated_at, description, course_id, max_participants, created_by,
  scheduled_by, cancellation_reason, cancelled_at, cancelled_by, slug, centre_id,
  centre_online_course_id
) ON public.live_classes TO authenticated;

-- Join link for one class: as before, plus centre staff with live class access.
CREATE OR REPLACE FUNCTION public.get_live_class_join_url(_class_id uuid)
RETURNS TABLE(meeting_url text, recording_url text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  RETURN QUERY
  SELECT lc.meeting_url, lc.recording_url
  FROM public.live_classes lc
  WHERE lc.id = _class_id
    AND (
      lc.created_by = auth.uid()
      OR public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'super_admin'::app_role)
      OR public.has_role(auth.uid(), 'teacher'::app_role)
      OR (lc.centre_id IS NOT NULL
          AND public.has_permission(auth.uid(), 'live_classes', 'view', lc.centre_id))
      OR EXISTS (
        SELECT 1 FROM public.live_class_attendance a
        WHERE a.class_id = lc.id AND a.user_id = auth.uid()
      )
      OR (
        lc.course_id IS NOT NULL AND EXISTS (
          SELECT 1 FROM public.enrollments e
          WHERE e.course_id = lc.course_id AND e.user_id = auth.uid() AND e.is_active = true
        )
      )
    );
END;
$$;

-- Links for the admin list, so editing a class keeps its existing link.
CREATE OR REPLACE FUNCTION public.admin_live_class_urls()
RETURNS TABLE(id uuid, meeting_url text, recording_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT lc.id, lc.meeting_url, lc.recording_url
  FROM public.live_classes lc
  WHERE public.is_admin_or_super(auth.uid())
     OR (lc.centre_id IS NOT NULL
         AND public.has_permission(auth.uid(), 'live_classes', 'edit', lc.centre_id));
$$;
REVOKE ALL ON FUNCTION public.admin_live_class_urls() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_live_class_urls() TO authenticated, service_role;

-- 2. alumni_submissions: contact columns are hidden from the Data API, so admins
--    read the full rows through a role-checked function.
CREATE OR REPLACE FUNCTION public.admin_list_alumni_submissions()
RETURNS SETOF public.alumni_submissions
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.alumni_submissions
  WHERE public.is_admin_or_super(auth.uid())
  ORDER BY created_at DESC;
$$;
REVOKE ALL ON FUNCTION public.admin_list_alumni_submissions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_alumni_submissions() TO authenticated, service_role;

-- 3. Study streak: own data only (admins may read anyone's).
CREATE OR REPLACE FUNCTION public.get_user_streak(_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  streak INT := 0;
  check_date DATE := CURRENT_DATE;
  has_session BOOLEAN;
BEGIN
  IF _user_id IS DISTINCT FROM auth.uid() AND NOT public.is_admin_or_super(auth.uid()) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  LOOP
    SELECT EXISTS (
      SELECT 1 FROM public.study_sessions
      WHERE user_id = _user_id AND session_date = check_date
    ) INTO has_session;
    IF NOT has_session THEN
      -- Allow today's gap (count from yesterday) only on the first iteration
      IF streak = 0 AND check_date = CURRENT_DATE THEN
        check_date := check_date - 1;
        CONTINUE;
      END IF;
      EXIT;
    END IF;
    streak := streak + 1;
    check_date := check_date - 1;
  END LOOP;
  RETURN streak;
END;
$$;
REVOKE ALL ON FUNCTION public.get_user_streak(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_streak(uuid) TO authenticated, service_role;

-- 4. Re-attempt check: own data only (admins may read anyone's).
CREATE OR REPLACE FUNCTION public.can_reattempt_test(_user_id uuid, _test_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (_user_id = auth.uid() OR public.is_admin_or_super(auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.test_reattempt_requests
      WHERE user_id = _user_id
        AND test_id = _test_id
        AND status = 'approved'
        AND consumed_at IS NULL
        AND (decided_at IS NULL OR decided_at > now() - interval '30 days')
    );
$$;
REVOKE ALL ON FUNCTION public.can_reattempt_test(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_reattempt_test(uuid, uuid) TO authenticated, service_role;

-- 5. Test rank: the function already checks who is asking; it only lacked the grant.
GRANT EXECUTE ON FUNCTION public.get_test_rank(uuid) TO authenticated;

-- 6. Test series registrations: the item columns live in order_items, not orders.
CREATE OR REPLACE FUNCTION public.admin_get_test_series_order_registrations()
RETURNS TABLE(order_id uuid, item_id uuid, item_title text, amount numeric, created_at timestamptz,
              order_status text, user_id uuid, full_name text, email text, phone text,
              class_level text, target_exam text, city text, state text, parent_phone text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin_or_super(auth.uid()) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;

  RETURN QUERY
  SELECT
    o.id,
    oi.item_id::uuid,
    oi.item_title::text,
    (oi.unit_price * oi.quantity)::numeric,
    o.created_at,
    o.status::text,
    o.user_id,
    COALESCE(p.full_name, au.raw_user_meta_data->>'full_name')::text,
    au.email::text,
    COALESCE(p.phone, au.raw_user_meta_data->>'phone')::text,
    p.class_level::text,
    p.target_exam::text,
    p.city::text,
    p.state::text,
    p.parent_phone::text
  FROM public.order_items oi
  JOIN public.orders o ON o.id = oi.order_id
  JOIN auth.users au ON au.id = o.user_id
  LEFT JOIN public.profiles p ON p.user_id = o.user_id
  WHERE oi.item_type::text = 'test_series'
  ORDER BY o.created_at DESC;
END;
$$;
