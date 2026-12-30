-- Closes writes a signed-in student could make directly against the Data API
-- (found by the end-to-end flow test, 2026-12-30), and fixes new-test notifications.
--
-- The guard triggers are SECURITY INVOKER on purpose: current_user is
-- 'authenticated' for direct Data API writes, and the function owner inside our
-- SECURITY DEFINER functions (scoring, re-open, ...) and for service-role jobs.
-- So the guards limit only what a browser can write by itself.

-- 1. Test attempts: a student may start one, save answers and submit it. Nothing else.
CREATE OR REPLACE FUNCTION public.guard_client_attempt_writes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  kept public.test_attempts;
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF OLD.user_id = auth.uid() AND NOT public.has_role(auth.uid(), 'super_admin'::app_role) THEN
      RAISE EXCEPTION 'Test attempts cannot be deleted';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.status := 'in_progress';
    NEW.started_at := now();
    NEW.submitted_at := NULL;
    NEW.score := NULL;
    NEW.correct_answers := NULL;
    NEW.total_questions := NULL;
    NEW.percentile := NULL;
    NEW.result := NULL;
    NEW.time_override_minutes := NULL;
    NEW.time_override_started_at := NULL;
    NEW.reopened_by := NULL;
    NEW.reopened_reason := NULL;
    NEW.force_submitted_by := NULL;
    NEW.force_submitted_at := NULL;
    RETURN NEW;
  END IF;

  -- A finished attempt is read-only (a repeated submit from a flaky network is ignored).
  IF OLD.status IS DISTINCT FROM 'in_progress' THEN
    RETURN OLD;
  END IF;

  -- Start from the stored row and copy across only what taking a test changes.
  kept := OLD;
  kept.answers := NEW.answers;
  kept.question_statuses := NEW.question_statuses;
  kept.metadata := NEW.metadata;
  kept.question_order := NEW.question_order;
  kept.time_spent_seconds := NEW.time_spent_seconds;
  IF NEW.status IN ('submitted', 'auto_submitted') THEN
    kept.status := NEW.status;
    kept.submitted_at := now();
  END IF;
  RETURN kept;
END;
$$;

DROP TRIGGER IF EXISTS a_guard_client_attempt_writes ON public.test_attempts;
CREATE TRIGGER a_guard_client_attempt_writes
  BEFORE INSERT OR UPDATE OR DELETE ON public.test_attempts
  FOR EACH ROW EXECUTE FUNCTION public.guard_client_attempt_writes();

-- 2. Enrolments: only staff and the payment functions create them. A student may
--    record lesson progress, not change the course, expiry or active flag.
DROP POLICY IF EXISTS "Users can create their own enrollments" ON public.enrollments;

CREATE OR REPLACE FUNCTION public.guard_client_enrollment_writes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  kept public.enrollments;
BEGIN
  IF current_user NOT IN ('anon', 'authenticated')
     OR public.is_admin_or_super(auth.uid())
     OR public.is_centre_staff_for_student(auth.uid(), OLD.user_id) THEN
    RETURN NEW;
  END IF;

  kept := OLD;
  kept.progress_percent := NEW.progress_percent;
  kept.completed_lessons := NEW.completed_lessons;
  kept.last_lesson_title := NEW.last_lesson_title;
  kept.last_accessed_at := NEW.last_accessed_at;
  kept.updated_at := NEW.updated_at;
  RETURN kept;
END;
$$;

DROP TRIGGER IF EXISTS a_guard_client_enrollment_writes ON public.enrollments;
CREATE TRIGGER a_guard_client_enrollment_writes
  BEFORE UPDATE ON public.enrollments
  FOR EACH ROW EXECUTE FUNCTION public.guard_client_enrollment_writes();

-- 3. Orders are created by the payment functions (service role) only.
DROP POLICY IF EXISTS "Users create own orders" ON public.orders;
DROP POLICY IF EXISTS "Users insert own order items" ON public.order_items;

-- 4. Requests and registrations always start unapproved and unpaid.
CREATE OR REPLACE FUNCTION public.guard_client_reattempt_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    NEW.status := 'pending';
    NEW.decided_by := NULL;
    NEW.decided_at := NULL;
    NEW.admin_note := NULL;
    NEW.consumed_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS a_guard_client_reattempt_insert ON public.test_reattempt_requests;
CREATE TRIGGER a_guard_client_reattempt_insert
  BEFORE INSERT ON public.test_reattempt_requests
  FOR EACH ROW EXECUTE FUNCTION public.guard_client_reattempt_insert();

CREATE OR REPLACE FUNCTION public.guard_client_series_registration_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND NOT public.is_admin_or_super(auth.uid()) THEN
    NEW.status := 'registered';
    NEW.order_id := NULL;
    NEW.notes := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS a_guard_client_series_registration_insert ON public.test_series_registrations;
CREATE TRIGGER a_guard_client_series_registration_insert
  BEFORE INSERT ON public.test_series_registrations
  FOR EACH ROW EXECUTE FUNCTION public.guard_client_series_registration_insert();

-- 5. A student cannot lift their own suspension or change their own plan.
CREATE OR REPLACE FUNCTION public.guard_client_profile_writes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated')
     AND OLD.user_id = auth.uid()
     AND NOT public.is_admin_or_super(auth.uid()) THEN
    NEW.is_suspended := OLD.is_suspended;
    NEW.student_status := OLD.student_status;
    NEW.plan := OLD.plan;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS a_guard_client_profile_writes ON public.profiles;
CREATE TRIGGER a_guard_client_profile_writes
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_client_profile_writes();

-- 6. Only staff may create or manage tests (any signed-in user could before).
ALTER POLICY "Creators manage own tests" ON public.tests
  USING (
    created_by = auth.uid()
    AND public.centre_may_write_test(centre_id, is_global)
    AND (public.is_admin_or_super(auth.uid())
         OR public.has_role(auth.uid(), 'teacher'::app_role)
         OR EXISTS (SELECT 1 FROM public.centre_staff cs WHERE cs.user_id = auth.uid()))
  )
  WITH CHECK (
    created_by = auth.uid()
    AND public.centre_may_write_test(centre_id, is_global)
    AND (public.is_admin_or_super(auth.uid())
         OR public.has_role(auth.uid(), 'teacher'::app_role)
         OR EXISTS (SELECT 1 FROM public.centre_staff cs WHERE cs.user_id = auth.uid()))
  );

-- 7. Live classes: attendance (which unlocks the join link) only for classes the
--    student may join. A class tied to no course or centre is open to students.
CREATE OR REPLACE FUNCTION public.can_join_live_class(_class_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.live_classes lc
    WHERE lc.id = _class_id
      AND auth.uid() IS NOT NULL
      AND (
        (lc.course_id IS NULL AND lc.centre_id IS NULL AND lc.centre_online_course_id IS NULL)
        OR lc.created_by = auth.uid()
        OR public.is_admin_or_super(auth.uid())
        OR public.has_role(auth.uid(), 'teacher'::app_role)
        OR EXISTS (SELECT 1 FROM public.enrollments e
                   WHERE e.course_id = lc.course_id AND e.user_id = auth.uid() AND e.is_active)
        OR (lc.centre_id IS NOT NULL AND (
              EXISTS (SELECT 1 FROM public.profiles p
                      WHERE p.user_id = auth.uid() AND p.centre_id = lc.centre_id)
              OR public.has_permission(auth.uid(), 'live_classes', 'view', lc.centre_id)))
      )
  );
$$;
REVOKE ALL ON FUNCTION public.can_join_live_class(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_join_live_class(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Users manage own attendance" ON public.live_class_attendance;
DROP POLICY IF EXISTS "Users view own attendance" ON public.live_class_attendance;
DROP POLICY IF EXISTS "Users record own attendance" ON public.live_class_attendance;
DROP POLICY IF EXISTS "Users update own attendance" ON public.live_class_attendance;
CREATE POLICY "Users view own attendance" ON public.live_class_attendance
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users record own attendance" ON public.live_class_attendance
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.can_join_live_class(class_id));
CREATE POLICY "Users update own attendance" ON public.live_class_attendance
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND public.can_join_live_class(class_id));

DROP POLICY IF EXISTS "Students view open live classes" ON public.live_classes;
CREATE POLICY "Students view open live classes" ON public.live_classes
  FOR SELECT TO authenticated
  USING (course_id IS NULL AND centre_id IS NULL AND centre_online_course_id IS NULL);

-- 8. Notifications: a student's target_exam holds a stream ("Law UG") while a test
--    holds an exam code ("clat"), so compare streams. Mirrors src/lib/examPattern.ts.
CREATE OR REPLACE FUNCTION public.exam_stream(_exam text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN e IN ('law ug', 'clat', 'ailet', 'slat', 'mhcet-law', 'mhcet law') THEN 'Law UG'
    WHEN e IN ('law pg', 'clat-pg', 'clat pg', 'ailet-pg', 'ailet pg', 'cuet-pg', 'cuet pg (ll.m.)', 'ili', 'ili ll.m.') THEN 'Law PG'
    WHEN e IN ('management', 'ipmat-indore', 'ipmat indore', 'ipmat-rohtak', 'ipmat rohtak', 'jipmat', 'npat', 'npat (nmims)', 'set', 'set (symbiosis)') THEN 'Management'
    WHEN e IN ('cuet', 'cuet-ug', 'cuet (ug)') THEN 'CUET'
    WHEN e IN ('judiciary', 'judiciary (civil judge)') THEN 'Judiciary'
  END
  FROM (SELECT lower(btrim(_exam)) AS e) x;
$$;

CREATE OR REPLACE FUNCTION public.notify_test_published()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_published = true AND (TG_OP = 'INSERT' OR OLD.is_published IS DISTINCT FROM true) THEN
    INSERT INTO public.notifications (user_id, title, body, type, link)
    SELECT
      p.user_id,
      'New test available: ' || NEW.title,
      'A new ' || COALESCE(NEW.exam_pattern, 'practice') || ' test is ready. ' ||
        COALESCE(NEW.total_questions::text || ' questions, ', '') ||
        COALESCE(NEW.duration_minutes::text || ' min.', ''),
      'test',
      '/my-tests'
    FROM public.profiles p
    WHERE EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = p.user_id AND ur.role = 'student'::app_role)
      -- Unknown/custom patterns and students without a stream are notified.
      AND (public.exam_stream(NEW.exam_pattern) IS NULL
           OR public.exam_stream(p.target_exam) IS NULL
           OR public.exam_stream(p.target_exam) = public.exam_stream(NEW.exam_pattern))
      -- A centre's own test is announced to that centre only.
      AND (NEW.is_global OR NEW.centre_id IS NULL OR p.centre_id = NEW.centre_id);
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_live_class_scheduled()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'scheduled' AND NEW.target_exam IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, title, body, type, link)
    SELECT
      p.user_id,
      'New live class: ' || NEW.title,
      COALESCE(NEW.educator_name, 'An educator') || ' scheduled a ' || NEW.subject || ' class for ' ||
        to_char(NEW.starts_at AT TIME ZONE 'Asia/Kolkata', 'Mon DD, HH12:MI AM') || ' IST',
      'live_class',
      '/my-live-classes'
    FROM public.profiles p
    WHERE COALESCE(public.exam_stream(p.target_exam) = public.exam_stream(NEW.target_exam), p.target_exam = NEW.target_exam)
      AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = p.user_id AND ur.role = 'student'::app_role)
      AND (NEW.centre_id IS NULL OR p.centre_id = NEW.centre_id);
  END IF;
  RETURN NEW;
END;
$$;
