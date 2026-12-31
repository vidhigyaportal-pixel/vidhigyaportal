-- Centre approval for self sign-ups, and the last old site name.
--
-- A sign-up that says "I study at this centre" now creates a request. The student
-- stays outside the centre until HQ or that centre's staff approve it. Accounts
-- created by staff set profiles.centre_id on the server and are not affected.

CREATE TABLE IF NOT EXISTS public.centre_join_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  centre_id uuid NOT NULL REFERENCES public.centres(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by uuid
);

CREATE UNIQUE INDEX IF NOT EXISTS centre_join_requests_one_pending
  ON public.centre_join_requests (user_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS centre_join_requests_pending_by_centre
  ON public.centre_join_requests (centre_id, created_at) WHERE status = 'pending';

ALTER TABLE public.centre_join_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.centre_join_requests FROM anon, authenticated;
GRANT SELECT ON public.centre_join_requests TO authenticated;
GRANT ALL ON public.centre_join_requests TO service_role;

-- Students read their own request. Staff go through the functions below.
DROP POLICY IF EXISTS "Students view their own centre request" ON public.centre_join_requests;
CREATE POLICY "Students view their own centre request"
  ON public.centre_join_requests FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.can_decide_centre_request(_centre_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    -- HQ: super admins, and admins whose role allows editing students.
    (public.is_admin_or_super(auth.uid())
       AND public.has_permission(auth.uid(), 'students', 'edit', NULL::uuid))
    -- That centre's own staff, while the centre is active.
    OR (public.has_permission(auth.uid(), 'students', 'edit', _centre_id)
       AND NOT public.is_centre_suspended_for_user(auth.uid()))
  )
$$;

CREATE OR REPLACE FUNCTION public.list_centre_join_requests()
RETURNS TABLE (
  id uuid, user_id uuid, centre_id uuid, full_name text, phone text, email text,
  class_level text, target_exam text, city text, created_at timestamptz
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT r.id, r.user_id, r.centre_id, p.full_name, p.phone, u.email::text,
         p.class_level, p.target_exam, p.city, r.created_at
  FROM public.centre_join_requests r
  JOIN public.profiles p ON p.user_id = r.user_id
  JOIN auth.users u ON u.id = r.user_id
  WHERE r.status = 'pending'
    AND p.centre_id IS NULL
    -- Unverified sign-ups are not shown, so nobody can flood a centre's list.
    AND (u.email_confirmed_at IS NOT NULL OR u.phone_confirmed_at IS NOT NULL)
    AND public.can_decide_centre_request(r.centre_id)
  ORDER BY r.created_at
  LIMIT 500
$$;

CREATE OR REPLACE FUNCTION public.decide_centre_join_request(_request_id uuid, _approve boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_request public.centre_join_requests%ROWTYPE;
  v_current_centre uuid;
  v_roll text;
BEGIN
  SELECT * INTO v_request FROM public.centre_join_requests WHERE id = _request_id FOR UPDATE;

  -- One message for "no such request" and "not yours".
  IF NOT FOUND OR NOT public.can_decide_centre_request(v_request.centre_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF v_request.status <> 'pending' THEN
    RAISE EXCEPTION 'This request has already been decided';
  END IF;

  IF _approve THEN
    SELECT p.centre_id, p.roll_number INTO v_current_centre, v_roll
    FROM public.profiles p WHERE p.user_id = v_request.user_id FOR UPDATE;

    IF v_current_centre IS NOT NULL AND v_current_centre <> v_request.centre_id THEN
      RAISE EXCEPTION 'This student already belongs to another centre';
    END IF;

    -- Same rule as staff-created students: franchise centres with codes get a roll number.
    IF NULLIF(trim(v_roll), '') IS NULL AND EXISTS (
      SELECT 1 FROM public.centres c
      WHERE c.id = v_request.centre_id AND c.is_hq IS NOT TRUE
        AND c.city_code IS NOT NULL AND c.centre_code IS NOT NULL
    ) THEN
      v_roll := public.assign_roll_number(v_request.centre_id);
    END IF;

    UPDATE public.profiles
    SET centre_id = v_request.centre_id, is_offline_student = true, roll_number = v_roll
    WHERE user_id = v_request.user_id;
  END IF;

  UPDATE public.centre_join_requests
  SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,
      decided_at = now(),
      decided_by = auth.uid()
  WHERE id = _request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.can_decide_centre_request(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_centre_join_requests() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.decide_centre_join_request(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_centre_join_requests() TO authenticated;
GRANT EXECUTE ON FUNCTION public.decide_centre_join_request(uuid, boolean) TO authenticated;

-- Sign-up: the centre sent by the browser becomes a request, never a membership.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_centre_id uuid := NULL;
  v_class_level text := NULLIF(trim(NEW.raw_user_meta_data ->> 'class_level'), '');
BEGIN
  BEGIN
    v_centre_id := NULLIF(
      COALESCE(NEW.raw_user_meta_data ->> 'centre_id', NEW.raw_user_meta_data ->> 'center_id'),
      ''
    )::uuid;
  EXCEPTION WHEN OTHERS THEN
    v_centre_id := NULL;
  END;

  INSERT INTO public.profiles (
    user_id, full_name, phone, phone_e164, phone_verified, avatar_url,
    target_exam, class_level, city, country
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', ''),
    NEW.raw_user_meta_data ->> 'phone',
    CASE WHEN NEW.raw_user_meta_data ->> 'phone' ~ '^\\+91[6-9][0-9]{9}$' THEN NEW.raw_user_meta_data ->> 'phone' END,
    false,
    NEW.raw_user_meta_data ->> 'avatar_url',
    NEW.raw_user_meta_data ->> 'target_exam', v_class_level,
    NEW.raw_user_meta_data ->> 'city', NEW.raw_user_meta_data ->> 'country'
  )
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'student'::app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  IF v_centre_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.centres c
    WHERE c.id = v_centre_id AND c.is_published AND c.is_suspended IS NOT TRUE
  ) THEN
    INSERT INTO public.centre_join_requests (user_id, centre_id)
    VALUES (NEW.id, v_centre_id)
    ON CONFLICT DO NOTHING;
  END IF;

  IF v_class_level IS NOT NULL THEN
    INSERT INTO public.enrollments (user_id, course_id, expires_at)
    SELECT NEW.id, c.id, c.end_date::timestamptz
    FROM public.courses c
    WHERE c.is_published = true
      AND c.price = 0
      AND lower(trim(c.education_level)) = lower(v_class_level)
    ON CONFLICT (user_id, course_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- A client inserting its own profile row cannot choose a membership either.
CREATE OR REPLACE FUNCTION public.guard_client_profile_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated')
     AND NEW.user_id = auth.uid()
     AND NOT public.is_admin_or_super(auth.uid()) THEN
    NEW.centre_id := NULL;
    NEW.is_offline_student := false;
    NEW.school_id := NULL;
    NEW.batch_id := NULL;
    NEW.roll_number := NULL;
    NEW.is_suspended := false;
    NEW.student_status := 'active';
    NEW.plan := 'Free';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS a_guard_client_profile_insert ON public.profiles;
CREATE TRIGGER a_guard_client_profile_insert
  BEFORE INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_client_profile_insert();

-- Old site name left in the settings table.
ALTER TABLE public.platform_settings ALTER COLUMN site_name SET DEFAULT 'Vidhigya';
UPDATE public.platform_settings SET site_name = 'Vidhigya' WHERE site_name = 'Arke';
