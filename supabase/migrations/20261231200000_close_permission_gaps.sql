-- Permission gaps found by comparing every client call with the live catalog
-- (2026-12-31). Part A fixes things the app needs that were denied; part B closes
-- things that were wrongly open. Safe to run more than once.

-- ===========================================================================
-- A. Needed by the app, but denied
-- ===========================================================================

-- A1. The app uploads to these two buckets (and policies already exist for them),
--     but neither was ever created on this project: every upload fails.
INSERT INTO storage.buckets (id, name, public)
VALUES ('question-images', 'question-images', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('test-solutions', 'test-solutions', false, 20971520, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- A2. Centre carousel: the public policy sub-queried centre_staff, which anon may
--     not read, so signed-out visitors got "permission denied" on centre pages.
ALTER POLICY "Public can view active centre carousel banners" ON public.centre_carousel_banners
  USING (
    is_active = true
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role)
    OR public.is_centre_staff(auth.uid(), centre_id)
  );

-- A3. Centre staff can create their own offline courses and tests, but could not
--     upload the files that belong to them. Paths start with the course / test id.
DROP POLICY IF EXISTS "Centre staff manage own course files" ON storage.objects;
CREATE POLICY "Centre staff manage own course files" ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'course-resources'
    AND EXISTS (
      SELECT 1 FROM public.courses c
      WHERE c.id::text = (storage.foldername(objects.name))[1]
        AND c.centre_id IS NOT NULL AND c.is_global = false
        AND public.has_permission(auth.uid(), 'courses', 'edit', c.centre_id))
  )
  WITH CHECK (
    bucket_id = 'course-resources'
    AND EXISTS (
      SELECT 1 FROM public.courses c
      WHERE c.id::text = (storage.foldername(objects.name))[1]
        AND c.centre_id IS NOT NULL AND c.is_global = false
        AND public.has_permission(auth.uid(), 'courses', 'edit', c.centre_id))
  );

DROP POLICY IF EXISTS "Centre staff manage own test solutions" ON storage.objects;
CREATE POLICY "Centre staff manage own test solutions" ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'test-solutions'
    AND EXISTS (
      SELECT 1 FROM public.tests t
      WHERE t.id::text = (storage.foldername(objects.name))[1]
        AND t.centre_id IS NOT NULL
        AND public.centre_may_write_test(t.centre_id, t.is_global)
        AND public.has_permission(auth.uid(), 'test_platform', 'edit', t.centre_id))
  )
  WITH CHECK (
    bucket_id = 'test-solutions'
    AND EXISTS (
      SELECT 1 FROM public.tests t
      WHERE t.id::text = (storage.foldername(objects.name))[1]
        AND t.centre_id IS NOT NULL
        AND public.centre_may_write_test(t.centre_id, t.is_global)
        AND public.has_permission(auth.uid(), 'test_platform', 'edit', t.centre_id))
  );

-- A4. "Undo import" by centre staff deleted the questions, then silently kept the
--     batch record (no DELETE policy), while the screen reported success.
DROP POLICY IF EXISTS "Centre staff delete own import batches" ON public.question_import_batches;
CREATE POLICY "Centre staff delete own import batches" ON public.question_import_batches
  FOR DELETE TO authenticated
  USING (uploaded_by = auth.uid() AND public.is_any_centre_staff(auth.uid()));

-- A5. The Question Reports tab was always empty for centre staff, even for reports
--     about their own centre's tests.
DROP POLICY IF EXISTS "Centre staff view reports on own tests" ON public.test_question_reports;
CREATE POLICY "Centre staff view reports on own tests" ON public.test_question_reports
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.tests t
    WHERE t.id = test_question_reports.test_id AND t.centre_id IS NOT NULL
      AND public.has_permission(auth.uid(), 'test_platform', 'view', t.centre_id)));

DROP POLICY IF EXISTS "Centre staff update reports on own tests" ON public.test_question_reports;
CREATE POLICY "Centre staff update reports on own tests" ON public.test_question_reports
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.tests t
    WHERE t.id = test_question_reports.test_id AND t.centre_id IS NOT NULL
      AND public.has_permission(auth.uid(), 'test_platform', 'edit', t.centre_id)))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.tests t
    WHERE t.id = test_question_reports.test_id AND t.centre_id IS NOT NULL
      AND public.has_permission(auth.uid(), 'test_platform', 'edit', t.centre_id)));

-- ===========================================================================
-- B. Wrongly open
-- ===========================================================================

-- B1. A student could read the answer key as soon as they submitted, even while
--     the exam was still running. Students now wait for result release, the same
--     rule get_attempt_response_sheet already applies. Staff are unchanged.
CREATE OR REPLACE FUNCTION public.get_test_question_answers(_test_id uuid)
RETURNS TABLE(id uuid, correct_answer jsonb, explanation text, numerical_answer numeric,
              question_type text, tolerance numeric, numerical_answers numeric[],
              answer_count smallint, answer_order_matters boolean, answer_match_mode text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
#variable_conflict use_column
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role)
    OR public.has_role(auth.uid(), 'teacher'::app_role)
    OR EXISTS (
      SELECT 1
      FROM public.test_attempts ta
      JOIN public.profiles p ON p.user_id = ta.user_id
      WHERE ta.test_id = _test_id
        AND p.centre_id IS NOT NULL
        AND public.has_permission(auth.uid(), 'test_platform', 'view', p.centre_id))
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.test_attempts ta
      WHERE ta.test_id = _test_id AND ta.user_id = auth.uid()
        AND ta.status IN ('submitted', 'auto_submitted')
    ) THEN
      RAISE EXCEPTION 'Must submit test before viewing answers';
    END IF;
    IF public.test_results_released(_test_id) IS NOT TRUE THEN
      RAISE EXCEPTION 'Answers are available once results are released';
    END IF;
  END IF;
  RETURN QUERY
  SELECT q.id, q.correct_answer, q.explanation, q.numerical_answer, q.question_type, q.tolerance,
         q.numerical_answers, q.answer_count, q.answer_order_matters, q.answer_match_mode
  FROM public.test_questions q
  WHERE q.test_id = _test_id;
END;
$function$;

-- B2. The "test is open" rule existed only in the browser: a student could start an
--     attempt on a draft, future or closed test through the API (and so join a
--     leaderboard after the answers were out). 5 minutes of slack for clock skew.
--     SECURITY INVOKER, like the other guard triggers, so staff re-opens still work.
CREATE OR REPLACE FUNCTION public.guard_client_attempt_start()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated')
     AND NEW.test_id IS NOT NULL
     AND NOT public.is_admin_or_super(auth.uid())
     AND NOT public.is_any_centre_staff(auth.uid())
     AND NOT EXISTS (
       SELECT 1 FROM public.tests t
       WHERE t.id = NEW.test_id
         AND t.is_published
         AND (t.starts_at IS NULL OR now() >= t.starts_at - interval '5 minutes')
         AND (t.ends_at IS NULL OR now() <= t.ends_at + interval '5 minutes')
         AND (t.starts_at IS NULL OR COALESCE(t.open_window_minutes, 0) <= 0
              OR now() <= t.starts_at + make_interval(mins => t.open_window_minutes + 5)))
  THEN
    RAISE EXCEPTION 'This test is not open';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS b_guard_client_attempt_start ON public.test_attempts;
CREATE TRIGGER b_guard_client_attempt_start
  BEFORE INSERT ON public.test_attempts
  FOR EACH ROW EXECUTE FUNCTION public.guard_client_attempt_start();

-- B3. A finished attempt is read-only, but this function could still change its
--     answers for the student who owns it.
CREATE OR REPLACE FUNCTION public.restore_attempt_from_snapshot(_attempt_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_attempt RECORD;
  v_snap RECORD;
  v_merged jsonb;
  v_merged_status jsonb;
  v_added int := 0;
  k text;
BEGIN
  SELECT * INTO v_attempt FROM public.test_attempts WHERE id = _attempt_id;
  IF v_attempt IS NULL THEN RAISE EXCEPTION 'Attempt not found'; END IF;
  IF v_attempt.user_id IS DISTINCT FROM auth.uid() AND NOT public.is_admin_or_super(auth.uid()) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF v_attempt.status IS DISTINCT FROM 'in_progress' AND NOT public.is_admin_or_super(auth.uid()) THEN
    RETURN jsonb_build_object('restored', 0, 'reason', 'not_in_progress');
  END IF;
  SELECT * INTO v_snap
  FROM public.test_attempt_answer_snapshots
  WHERE attempt_id = _attempt_id
  ORDER BY saved_at DESC
  LIMIT 1;
  IF v_snap IS NULL THEN
    RETURN jsonb_build_object('restored', 0, 'reason', 'no snapshot');
  END IF;
  v_merged := COALESCE(v_attempt.answers, '{}'::jsonb);
  v_merged_status := COALESCE(v_attempt.question_statuses, '{}'::jsonb);
  FOR k IN SELECT jsonb_object_keys(COALESCE(v_snap.answers, '{}'::jsonb)) LOOP
    IF public._jsonb_answer_has_selection(v_snap.answers -> k)
       AND NOT public._jsonb_answer_has_selection(v_merged -> k) THEN
      v_merged := jsonb_set(v_merged, ARRAY[k], v_snap.answers -> k, true);
      v_added := v_added + 1;
      IF v_snap.question_statuses ? k THEN
        v_merged_status := jsonb_set(v_merged_status, ARRAY[k], v_snap.question_statuses -> k, true);
      END IF;
    END IF;
  END LOOP;
  IF v_added > 0 THEN
    UPDATE public.test_attempts
    SET answers = v_merged, question_statuses = v_merged_status
    WHERE id = _attempt_id;
  END IF;
  RETURN jsonb_build_object('restored', v_added, 'snapshot_at', v_snap.saved_at);
END;
$function$;

-- B4. Any "admin" could make themselves (or anyone) super_admin with one RPC call.
--     Only a super admin may grant or remove admin / super_admin, the same rule
--     the manage-admin edge function applies.
CREATE OR REPLACE FUNCTION public.admin_set_user_role(_user_id uuid, _role app_role)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  IF NOT (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF NOT has_role(auth.uid(), 'super_admin'::app_role)
     AND (_role IN ('admin'::app_role, 'super_admin'::app_role)
          OR has_role(_user_id, 'admin'::app_role)
          OR has_role(_user_id, 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'Only a super admin can grant or remove admin roles';
  END IF;
  DELETE FROM public.user_roles WHERE user_id = _user_id;
  INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, _role);
END;
$function$;

-- B5. Centre staff got names and roll numbers of every centre's absent students.
--     Scope them to their own centre, as admin_test_result_sheet does.
CREATE OR REPLACE FUNCTION public.admin_test_not_attempted(_test_id uuid)
RETURNS TABLE(user_id uuid, full_name text, roll_number text, batch_id uuid, batch_name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
#variable_conflict use_column
DECLARE
  v_test RECORD;
  v_scoped boolean;
  v_caller_centre_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT (
    public.is_admin_or_super(auth.uid())
    OR public.has_role(auth.uid(), 'teacher'::app_role)
    OR public.has_role(auth.uid(), 'center_admin'::app_role)
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  v_scoped := public.has_role(auth.uid(), 'center_admin'::app_role)
              AND NOT public.is_admin_or_super(auth.uid())
              AND NOT public.has_role(auth.uid(), 'teacher'::app_role);
  IF v_scoped THEN
    SELECT cs.centre_id INTO v_caller_centre_id
    FROM public.centre_staff cs
    WHERE cs.user_id = auth.uid()
    ORDER BY cs.created_at ASC
    LIMIT 1;
    IF v_caller_centre_id IS NULL THEN
      RAISE EXCEPTION 'No centre assigned to this account';
    END IF;
  END IF;

  SELECT * INTO v_test FROM public.tests t WHERE t.id = _test_id;
  IF v_test IS NULL THEN RAISE EXCEPTION 'Test not found'; END IF;

  IF v_test.cbt_allowed_batch_ids IS NULL
     OR array_length(v_test.cbt_allowed_batch_ids, 1) IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    p.user_id,
    NULLIF(trim(p.full_name), '')::text AS full_name,
    NULLIF(trim(p.roll_number), '')::text AS roll_number,
    mb.mbid,
    COALESCE(NULLIF(trim(cb.name), ''), NULLIF(trim(cb.code), ''))::text AS batch_name
  FROM public.profiles p
  CROSS JOIN LATERAL (
    SELECT sb.batch_id AS mbid
    FROM public.student_batches sb
    WHERE sb.user_id = p.user_id
      AND sb.batch_id = ANY(v_test.cbt_allowed_batch_ids)
    ORDER BY (sb.batch_id IS NOT DISTINCT FROM p.batch_id) DESC, sb.created_at
    LIMIT 1
  ) mb
  LEFT JOIN public.course_batches cb ON cb.id = mb.mbid
  WHERE p.user_id IS NOT NULL
    AND (NOT v_scoped OR p.centre_id = v_caller_centre_id)
    AND NOT EXISTS (
      SELECT 1 FROM public.test_attempts ta
      WHERE ta.test_id = _test_id AND ta.user_id = p.user_id
    )
  ORDER BY cb.name NULLS LAST, p.roll_number NULLS LAST, p.full_name NULLS LAST;
END;
$function$;

-- B6. Anyone, signed out, could post an alumni story already marked "approved",
--     which publishes it on the public page without moderation.
CREATE OR REPLACE FUNCTION public.guard_client_alumni_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND NOT public.is_admin_or_super(auth.uid()) THEN
    NEW.status := 'pending';
    NEW.verified := false;
    NEW.admin_notes := NULL;
    NEW.reviewed_by := NULL;
    NEW.reviewed_at := NULL;
    NEW.published_topper_id := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS a_guard_client_alumni_insert ON public.alumni_submissions;
CREATE TRIGGER a_guard_client_alumni_insert
  BEFORE INSERT ON public.alumni_submissions
  FOR EACH ROW EXECUTE FUNCTION public.guard_client_alumni_insert();

-- B7. The public course enquiry could be inserted as already paid.
CREATE OR REPLACE FUNCTION public.guard_client_course_enquiry_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND NOT public.is_admin_or_super(auth.uid()) THEN
    NEW.payment_status := 'pending';
    NEW.payment_order_id := NULL;
    NEW.payment_id := NULL;
    NEW.paid_at := NULL;
    NEW.status := 'new';
    NEW.admin_notes := NULL;
    IF NEW.user_id IS NOT NULL THEN
      NEW.user_id := auth.uid();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS a_guard_client_course_enquiry_insert ON public.course_enquiries;
CREATE TRIGGER a_guard_client_course_enquiry_insert
  BEFORE INSERT ON public.course_enquiries
  FOR EACH ROW EXECUTE FUNCTION public.guard_client_course_enquiry_insert();

-- B8. Any signed-in user could write into any class chat, flagged as the teacher.
ALTER POLICY "Users send own messages" ON public.live_class_messages
  WITH CHECK (
    auth.uid() = user_id
    AND public.can_join_live_class(class_id)
    AND (is_teacher = false OR public.is_admin_or_super(auth.uid()))
  );

-- B9. Every signed-in user could read the whole lecture library, including video
--     links of paid courses. The app does not read this table as a student.
DROP POLICY IF EXISTS "Authenticated can view lecture bucket" ON public.lecture_bucket;

-- B10. Quiz answers were readable before attempting. Same column rule as
--      chapter_quiz_questions and test_questions.
REVOKE SELECT ON public.subtopic_quiz_questions FROM anon, authenticated;
GRANT SELECT (
  id, quiz_id, question_text, option_a, option_b, option_c, option_d,
  marks, negative_marks, position
) ON public.subtopic_quiz_questions TO authenticated;

-- B11. Course access ends on enrollments.expires_at (CONTEXT.md, "Course
--      validity"), but these checks only looked at is_active.
ALTER POLICY "Enrolled or staff view course pdfs" ON public.course_pdfs
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role)
    OR public.has_role(auth.uid(), 'teacher'::app_role)
    OR public.has_course_access(auth.uid(), course_id)
  );

ALTER POLICY "Enrolled or staff can view published resource metadata" ON public.course_resources
  USING (
    is_published = true
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'super_admin'::app_role)
      OR public.has_role(auth.uid(), 'center_admin'::app_role)
      OR public.has_course_access(auth.uid(), course_id)
    )
  );

ALTER POLICY "read_subjects" ON public.course_subjects
  USING (public.is_admin_or_super(auth.uid()) OR public.is_any_centre_staff(auth.uid())
    OR public.has_permission(auth.uid(), 'courses', 'view', NULL::uuid)
    OR public.has_course_access(auth.uid(), course_id));

ALTER POLICY "read_topics" ON public.course_topics
  USING (public.is_admin_or_super(auth.uid()) OR public.is_any_centre_staff(auth.uid())
    OR public.has_permission(auth.uid(), 'courses', 'view', NULL::uuid)
    OR public.has_course_access(auth.uid(), course_id));

ALTER POLICY "read_subtopics" ON public.course_subtopics
  USING (public.is_admin_or_super(auth.uid()) OR public.is_any_centre_staff(auth.uid())
    OR public.has_permission(auth.uid(), 'courses', 'view', NULL::uuid)
    OR public.has_course_access(auth.uid(), course_id));

ALTER POLICY "read_pdfs" ON public.subtopic_pdfs
  USING (public.is_admin_or_super(auth.uid()) OR public.is_any_centre_staff(auth.uid())
    OR public.has_permission(auth.uid(), 'courses', 'view', NULL::uuid)
    OR public.has_course_access(auth.uid(), course_id));

ALTER POLICY "read_videos" ON public.subtopic_videos
  USING (is_preview = true
    OR public.is_admin_or_super(auth.uid()) OR public.is_any_centre_staff(auth.uid())
    OR public.has_permission(auth.uid(), 'courses', 'view', NULL::uuid)
    OR public.has_course_access(auth.uid(), course_id));

ALTER POLICY "read_quizzes" ON public.subtopic_quizzes
  USING (public.is_admin_or_super(auth.uid()) OR public.is_any_centre_staff(auth.uid())
    OR public.has_permission(auth.uid(), 'courses', 'view', NULL::uuid)
    OR public.has_course_access(auth.uid(), course_id));

ALTER POLICY "read_quiz_questions" ON public.subtopic_quiz_questions
  USING (public.is_admin_or_super(auth.uid()) OR public.is_any_centre_staff(auth.uid())
    OR public.has_permission(auth.uid(), 'courses', 'view', NULL::uuid)
    OR EXISTS (
      SELECT 1 FROM public.subtopic_quizzes q
      WHERE q.id = subtopic_quiz_questions.quiz_id
        AND public.has_course_access(auth.uid(), q.course_id)));

CREATE OR REPLACE FUNCTION public.get_lesson_video_url(_lesson_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_url text;
  v_course uuid;
  v_free boolean;
  v_published boolean;
BEGIN
  SELECT l.video_url, l.course_id, l.is_free_preview,
         (l.is_published AND ch.is_published AND c.is_published)
    INTO v_url, v_course, v_free, v_published
  FROM public.lessons l
  JOIN public.chapters ch ON ch.id = l.chapter_id
  JOIN public.courses c ON c.id = ch.course_id
  WHERE l.id = _lesson_id;

  IF v_url IS NULL OR v_published IS NOT TRUE THEN
    RETURN NULL;
  END IF;

  IF v_free = true THEN
    RETURN v_url;
  END IF;

  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  IF public.has_role(auth.uid(), 'admin'::app_role)
     OR public.has_role(auth.uid(), 'super_admin'::app_role)
     OR public.has_role(auth.uid(), 'teacher'::app_role)
     OR public.has_course_access(auth.uid(), v_course)
  THEN
    RETURN v_url;
  END IF;

  RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.can_join_live_class(_class_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.live_classes lc
    WHERE lc.id = _class_id
      AND auth.uid() IS NOT NULL
      AND (
        (lc.course_id IS NULL AND lc.centre_id IS NULL AND lc.centre_online_course_id IS NULL)
        OR lc.created_by = auth.uid()
        OR public.is_admin_or_super(auth.uid())
        OR public.has_role(auth.uid(), 'teacher'::app_role)
        OR public.has_course_access(auth.uid(), lc.course_id)
        OR (lc.centre_id IS NOT NULL AND (
              EXISTS (SELECT 1 FROM public.profiles p
                      WHERE p.user_id = auth.uid() AND p.centre_id = lc.centre_id)
              OR public.has_permission(auth.uid(), 'live_classes', 'view', lc.centre_id)))
      )
  );
$function$;

-- Past attendance no longer hands out the link on its own: whoever attended must
-- still be allowed to join (otherwise an expired student keeps the recording).
CREATE OR REPLACE FUNCTION public.get_live_class_join_url(_class_id uuid)
RETURNS TABLE(meeting_url text, recording_url text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
#variable_conflict use_column
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  RETURN QUERY
  SELECT lc.meeting_url, lc.recording_url
  FROM public.live_classes lc
  WHERE lc.id = _class_id
    AND public.can_join_live_class(lc.id);
END;
$function$;

-- B12. course-resources: "any signed-in user may read any file" made the
--      enrolled-only rule meaningless. Staff keep their own policies.
DROP POLICY IF EXISTS "Authenticated read course resources" ON storage.objects;
DROP POLICY IF EXISTS "Enrolled users read course resource files" ON storage.objects;
CREATE POLICY "Enrolled users read course resource files" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'course-resources'
    AND (
      public.is_any_centre_staff(auth.uid())
      OR EXISTS (SELECT 1 FROM public.course_resources r
                 WHERE r.is_published AND r.file_url LIKE '%' || objects.name
                   AND public.has_course_access(auth.uid(), r.course_id))
      OR EXISTS (SELECT 1 FROM public.course_pdfs p
                 WHERE p.file_url LIKE '%' || objects.name
                   AND public.has_course_access(auth.uid(), p.course_id))
      OR EXISTS (SELECT 1 FROM public.subtopic_pdfs s
                 WHERE s.file_url LIKE '%' || objects.name
                   AND public.has_course_access(auth.uid(), s.course_id))
    )
  );

-- B13. educator-uploads (public bucket): any signed-in student could host files
--      there, and the update / delete policies covered anyone's thumbnails (held
--      back only by the bucket having no SELECT policy). Only staff upload here.
DROP POLICY IF EXISTS "Authenticated insert educator uploads" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated upload educator files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated update educator uploads" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated delete educator uploads" ON storage.objects;
DROP POLICY IF EXISTS "Educator uploads update own or staff" ON storage.objects;
DROP POLICY IF EXISTS "Educator uploads delete own or staff" ON storage.objects;

DROP POLICY IF EXISTS "Staff upload educator files" ON storage.objects;
CREATE POLICY "Staff upload educator files" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'educator-uploads'
    AND (public.is_admin_or_super(auth.uid()) OR public.is_any_centre_staff(auth.uid()))
  );

DROP POLICY IF EXISTS "Staff update educator files" ON storage.objects;
CREATE POLICY "Staff update educator files" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'educator-uploads'
    AND (public.is_admin_or_super(auth.uid())
         OR (public.is_any_centre_staff(auth.uid()) AND owner_id = auth.uid()::text))
  )
  WITH CHECK (
    bucket_id = 'educator-uploads'
    AND (public.is_admin_or_super(auth.uid())
         OR (public.is_any_centre_staff(auth.uid()) AND owner_id = auth.uid()::text))
  );

DROP POLICY IF EXISTS "Staff delete educator files" ON storage.objects;
CREATE POLICY "Staff delete educator files" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'educator-uploads'
    AND (public.is_admin_or_super(auth.uid())
         OR (public.is_any_centre_staff(auth.uid()) AND owner_id = auth.uid()::text))
  );

-- B14. site-content: a franchise centre could overwrite or delete HQ's and other
--      centres' images. Centres keep upload, and manage their own files.
--      "Admins manage site-content" stays for admin / super admin.
DROP POLICY IF EXISTS "Centre admins manage site-content" ON storage.objects;
DROP POLICY IF EXISTS "Staff manage site content" ON storage.objects;

DROP POLICY IF EXISTS "Centre staff upload site content" ON storage.objects;
CREATE POLICY "Centre staff upload site content" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'site-content' AND public.has_role(auth.uid(), 'center_admin'::app_role));

DROP POLICY IF EXISTS "Centre staff update own site content" ON storage.objects;
CREATE POLICY "Centre staff update own site content" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'site-content' AND public.has_role(auth.uid(), 'center_admin'::app_role)
         AND owner_id = auth.uid()::text)
  WITH CHECK (bucket_id = 'site-content' AND public.has_role(auth.uid(), 'center_admin'::app_role)
         AND owner_id = auth.uid()::text);

DROP POLICY IF EXISTS "Centre staff delete own site content" ON storage.objects;
CREATE POLICY "Centre staff delete own site content" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'site-content' AND public.has_role(auth.uid(), 'center_admin'::app_role)
         AND owner_id = auth.uid()::text);

-- B15. question-images is private, but this policy let signed-out visitors list
--      and download every question and solution image. Signed-in reads remain.
DROP POLICY IF EXISTS "Public read question images" ON storage.objects;

-- B16. Mentor chat was removed from the app; nothing should upload to its buckets.
DROP POLICY IF EXISTS "mentor chat upload own folder" ON storage.objects;
DROP POLICY IF EXISTS "mentor chat files upload own folder" ON storage.objects;

-- B17. Admin functions check the caller inside, but signed-out visitors have no
--      reason to be able to call them at all.
DO $$
DECLARE
  f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public.admin_get_test_series_order_registrations()',
    'public.admin_set_question_bonus(uuid, boolean)',
    'public.admin_test_not_attempted(uuid)',
    'public.admin_update_question_answer_key(uuid, jsonb, text)',
    'public.centre_assign_test_batches(uuid, uuid[])',
    'public.centre_update_student_batch(uuid, uuid)',
    'public.create_standard_batches(uuid)',
    'public.link_test_series_registration_order(uuid, uuid)'
  ] LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', f);
  END LOOP;
END $$;

-- B18. TRUNCATE ignores RLS. The Data API cannot issue it, but the API roles have
--      no use for it (nor for REFERENCES / TRIGGER).
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon, authenticated;
