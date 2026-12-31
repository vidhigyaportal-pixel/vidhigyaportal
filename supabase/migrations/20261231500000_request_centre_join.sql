-- A signed-in student with no centre can ask to join one. This is for people who
-- sign in with Google, so never see the sign-up form's centre question.

CREATE OR REPLACE FUNCTION public.request_centre_join(_centre_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  -- Students only: staff are placed in centres by admins.
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = v_uid AND role <> 'student'::app_role)
     OR EXISTS (SELECT 1 FROM public.centre_staff WHERE user_id = v_uid) THEN
    RAISE EXCEPTION 'Only students can ask to join a centre';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = v_uid AND centre_id IS NULL) THEN
    RAISE EXCEPTION 'You already belong to a centre';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.centres c
    WHERE c.id = _centre_id AND c.is_published AND c.is_suspended IS NOT TRUE
  ) THEN
    RAISE EXCEPTION 'That centre is not available';
  END IF;

  -- A rejected student may try again, but cannot keep filling a centre's list.
  IF (SELECT count(*) FROM public.centre_join_requests WHERE user_id = v_uid) >= 3 THEN
    RAISE EXCEPTION 'Please ask your centre to add you directly';
  END IF;

  -- One pending request at a time (unique index); asking again changes nothing.
  INSERT INTO public.centre_join_requests (user_id, centre_id)
  VALUES (v_uid, _centre_id)
  ON CONFLICT DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.request_centre_join(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_centre_join(uuid) TO authenticated;
