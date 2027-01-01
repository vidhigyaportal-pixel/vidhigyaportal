-- Access rules tightened (2027-01-01): centre suspension and custom roles, course
-- grants by centre staff, phone numbers used for sign-in, and test opening time.
-- Safe to run more than once.

-- ===========================================================================
-- 1. Suspended centres: their staff lose every centre permission
-- ===========================================================================

CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _module text, _action text, _centre_id uuid DEFAULT NULL::uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _role_id uuid;
  _grant boolean;
BEGIN
  IF public.has_role(_user_id, 'super_admin'::public.app_role) THEN
    RETURN true;
  END IF;

  IF _centre_id IS NOT NULL THEN
    -- Staff of this centre only.
    IF NOT EXISTS (SELECT 1 FROM public.centre_staff cs
                   WHERE cs.user_id = _user_id AND cs.centre_id = _centre_id)
       OR public.is_centre_suspended_for_user(_user_id) THEN
      RETURN false;
    END IF;
  ELSIF NOT public.has_role(_user_id, 'admin'::public.app_role) THEN
    -- Without a centre this is an admin portal check.
    RETURN false;
  END IF;

  SELECT ra.role_id INTO _role_id
  FROM public.role_assignments ra
  WHERE ra.user_id = _user_id
  LIMIT 1;

  IF _role_id IS NULL THEN
    RETURN true;
  END IF;

  SELECT CASE _action
    WHEN 'view' THEN can_view
    WHEN 'create' THEN can_create
    WHEN 'edit' THEN can_edit
    WHEN 'delete' THEN can_delete
    WHEN 'export' THEN can_export
    ELSE false
  END INTO _grant
  FROM public.role_permissions
  WHERE role_id = _role_id AND module = _module;

  RETURN COALESCE(_grant, false);
END;
$$;

CREATE OR REPLACE FUNCTION public.is_centre_staff(_user_id uuid, _centre_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.centre_staff
                 WHERE user_id = _user_id AND centre_id = _centre_id)
     AND NOT public.is_centre_suspended_for_user(_user_id);
$$;

CREATE OR REPLACE FUNCTION public.is_any_centre_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.centre_staff WHERE user_id = _user_id)
     AND NOT public.is_centre_suspended_for_user(_user_id);
$$;

CREATE OR REPLACE FUNCTION public.is_centre_admin_of(_user_id uuid, _centre_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.centre_staff cs
    WHERE cs.user_id = _user_id
      AND cs.centre_id = _centre_id
      AND NOT EXISTS (SELECT 1 FROM public.role_assignments ra WHERE ra.user_id = cs.user_id)
  ) AND NOT public.is_centre_suspended_for_user(_user_id);
$$;

CREATE OR REPLACE FUNCTION public.is_hq_centre_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.centre_staff cs
    JOIN public.centres c ON c.id = cs.centre_id
    WHERE cs.user_id = _user_id
      AND c.is_hq = true
      AND NOT EXISTS (SELECT 1 FROM public.role_assignments ra WHERE ra.user_id = cs.user_id)
  ) AND NOT public.is_centre_suspended_for_user(_user_id);
$$;

CREATE OR REPLACE FUNCTION public.is_centre_staff_for_student(_user_id uuid, _student_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.centre_staff cs ON cs.centre_id = p.centre_id
    WHERE p.user_id = _student_id
      AND cs.user_id = _user_id
  ) AND NOT public.is_centre_suspended_for_user(_user_id);
$$;

-- The older three-argument form made a three-argument call ambiguous. Nothing uses it.
DROP FUNCTION IF EXISTS public.has_permission(uuid, text, text);

-- ===========================================================================
-- 2. Custom roles: a second, restrictive layer on top of the existing policies
-- ===========================================================================

-- False only for an admin or centre staff member who has a custom role that
-- holds none of the listed "module:action" permissions.
CREATE OR REPLACE FUNCTION public.role_allows(VARIADIC _needs text[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR NOT EXISTS (
      SELECT 1 FROM public.role_assignments ra
      WHERE ra.user_id = auth.uid()
        AND (public.has_role(auth.uid(), 'admin'::public.app_role)
             OR EXISTS (SELECT 1 FROM public.centre_staff s WHERE s.user_id = auth.uid())))
    OR EXISTS (
      SELECT 1
      FROM public.role_assignments ra
      JOIN public.role_permissions p ON p.role_id = ra.role_id
      JOIN unnest(_needs) AS n(need) ON p.module = split_part(n.need, ':', 1)
      WHERE ra.user_id = auth.uid()
        AND CASE split_part(n.need, ':', 2)
              WHEN 'view' THEN p.can_view
              WHEN 'create' THEN p.can_create
              WHEN 'edit' THEN p.can_edit
              WHEN 'delete' THEN p.can_delete
              WHEN 'export' THEN p.can_export
              ELSE false
            END);
$$;

-- For functions that skip row level security: also refuses suspended centre staff.
CREATE OR REPLACE FUNCTION public.staff_may(VARIADIC _needs text[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR (public.role_allows(VARIADIC _needs)
        AND NOT (EXISTS (SELECT 1 FROM public.centre_staff s WHERE s.user_id = auth.uid())
                 AND public.is_centre_suspended_for_user(auth.uid())));
$$;

REVOKE ALL ON FUNCTION public.role_allows(text[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.staff_may(text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.role_allows(text[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.staff_may(text[]) TO authenticated, service_role;

-- Writes. One row per table: what a custom role needs to insert, update, delete.
-- NULL leaves that command alone.
DO $do$
DECLARE
  r record;
  _check text;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('achievement_posters', 'achievement_posters:create', 'achievement_posters:edit', 'achievement_posters:delete'),
      ('blog_categories', 'blogs:create', 'blogs:edit', 'blogs:delete'),
      ('blog_posts', 'blogs:create', 'blogs:edit', 'blogs:delete'),
      ('books', 'books:create', 'books:edit', 'books:delete'),
      ('module_packs', 'books:create', 'books:edit', 'books:delete'),
      ('module_pack_items', 'books:create,books:edit', 'books:edit', 'books:edit,books:delete'),
      ('boost_syllabus_resources', 'boost:edit', 'boost:edit', 'boost:delete'),
      ('boost_registrations', 'boost:edit', 'boost:edit', 'boost:delete'),
      ('centres', 'centres:create', 'centres:edit,centre_detail:edit', 'centres:delete'),
      ('centre_staff', 'centres:create,centres:edit', 'centres:edit', 'centres:edit,centres:delete'),
      ('centre_banners', 'page_banners:create,page_banners:edit,centres:edit', 'page_banners:edit,centres:edit', 'page_banners:edit,page_banners:delete,centres:edit'),
      ('centre_carousel_banners', 'centre_banner:edit,page_banners:create,centres:edit', 'centre_banner:edit,page_banners:edit,centres:edit', 'centre_banner:edit,page_banners:delete,centres:edit'),
      ('centre_gallery', 'centre_gallery:create', 'centre_gallery:edit', 'centre_gallery:delete'),
      ('centre_updates', 'news_updates:create', 'news_updates:edit', 'news_updates:delete'),
      ('course_batches', 'batches:create', 'batches:edit', 'batches:delete'),
      ('batch_centre_visibility', 'batches:create,batches:edit', 'batches:edit', 'batches:edit,batches:delete'),
      ('chapters', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('lessons', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('course_resources', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('course_pdfs', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('course_offerings', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('course_subjects', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('course_topics', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('course_subtopics', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('subtopic_pdfs', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('subtopic_videos', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('subtopic_quizzes', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('subtopic_quiz_questions', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('chapter_quizzes', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('chapter_quiz_questions', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('lecture_bucket', 'courses:create,courses:edit', 'courses:edit', 'courses:edit,courses:delete'),
      ('test_questions', 'test_platform:create,test_platform:edit', 'test_platform:edit', 'test_platform:edit,test_platform:delete'),
      ('question_bank', 'test_platform:create,test_platform:edit', 'test_platform:edit', 'test_platform:delete'),
      ('question_import_batches', 'test_platform:create,test_platform:edit', 'test_platform:create,test_platform:edit', 'test_platform:create,test_platform:edit,test_platform:delete'),
      ('test_series', 'test_platform:create', 'test_platform:edit', 'test_platform:delete'),
      ('test_series_images', 'test_platform:create,test_platform:edit', 'test_platform:edit', 'test_platform:edit,test_platform:delete'),
      ('test_assignments', 'test_platform:edit', 'test_platform:edit', 'test_platform:edit'),
      ('test_result_exclusions', 'test_platform:edit', 'test_platform:edit', 'test_platform:edit'),
      ('test_reattempt_requests', NULL, 'test_platform:edit', 'test_platform:edit,test_platform:delete'),
      ('test_question_reports', NULL, 'test_platform:edit,reports:edit', NULL),
      ('test_support_queries', NULL, 'test_platform:edit', NULL),
      ('test_series_registrations', NULL, 'test_series_registrations:edit', 'test_series_registrations:delete'),
      ('exams', 'exams:create', 'exams:edit', 'exams:delete'),
      ('gallery_albums', 'gallery:create', 'gallery:edit', 'gallery:delete'),
      ('gallery_album_images', 'gallery:create,gallery:edit', 'gallery:edit', 'gallery:edit,gallery:delete'),
      ('landing_advantages', 'advantages:create', 'advantages:edit', 'advantages:delete'),
      ('landing_hero_banners', 'page_banners:create', 'page_banners:edit', 'page_banners:delete'),
      ('site_banners', 'page_banners:create,page_banners:edit', 'page_banners:edit', 'page_banners:delete'),
      ('leadership_profiles', 'leadership:create', 'leadership:edit', 'leadership:delete'),
      ('leadership_sections', 'leadership:create', 'leadership:edit', 'leadership:delete'),
      ('site_stats', 'stats:edit', 'stats:edit', 'stats:edit'),
      ('site_testimonials', 'testimonials:create', 'testimonials:edit', 'testimonials:delete'),
      ('toppers', 'toppers:create,toppers:edit,alumni_submissions:edit', 'toppers:edit', 'toppers:delete'),
      ('site_pages', 'site_pages:edit', 'site_pages:edit', 'site_pages:edit'),
      ('live_classes', 'live_classes:create', 'live_classes:edit', 'live_classes:delete'),
      ('live_class_templates', 'live_classes:create,live_classes:edit', 'live_classes:edit', 'live_classes:edit,live_classes:delete'),
      ('schools', 'students:create', 'students:edit', 'students:delete'),
      ('sms_broadcasts', 'sms:create', 'sms:create', 'sms:create'),
      ('alumni_submissions', NULL, 'alumni_submissions:edit', 'alumni_submissions:delete'),
      ('course_enquiries', NULL, 'course_enquiries:edit,test_series_registrations:edit', 'course_enquiries:delete'),
      ('landing_page_leads', NULL, 'landing_leads:edit', 'landing_leads:delete'),
      ('reports', NULL, 'reports:edit', NULL),
      ('orders', NULL, 'orders:edit', NULL)
    ) AS t(tbl, ins, upd, del)
  LOOP
    IF to_regclass('public.' || r.tbl) IS NULL THEN CONTINUE; END IF;

    EXECUTE format('DROP POLICY IF EXISTS "Custom role: insert" ON public.%I', r.tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Custom role: update" ON public.%I', r.tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Custom role: delete" ON public.%I', r.tbl);

    -- A student's own request or report is never held back by a role.
    IF r.ins IS NOT NULL THEN
      _check := format('(SELECT public.role_allows(VARIADIC %L::text[]))', string_to_array(r.ins, ','));
      EXECUTE format('CREATE POLICY "Custom role: insert" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (%s)', r.tbl, _check);
    END IF;
    IF r.upd IS NOT NULL THEN
      _check := format('(SELECT public.role_allows(VARIADIC %L::text[]))', string_to_array(r.upd, ','));
      EXECUTE format('CREATE POLICY "Custom role: update" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)', r.tbl, _check, _check);
    END IF;
    IF r.del IS NOT NULL THEN
      _check := format('(SELECT public.role_allows(VARIADIC %L::text[]))', string_to_array(r.del, ','));
      EXECUTE format('CREATE POLICY "Custom role: delete" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (%s)', r.tbl, _check);
    END IF;
  END LOOP;
END;
$do$;

-- Courses and tests: someone who may only create can still finish their own new row.
DROP POLICY IF EXISTS "Custom role: insert" ON public.courses;
CREATE POLICY "Custom role: insert" ON public.courses AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.role_allows('courses:create')));
DROP POLICY IF EXISTS "Custom role: update" ON public.courses;
CREATE POLICY "Custom role: update" ON public.courses AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT public.role_allows('courses:edit'))
         OR (created_by = auth.uid() AND (SELECT public.role_allows('courses:create'))));
DROP POLICY IF EXISTS "Custom role: delete" ON public.courses;
CREATE POLICY "Custom role: delete" ON public.courses AS RESTRICTIVE FOR DELETE TO authenticated
  USING ((SELECT public.role_allows('courses:delete')));

DROP POLICY IF EXISTS "Custom role: insert" ON public.tests;
CREATE POLICY "Custom role: insert" ON public.tests AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.role_allows('test_platform:create')));
DROP POLICY IF EXISTS "Custom role: update" ON public.tests;
CREATE POLICY "Custom role: update" ON public.tests AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT public.role_allows('test_platform:edit'))
         OR (created_by = auth.uid() AND (SELECT public.role_allows('test_platform:create'))));
DROP POLICY IF EXISTS "Custom role: delete" ON public.tests;
CREATE POLICY "Custom role: delete" ON public.tests AS RESTRICTIVE FOR DELETE TO authenticated
  USING ((SELECT public.role_allows('test_platform:delete')));

-- Rows that belong to a person: their own stay untouched.
DROP POLICY IF EXISTS "Custom role: update" ON public.profiles;
CREATE POLICY "Custom role: update" ON public.profiles AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('students:edit', 'users:edit')));

DROP POLICY IF EXISTS "Custom role: insert" ON public.enrollments;
CREATE POLICY "Custom role: insert" ON public.enrollments AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.role_allows('students:create', 'students:edit')));
DROP POLICY IF EXISTS "Custom role: update" ON public.enrollments;
CREATE POLICY "Custom role: update" ON public.enrollments AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('students:edit', 'users:edit', 'courses:edit')));

DROP POLICY IF EXISTS "Custom role: insert" ON public.student_batches;
CREATE POLICY "Custom role: insert" ON public.student_batches AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.role_allows('students:create', 'students:edit', 'batches:edit')));
DROP POLICY IF EXISTS "Custom role: update" ON public.student_batches;
CREATE POLICY "Custom role: update" ON public.student_batches AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT public.role_allows('students:edit', 'batches:edit')));
DROP POLICY IF EXISTS "Custom role: delete" ON public.student_batches;
CREATE POLICY "Custom role: delete" ON public.student_batches AS RESTRICTIVE FOR DELETE TO authenticated
  USING ((SELECT public.role_allows('students:edit', 'batches:edit')));

DROP POLICY IF EXISTS "Custom role: insert" ON public.notifications;
CREATE POLICY "Custom role: insert" ON public.notifications AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR (SELECT public.role_allows('users:create', 'users:edit', 'students:edit')));
DROP POLICY IF EXISTS "Custom role: update" ON public.notifications;
CREATE POLICY "Custom role: update" ON public.notifications AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('users:edit')));
DROP POLICY IF EXISTS "Custom role: delete" ON public.notifications;
CREATE POLICY "Custom role: delete" ON public.notifications AS RESTRICTIVE FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('users:edit')));

-- Enquiries: the permission depends on which inbox the row belongs to.
DROP POLICY IF EXISTS "Custom role: update" ON public.enquiries;
CREATE POLICY "Custom role: update" ON public.enquiries AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (
    (source_type = 'center_support' AND (SELECT public.role_allows('centre_support:edit')))
    OR (source_type IS DISTINCT FROM 'center_support' AND (SELECT public.role_allows('enquiries:edit')))
    OR (source IN ('campaign', 'landing_page') AND (SELECT public.role_allows('landing_leads:edit'))));
DROP POLICY IF EXISTS "Custom role: delete" ON public.enquiries;
CREATE POLICY "Custom role: delete" ON public.enquiries AS RESTRICTIVE FOR DELETE TO authenticated
  USING (
    (SELECT public.role_allows('enquiries:delete'))
    OR (source IN ('campaign', 'landing_page') AND (SELECT public.role_allows('landing_leads:delete'))));

-- Reads of personal data and of question papers.
DROP POLICY IF EXISTS "Custom role: read" ON public.profiles;
CREATE POLICY "Custom role: read" ON public.profiles AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('students:view', 'users:view',
    'student_reports:view', 'test_platform:view', 'live_classes:view', 'dashboard:view', 'reports:view',
    'courses:view', 'batches:view', 'orders:view', 'centres:view')));

DROP POLICY IF EXISTS "Custom role: read" ON public.enrollments;
CREATE POLICY "Custom role: read" ON public.enrollments AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('students:view', 'users:view',
    'student_reports:view', 'courses:view', 'dashboard:view')));

DROP POLICY IF EXISTS "Custom role: read" ON public.student_batches;
CREATE POLICY "Custom role: read" ON public.student_batches AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('students:view', 'users:view',
    'student_reports:view', 'batches:view', 'test_platform:view', 'courses:view', 'dashboard:view')));

DROP POLICY IF EXISTS "Custom role: read" ON public.test_attempts;
CREATE POLICY "Custom role: read" ON public.test_attempts AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('students:view', 'users:view',
    'student_reports:view', 'test_platform:view', 'dashboard:view', 'test_platform:edit', 'test_platform:delete')));

DROP POLICY IF EXISTS "Custom role: read" ON public.enquiries;
CREATE POLICY "Custom role: read" ON public.enquiries AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    (SELECT public.role_allows('dashboard:view'))
    OR (source_type = 'center_support' AND (SELECT public.role_allows('centre_support:view')))
    OR (source_type IS DISTINCT FROM 'center_support' AND (SELECT public.role_allows('enquiries:view')))
    OR (source IN ('campaign', 'landing_page') AND (SELECT public.role_allows('landing_leads:view'))));

DROP POLICY IF EXISTS "Custom role: read" ON public.course_enquiries;
CREATE POLICY "Custom role: read" ON public.course_enquiries AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.role_allows('course_enquiries:view', 'test_series_registrations:view')));

DROP POLICY IF EXISTS "Custom role: read" ON public.landing_page_leads;
CREATE POLICY "Custom role: read" ON public.landing_page_leads AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.role_allows('landing_leads:view')));

DROP POLICY IF EXISTS "Custom role: read" ON public.alumni_submissions;
CREATE POLICY "Custom role: read" ON public.alumni_submissions AS RESTRICTIVE FOR SELECT TO authenticated
  USING (status = 'approved' OR (SELECT public.role_allows('alumni_submissions:view')));

DROP POLICY IF EXISTS "Custom role: read" ON public.boost_registrations;
CREATE POLICY "Custom role: read" ON public.boost_registrations AS RESTRICTIVE FOR SELECT TO authenticated
  USING (lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
         OR (SELECT public.role_allows('boost:view', 'dashboard:view')));

DROP POLICY IF EXISTS "Custom role: read" ON public.orders;
CREATE POLICY "Custom role: read" ON public.orders AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('orders:view')));
DROP POLICY IF EXISTS "Custom role: read" ON public.order_items;
CREATE POLICY "Custom role: read" ON public.order_items AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.role_allows('orders:view'))
         OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND o.user_id = auth.uid()));

DROP POLICY IF EXISTS "Custom role: read" ON public.test_series_registrations;
CREATE POLICY "Custom role: read" ON public.test_series_registrations AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('test_series_registrations:view')));

DROP POLICY IF EXISTS "Custom role: read" ON public.test_reattempt_requests;
CREATE POLICY "Custom role: read" ON public.test_reattempt_requests AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('test_platform:view')));

DROP POLICY IF EXISTS "Custom role: read" ON public.test_support_queries;
CREATE POLICY "Custom role: read" ON public.test_support_queries AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('test_platform:view')));

DROP POLICY IF EXISTS "Custom role: read" ON public.test_question_reports;
CREATE POLICY "Custom role: read" ON public.test_question_reports AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('test_platform:view', 'reports:view')));

DROP POLICY IF EXISTS "Custom role: read" ON public.reports;
CREATE POLICY "Custom role: read" ON public.reports AS RESTRICTIVE FOR SELECT TO authenticated
  USING (reporter_id = auth.uid() OR (SELECT public.role_allows('reports:view', 'dashboard:view')));

DROP POLICY IF EXISTS "Custom role: read" ON public.sms_broadcasts;
CREATE POLICY "Custom role: read" ON public.sms_broadcasts AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.role_allows('sms:view')));
DROP POLICY IF EXISTS "Custom role: read" ON public.sms_broadcast_recipients;
CREATE POLICY "Custom role: read" ON public.sms_broadcast_recipients AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.role_allows('sms:view')));
DROP POLICY IF EXISTS "Custom role: read" ON public.sms_send_log;
CREATE POLICY "Custom role: read" ON public.sms_send_log AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.role_allows('sms:view')));

DROP POLICY IF EXISTS "Custom role: read" ON public.question_bank;
CREATE POLICY "Custom role: read" ON public.question_bank AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.role_allows('test_platform:view', 'test_platform:create', 'test_platform:edit', 'dashboard:view')));

DROP POLICY IF EXISTS "Custom role: read" ON public.chapter_quiz_attempts;
CREATE POLICY "Custom role: read" ON public.chapter_quiz_attempts AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('students:view', 'student_reports:view', 'courses:view')));
DROP POLICY IF EXISTS "Custom role: read" ON public.subtopic_quiz_attempts;
CREATE POLICY "Custom role: read" ON public.subtopic_quiz_attempts AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (SELECT public.role_allows('students:view', 'student_reports:view', 'courses:view')));

-- Uploads.
CREATE OR REPLACE FUNCTION public.role_allows_upload(_bucket text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE _bucket
    WHEN 'course-resources' THEN public.role_allows('courses:create', 'courses:edit', 'courses:delete')
    WHEN 'test-solutions' THEN public.role_allows('test_platform:create', 'test_platform:edit', 'test_platform:delete')
    WHEN 'question-images' THEN public.role_allows('test_platform:create', 'test_platform:edit', 'test_platform:delete')
    WHEN 'educator-uploads' THEN public.role_allows('courses:create', 'courses:edit', 'test_platform:create', 'test_platform:edit')
    WHEN 'boost-syllabus' THEN public.role_allows('boost:edit')
    WHEN 'site-content' THEN public.role_allows(
      'achievement_posters:create', 'achievement_posters:edit', 'advantages:create', 'advantages:edit',
      'blogs:create', 'blogs:edit', 'books:create', 'books:edit', 'centres:create', 'centres:edit',
      'centre_gallery:create', 'centre_gallery:edit', 'courses:create', 'courses:edit',
      'gallery:create', 'gallery:edit', 'landing_page:edit', 'leadership:create', 'leadership:edit',
      'news_updates:create', 'news_updates:edit', 'page_banners:create', 'page_banners:edit',
      'stats:edit', 'testimonials:create', 'testimonials:edit', 'toppers:create', 'toppers:edit')
    ELSE true
  END;
$$;

DROP POLICY IF EXISTS "Custom role: insert" ON storage.objects;
CREATE POLICY "Custom role: insert" ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.role_allows_upload(bucket_id));
DROP POLICY IF EXISTS "Custom role: update" ON storage.objects;
CREATE POLICY "Custom role: update" ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.role_allows_upload(bucket_id));
DROP POLICY IF EXISTS "Custom role: delete" ON storage.objects;
CREATE POLICY "Custom role: delete" ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.role_allows_upload(bucket_id));

-- Centre uploads follow centre_staff, so suspension applies.
DROP POLICY IF EXISTS "Centre staff upload site content" ON storage.objects;
CREATE POLICY "Centre staff upload site content" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'site-content' AND public.is_any_centre_staff(auth.uid()));
DROP POLICY IF EXISTS "Centre staff update own site content" ON storage.objects;
CREATE POLICY "Centre staff update own site content" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'site-content' AND public.is_any_centre_staff(auth.uid()) AND owner_id = auth.uid()::text)
  WITH CHECK (bucket_id = 'site-content' AND public.is_any_centre_staff(auth.uid()) AND owner_id = auth.uid()::text);
DROP POLICY IF EXISTS "Centre staff delete own site content" ON storage.objects;
CREATE POLICY "Centre staff delete own site content" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'site-content' AND public.is_any_centre_staff(auth.uid()) AND owner_id = auth.uid()::text);

-- ===========================================================================
-- 3. Centre policies checked by permission
-- ===========================================================================

-- Tests.
DROP POLICY IF EXISTS "Centre admins manage own centre tests" ON public.tests;
CREATE POLICY "Centre admins manage own centre tests" ON public.tests FOR ALL TO authenticated
  USING (centre_id IS NOT NULL AND public.centre_may_write_test(centre_id, is_global)
         AND public.has_permission(auth.uid(), 'test_platform', 'edit', centre_id))
  WITH CHECK (centre_id IS NOT NULL AND public.centre_may_write_test(centre_id, is_global)
         AND public.has_permission(auth.uid(), 'test_platform', 'edit', centre_id));

DROP POLICY IF EXISTS "Centre staff read own centre tests" ON public.tests;
CREATE POLICY "Centre staff read own centre tests" ON public.tests FOR SELECT TO authenticated
  USING (centre_id IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'view', centre_id));

DROP POLICY IF EXISTS "Authenticated can view published tests" ON public.tests;
CREATE POLICY "Authenticated can view published tests" ON public.tests FOR SELECT TO authenticated
  USING (
    (is_published = true AND (
       NOT EXISTS (SELECT 1 FROM public.centre_staff cs WHERE cs.user_id = auth.uid())
       OR public.is_admin_or_super(auth.uid())
       OR is_global = true
       OR centre_id IS NULL
       OR public.is_centre_staff(auth.uid(), centre_id)))
    OR created_by = auth.uid()
    OR (centre_id IS NULL AND public.is_admin_or_super(auth.uid())));

DROP POLICY IF EXISTS "Creators manage own tests" ON public.tests;
CREATE POLICY "Creators manage own tests" ON public.tests FOR ALL TO authenticated
  USING (
    created_by = auth.uid()
    AND public.centre_may_write_test(centre_id, is_global)
    AND (public.is_admin_or_super(auth.uid())
         OR public.has_role(auth.uid(), 'teacher'::public.app_role)
         OR (centre_id IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'edit', centre_id))))
  WITH CHECK (
    created_by = auth.uid()
    AND public.centre_may_write_test(centre_id, is_global)
    AND (public.is_admin_or_super(auth.uid())
         OR public.has_role(auth.uid(), 'teacher'::public.app_role)
         OR (centre_id IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'edit', centre_id))));

DROP POLICY IF EXISTS "Super admins can delete tests" ON public.tests;
CREATE POLICY "Super admins can delete tests" ON public.tests FOR DELETE TO authenticated
  USING (
    (centre_id IS NULL AND public.has_role(auth.uid(), 'super_admin'::public.app_role))
    OR (centre_id IS NOT NULL AND public.centre_may_write_test(centre_id, is_global)
        AND public.has_permission(auth.uid(), 'test_platform', 'edit', centre_id)));

-- Test questions: writes are covered by "Centre staff manage questions of their own tests".
DROP POLICY IF EXISTS "Centre admins manage own centre test questions" ON public.test_questions;

-- Test series and their images.
DROP POLICY IF EXISTS "Centre admins manage own centre test series" ON public.test_series;
CREATE POLICY "Centre admins manage own centre test series" ON public.test_series FOR ALL TO authenticated
  USING (centre_id IS NOT NULL AND public.centre_may_write_test(centre_id, is_global)
         AND public.has_permission(auth.uid(), 'test_platform', 'edit', centre_id))
  WITH CHECK (centre_id IS NOT NULL AND public.centre_may_write_test(centre_id, is_global)
         AND public.has_permission(auth.uid(), 'test_platform', 'edit', centre_id));
DROP POLICY IF EXISTS "Centre staff read own centre test series" ON public.test_series;
CREATE POLICY "Centre staff read own centre test series" ON public.test_series FOR SELECT TO authenticated
  USING (centre_id IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'view', centre_id));

DROP POLICY IF EXISTS "Centre staff manage their own test series images" ON public.test_series_images;
CREATE POLICY "Centre staff manage their own test series images" ON public.test_series_images FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.test_series ts WHERE ts.id = test_series_images.test_series_id
                 AND ts.centre_id IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'edit', ts.centre_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.test_series ts WHERE ts.id = test_series_images.test_series_id
                 AND ts.centre_id IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'edit', ts.centre_id)));
DROP POLICY IF EXISTS "Centre staff view their own test series images" ON public.test_series_images;
CREATE POLICY "Centre staff view their own test series images" ON public.test_series_images FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.test_series ts WHERE ts.id = test_series_images.test_series_id
                 AND ts.centre_id IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'view', ts.centre_id)));

-- Question bank.
DROP POLICY IF EXISTS "Centre admins manage own centre question bank" ON public.question_bank;
CREATE POLICY "Centre admins manage own centre question bank" ON public.question_bank FOR ALL TO authenticated
  USING (centre_id IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'edit', centre_id))
  WITH CHECK (centre_id IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'edit', centre_id));
DROP POLICY IF EXISTS "Centre staff view own centre question bank" ON public.question_bank;
CREATE POLICY "Centre staff view own centre question bank" ON public.question_bank FOR SELECT TO authenticated
  USING (centre_id IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'view', centre_id));

-- Test assignments.
DROP POLICY IF EXISTS "Centre staff manage assignments for their own students" ON public.test_assignments;
CREATE POLICY "Centre staff manage assignments for their own students" ON public.test_assignments FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = test_assignments.user_id
                 AND p.centre_id IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'edit', p.centre_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = test_assignments.user_id
                 AND p.centre_id IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'edit', p.centre_id)));

-- ===========================================================================
-- 4. Courses centre staff may give to a student
-- ===========================================================================

-- Their own centre's courses, and shared courses that are not sold online.
-- Mirrors centreMayGrantCourse in supabase/functions/_shared/account-guard.ts.
CREATE OR REPLACE FUNCTION public.centre_may_grant_course(_user_id uuid, _course_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.courses c
    WHERE c.id = _course_id
      AND (EXISTS (SELECT 1 FROM public.centre_staff s WHERE s.user_id = _user_id AND s.centre_id = c.centre_id)
           OR ((c.is_global OR c.centre_id IS NULL)
               AND (COALESCE(c.price, 0) <= 0
                    OR lower(btrim(COALESCE(c.mode, ''))) IN ('offline', 'residential')))));
$$;
REVOKE ALL ON FUNCTION public.centre_may_grant_course(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.centre_may_grant_course(uuid, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Centre staff can create enrollments for their students" ON public.enrollments;
CREATE POLICY "Centre staff can create enrollments for their students" ON public.enrollments FOR INSERT TO authenticated
  WITH CHECK (public.is_centre_staff_for_student(auth.uid(), user_id)
              AND public.centre_may_grant_course(auth.uid(), course_id));

-- Staff can still switch any enrolment of their student off.
DROP POLICY IF EXISTS "Centre staff can update enrollments for their students" ON public.enrollments;
CREATE POLICY "Centre staff can update enrollments for their students" ON public.enrollments FOR UPDATE TO authenticated
  USING (public.is_centre_staff_for_student(auth.uid(), user_id))
  WITH CHECK (public.is_centre_staff_for_student(auth.uid(), user_id)
              AND (is_active IS NOT TRUE OR public.centre_may_grant_course(auth.uid(), course_id)));

-- As before, but staff get no extra rights on their own enrolment.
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
     OR (OLD.user_id IS DISTINCT FROM auth.uid()
         AND public.is_centre_staff_for_student(auth.uid(), OLD.user_id)) THEN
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

-- ===========================================================================
-- 5. Phone numbers used to sign in
-- ===========================================================================

-- A number identifies an account only when it is marked verified, and only the
-- server can mark it: staff entry, or a one-time code.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'parent_phone_verified') THEN
    ALTER TABLE public.profiles ADD COLUMN parent_phone_verified boolean NOT NULL DEFAULT false;
    -- Start clean: existing flags are cleared once, on first run.
    UPDATE public.profiles SET phone_verified = false WHERE phone_verified;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.phone_tail(_phone text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT NULLIF(right(regexp_replace(COALESCE(_phone, ''), '\D', '', 'g'), 10), '')
$$;

CREATE OR REPLACE FUNCTION public.guard_phone_identity()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  _browser boolean := current_user IN ('anon', 'authenticated');
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF _browser THEN
      NEW.phone_verified := false;
      NEW.parent_phone_verified := false;
    END IF;
    RETURN NEW;
  END IF;

  -- A changed number must not keep the old number's normalised copy.
  IF public.phone_tail(NEW.phone) IS DISTINCT FROM public.phone_tail(OLD.phone)
     AND NEW.phone_e164 IS NOT DISTINCT FROM OLD.phone_e164
     AND public.phone_tail(NEW.phone_e164) IS DISTINCT FROM public.phone_tail(NEW.phone) THEN
    NEW.phone_e164 := NULL;
  END IF;
  IF public.phone_tail(NEW.parent_phone) IS DISTINCT FROM public.phone_tail(OLD.parent_phone)
     AND NEW.parent_phone_e164 IS NOT DISTINCT FROM OLD.parent_phone_e164
     AND public.phone_tail(NEW.parent_phone_e164) IS DISTINCT FROM public.phone_tail(NEW.parent_phone) THEN
    NEW.parent_phone_e164 := NULL;
  END IF;

  IF NEW.phone_e164 IS DISTINCT FROM OLD.phone_e164
     OR public.phone_tail(NEW.phone) IS DISTINCT FROM public.phone_tail(OLD.phone) THEN
    IF _browser OR NEW.phone_e164 IS NULL THEN NEW.phone_verified := false; END IF;
  ELSIF _browser THEN
    NEW.phone_verified := OLD.phone_verified;
  END IF;

  IF NEW.parent_phone_e164 IS DISTINCT FROM OLD.parent_phone_e164
     OR public.phone_tail(NEW.parent_phone) IS DISTINCT FROM public.phone_tail(OLD.parent_phone) THEN
    IF _browser OR NEW.parent_phone_e164 IS NULL THEN NEW.parent_phone_verified := false; END IF;
  ELSIF _browser THEN
    NEW.parent_phone_verified := OLD.parent_phone_verified;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS b_guard_phone_identity ON public.profiles;
CREATE TRIGGER b_guard_phone_identity
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_phone_identity();

-- After a one-time code for a number with no account, the browser holds a
-- single-use token that can attach the number to the account signed in next.
ALTER TABLE public.phone_otps ADD COLUMN IF NOT EXISTS proof_hash text;

CREATE OR REPLACE FUNCTION public.use_phone_proof(_user_id uuid, _proof text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _phone text;
BEGIN
  IF _user_id IS NULL OR length(COALESCE(_proof, '')) < 32 THEN RETURN false; END IF;

  -- Staff accounts are never linked this way.
  IF EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _user_id
             AND r.role::text IN ('super_admin', 'admin', 'center_admin', 'teacher', 'mentor'))
     OR EXISTS (SELECT 1 FROM public.centre_staff s WHERE s.user_id = _user_id) THEN
    RETURN false;
  END IF;

  UPDATE public.phone_otps SET proof_hash = NULL, user_id = _user_id
  WHERE proof_hash = encode(sha256(convert_to(_proof, 'UTF8')), 'hex')
    AND verified_at > now() - interval '15 minutes'
  RETURNING phone INTO _phone;
  IF _phone IS NULL THEN RETURN false; END IF;

  -- Never replaces a different number already on the profile.
  UPDATE public.profiles
  SET phone = COALESCE(NULLIF(btrim(phone), ''), right(_phone, 10)),
      phone_e164 = _phone,
      phone_verified = true
  WHERE user_id = _user_id
    AND COALESCE(public.phone_tail(phone), public.phone_tail(_phone)) = public.phone_tail(_phone);
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.use_phone_proof(uuid, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_verified_phone(_proof text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT public.use_phone_proof(auth.uid(), _proof)
$$;
REVOKE ALL ON FUNCTION public.claim_verified_phone(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_verified_phone(text) TO authenticated;

-- The same for a sign-up that carries the token. Runs after on_auth_user_created.
CREATE OR REPLACE FUNCTION public.claim_signup_phone()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    PERFORM public.use_phone_proof(NEW.id, NEW.raw_user_meta_data ->> 'phone_proof');
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'phone token not applied: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_signup_phone() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER zz_claim_signup_phone
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.claim_signup_phone();

CREATE INDEX IF NOT EXISTS profiles_login_phone_idx
  ON public.profiles (phone_e164) WHERE phone_verified;
CREATE INDEX IF NOT EXISTS profiles_login_parent_phone_idx
  ON public.profiles (parent_phone_e164) WHERE parent_phone_verified;
CREATE INDEX IF NOT EXISTS phone_otps_proof_idx
  ON public.phone_otps (proof_hash) WHERE proof_hash IS NOT NULL;

-- ===========================================================================
-- 6. Question papers open with the test
-- ===========================================================================

-- One minute of lead, the same as the Start button.
DROP POLICY IF EXISTS "View questions of accessible tests" ON public.test_questions;
CREATE POLICY "View questions of accessible tests" ON public.test_questions FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.tests t
    WHERE t.id = test_questions.test_id
      AND (
        (t.is_published = true
         AND (t.starts_at IS NULL OR now() >= t.starts_at - interval '1 minute')
         AND NOT (SELECT public.is_centre_suspended_for_user(auth.uid())))
        OR public.is_admin_or_super(auth.uid())
        OR (t.centre_id IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'view', t.centre_id)))));

DROP POLICY IF EXISTS "Custom role: read" ON public.test_questions;
CREATE POLICY "Custom role: read" ON public.test_questions AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    (SELECT public.role_allows('test_platform:view', 'test_platform:create', 'test_platform:edit', 'reports:view'))
    OR EXISTS (SELECT 1 FROM public.tests t
               WHERE t.id = test_questions.test_id AND t.is_published = true
                 AND (t.starts_at IS NULL OR now() >= t.starts_at - interval '1 minute')));

-- Starting an attempt: the same minute of lead. Only people who may preview this
-- particular test are exempt.
CREATE OR REPLACE FUNCTION public.guard_client_attempt_start()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated')
     AND NEW.test_id IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM public.tests t
       WHERE t.id = NEW.test_id
         AND (
           (public.is_admin_or_super(auth.uid())
              AND (public.has_permission(auth.uid(), 'test_platform', 'view', NULL)
                   OR public.has_permission(auth.uid(), 'test_platform', 'edit', NULL)))
           OR (t.centre_id IS NOT NULL
               AND public.has_permission(auth.uid(), 'test_platform', 'view', t.centre_id))
           OR (t.is_published
               AND (t.starts_at IS NULL OR now() >= t.starts_at - interval '1 minute')
               AND (t.ends_at IS NULL OR now() <= t.ends_at + interval '5 minutes')
               AND (t.starts_at IS NULL OR COALESCE(t.open_window_minutes, 0) <= 0
                    OR now() <= t.starts_at + make_interval(mins => t.open_window_minutes + 5)))))
  THEN
    RAISE EXCEPTION 'This test is not open';
  END IF;
  RETURN NEW;
END;
$$;

-- ===========================================================================
-- 7. Question images
-- ===========================================================================

-- Question and option images are shown through long-lived signed links. The only
-- image a student's browser signs itself is a test's instruction image.

-- The object name inside a stored ".../object/public/question-images/<name>" link,
-- decoded once, as the app does before signing it.
CREATE OR REPLACE FUNCTION public.instruction_image_name(_url text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE
  _out text;
BEGIN
  SELECT convert_from(string_agg(
           CASE WHEN length(r.m[1]) = 3 THEN decode(substr(r.m[1], 2), 'hex')
                ELSE convert_to(r.m[1], 'UTF8') END,
           ''::bytea ORDER BY r.n), 'UTF8')
  INTO _out
  FROM regexp_matches(substring(_url FROM '/object/public/question-images/([^?]*)'), '(%[0-9A-Fa-f]{2}|.)', 'g')
       WITH ORDINALITY AS r(m, n);
  RETURN _out;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL; -- a badly encoded link matches nothing
END;
$$;

-- True for centre staff on a file uploaded by them or by a colleague at their centre.
CREATE OR REPLACE FUNCTION public.is_own_centre_upload(_owner text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.is_any_centre_staff(auth.uid())
     AND (_owner = auth.uid()::text
          OR EXISTS (SELECT 1 FROM public.centre_staff mine
                     JOIN public.centre_staff theirs ON theirs.centre_id = mine.centre_id
                     WHERE mine.user_id = auth.uid() AND theirs.user_id::text = _owner));
$$;
REVOKE ALL ON FUNCTION public.is_own_centre_upload(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_own_centre_upload(text) TO authenticated, service_role;

DROP POLICY IF EXISTS "Authenticated read question images" ON storage.objects;

DROP POLICY IF EXISTS "Read published instruction images" ON storage.objects;
CREATE POLICY "Read published instruction images" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'question-images' AND EXISTS (
    SELECT 1 FROM public.tests t
    WHERE t.is_published AND t.instructions_image_url IS NOT NULL
      AND public.instruction_image_name(t.instructions_image_url) = objects.name));

DROP POLICY IF EXISTS "Teachers read question images" ON storage.objects;
CREATE POLICY "Teachers read question images" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'question-images' AND public.has_role(auth.uid(), 'teacher'::public.app_role));

-- Admins: everything, as before. Centre staff: add files, and handle their centre's own.
DROP POLICY IF EXISTS "Staff manage question images" ON storage.objects;
CREATE POLICY "Staff manage question images" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'question-images' AND public.is_admin_or_super(auth.uid()))
  WITH CHECK (bucket_id = 'question-images' AND public.is_admin_or_super(auth.uid()));

DROP POLICY IF EXISTS "Centre staff add question images" ON storage.objects;
CREATE POLICY "Centre staff add question images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'question-images' AND public.is_any_centre_staff(auth.uid()));

DROP POLICY IF EXISTS "Centre staff read own question images" ON storage.objects;
CREATE POLICY "Centre staff read own question images" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'question-images' AND (
    public.is_own_centre_upload(owner_id)
    OR EXISTS (SELECT 1 FROM public.tests t
               WHERE t.centre_id IS NOT NULL AND t.instructions_image_url IS NOT NULL
                 AND public.instruction_image_name(t.instructions_image_url) = objects.name
                 AND public.has_permission(auth.uid(), 'test_platform', 'view', t.centre_id))));

DROP POLICY IF EXISTS "Centre staff change own question images" ON storage.objects;
CREATE POLICY "Centre staff change own question images" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'question-images' AND public.is_own_centre_upload(owner_id))
  WITH CHECK (bucket_id = 'question-images' AND public.is_own_centre_upload(owner_id));

DROP POLICY IF EXISTS "Centre staff remove own question images" ON storage.objects;
CREATE POLICY "Centre staff remove own question images" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'question-images' AND public.is_own_centre_upload(owner_id));

-- A custom role without any test permission does not browse the question images.
DROP POLICY IF EXISTS "Custom role: read" ON storage.objects;
CREATE POLICY "Custom role: read" ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
  USING (bucket_id <> 'question-images'
         OR (SELECT public.role_allows('test_platform:view', 'test_platform:create', 'test_platform:edit'))
         OR EXISTS (SELECT 1 FROM public.tests t
                    WHERE t.is_published AND t.instructions_image_url IS NOT NULL
                      AND public.instruction_image_name(t.instructions_image_url) = objects.name));

-- ===========================================================================
-- 8. Functions that skip row level security
--    (live definitions with only the permission checks changed)
-- ===========================================================================

CREATE OR REPLACE FUNCTION public.admin_force_submit_pending(_test_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _count int := 0;
  _att record;
BEGIN
  IF NOT public.staff_may('test_platform:edit') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  FOR _att IN
    SELECT id FROM public.test_attempts
    WHERE test_id = _test_id AND status = 'in_progress'
  LOOP
    UPDATE public.test_attempts
       SET status = 'submitted',
           submitted_at = COALESCE(submitted_at, now()),
           force_submitted_by = auth.uid(),
           force_submitted_at = now()
     WHERE id = _att.id;

    PERFORM public.score_test_attempt(_att.id);
    _count := _count + 1;
  END LOOP;

  IF _count > 0 THEN
    PERFORM public.refresh_test_leaderboard(_test_id);
  END IF;

  RETURN jsonb_build_object('submitted_count', _count);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_recompute_test_attempt(_attempt_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.staff_may('test_platform:edit') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  RETURN public.score_test_attempt(_attempt_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_reopen_attempt(_attempt_id uuid, _extra_minutes integer, _fresh boolean, _reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_attempt RECORD;
  v_new_id uuid;
  v_student_centre uuid;
  v_authorized boolean;
BEGIN
  IF NOT public.staff_may('test_platform:edit') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _extra_minutes IS NULL OR _extra_minutes < 1 OR _extra_minutes > 600 THEN
    RAISE EXCEPTION 'extra_minutes must be 1..600';
  END IF;

  SELECT * INTO v_attempt FROM public.test_attempts WHERE id = _attempt_id;
  IF v_attempt IS NULL THEN RAISE EXCEPTION 'Attempt not found'; END IF;

  v_authorized := public.is_admin_or_super(auth.uid());
  IF NOT v_authorized THEN
    SELECT centre_id INTO v_student_centre FROM public.profiles WHERE user_id = v_attempt.user_id;
    IF v_student_centre IS NOT NULL THEN
      v_authorized := public.has_permission(auth.uid(), 'test_platform', 'edit', v_student_centre);
    END IF;
  END IF;
  IF NOT v_authorized THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF _fresh THEN
    DELETE FROM public.test_attempts WHERE id = _attempt_id;
    INSERT INTO public.test_attempts (
      user_id, test_id, status, started_at, answers,
      time_override_minutes, time_override_started_at, reopened_by, reopened_reason
    ) VALUES (
      v_attempt.user_id, v_attempt.test_id, 'in_progress', now(), '{}'::jsonb,
      _extra_minutes, now(), auth.uid(), _reason
    ) RETURNING id INTO v_new_id;
  ELSE
    UPDATE public.test_attempts
    SET status = 'in_progress',
        score = NULL,
        correct_answers = NULL,
        percentile = NULL,
        submitted_at = NULL,
        started_at = now(),
        time_override_minutes = _extra_minutes,
        time_override_started_at = now(),
        reopened_by = auth.uid(),
        reopened_reason = _reason
    WHERE id = _attempt_id;
    v_new_id := _attempt_id;
  END IF;

  INSERT INTO public.test_reattempt_requests (
    user_id, test_id, attempt_id, reason, status, decided_by, decided_at, consumed_at
  ) VALUES (
    v_attempt.user_id, v_attempt.test_id, v_new_id,
    COALESCE(_reason, 'Admin reopen'), 'approved', auth.uid(), now(), now()
  );

  RETURN jsonb_build_object('attempt_id', v_new_id, 'extra_minutes', _extra_minutes, 'fresh', _fresh);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_question_bonus(_question_id uuid, _bonus boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_test_id uuid;
  v_attempt RECORD;
  v_count int := 0;
BEGIN
  IF NOT public.staff_may('test_platform:edit') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public.is_admin_or_super(auth.uid()) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT test_id INTO v_test_id FROM public.test_questions WHERE id = _question_id;
  IF v_test_id IS NULL THEN RAISE EXCEPTION 'Question not found'; END IF;

  UPDATE public.test_questions SET is_bonus = COALESCE(_bonus, false) WHERE id = _question_id;

  INSERT INTO public.test_question_bonus_log (question_id, test_id, marked_by, action)
  VALUES (_question_id, v_test_id, auth.uid(), CASE WHEN _bonus THEN 'marked' ELSE 'unmarked' END);

  FOR v_attempt IN
    SELECT id FROM public.test_attempts
    WHERE test_id = v_test_id AND status IN ('submitted','auto_submitted')
  LOOP
    PERFORM public.score_test_attempt(v_attempt.id);
    v_count := v_count + 1;
  END LOOP;

  BEGIN
    PERFORM public.refresh_test_leaderboard(v_test_id);
  EXCEPTION WHEN OTHERS THEN NULL; END;

  RETURN jsonb_build_object('updated_attempts', v_count, 'is_bonus', COALESCE(_bonus, false));
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_update_question_answer_key(_question_id uuid, _new_correct_answer jsonb, _reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_test_id uuid;
  v_test_centre_id uuid;
  v_old_correct_answer jsonb;
  v_attempt RECORD;
  v_count int := 0;
BEGIN
  IF NOT public.staff_may('test_platform:edit') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT test_id, correct_answer INTO v_test_id, v_old_correct_answer
  FROM public.test_questions WHERE id = _question_id;
  IF v_test_id IS NULL THEN RAISE EXCEPTION 'Question not found'; END IF;

  SELECT centre_id INTO v_test_centre_id FROM public.tests WHERE id = v_test_id;

  IF NOT (
    public.is_admin_or_super(auth.uid())
    OR (v_test_centre_id IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'edit', v_test_centre_id))
  ) THEN
    RAISE EXCEPTION 'Not authorized to edit this test''s questions';
  END IF;

  UPDATE public.test_questions
  SET correct_answer = _new_correct_answer
  WHERE id = _question_id;

  FOR v_attempt IN
    SELECT id FROM public.test_attempts
    WHERE test_id = v_test_id AND status IN ('submitted','auto_submitted')
  LOOP
    PERFORM public.score_test_attempt(v_attempt.id);
    v_count := v_count + 1;
  END LOOP;

  BEGIN
    PERFORM public.refresh_test_leaderboard(v_test_id);
  EXCEPTION WHEN OTHERS THEN NULL; END;

  INSERT INTO public.test_question_answer_key_log
    (question_id, test_id, old_correct_answer, new_correct_answer, changed_by, reason, updated_attempts)
  VALUES
    (_question_id, v_test_id, v_old_correct_answer, _new_correct_answer, auth.uid(), _reason, v_count);

  RETURN jsonb_build_object('updated_attempts', v_count, 'test_id', v_test_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_toggle_result_exclusion(_test_id uuid, _user_id uuid, _exclude boolean, _reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.staff_may('test_platform:edit') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
  IF NOT public.is_admin_or_super(auth.uid()) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF _exclude THEN
    INSERT INTO public.test_result_exclusions(test_id, user_id, excluded_by, reason)
    VALUES (_test_id, _user_id, auth.uid(), _reason)
    ON CONFLICT (test_id, user_id) DO UPDATE
      SET excluded_by = EXCLUDED.excluded_by, reason = EXCLUDED.reason, created_at = now();
  ELSE
    DELETE FROM public.test_result_exclusions
    WHERE test_id = _test_id AND user_id = _user_id;
  END IF;
  RETURN jsonb_build_object('test_id', _test_id, 'user_id', _user_id, 'excluded', _exclude);
END;
$function$;

CREATE OR REPLACE FUNCTION public.rescore_test(_test_id uuid, _note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_centre uuid;
  v_attempt RECORD;
  v_count int := 0;
  v_pass int;
BEGIN
  IF NOT public.staff_may('test_platform:create', 'test_platform:edit') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT centre_id INTO v_centre FROM public.tests WHERE id = _test_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Test not found'; END IF;
  IF NOT (
    public.is_admin_or_super(auth.uid())
    OR (v_centre IS NOT NULL AND public.has_permission(auth.uid(), 'test_platform', 'edit', v_centre))
  ) THEN
    RAISE EXCEPTION 'Not authorized to re-score this test';
  END IF;

  -- Two passes: percentiles compare against other attempts' scores, which are only
  -- all final after the first pass.
  FOR v_pass IN 1..2 LOOP
    v_count := 0;
    FOR v_attempt IN
      SELECT id FROM public.test_attempts
      WHERE test_id = _test_id AND status IN ('submitted','auto_submitted')
    LOOP
      PERFORM public.score_test_attempt(v_attempt.id);
      v_count := v_count + 1;
    END LOOP;
  END LOOP;

  BEGIN
    PERFORM public.refresh_test_leaderboard(_test_id);
  EXCEPTION WHEN OTHERS THEN NULL; END;

  DELETE FROM public.test_rescore_pending WHERE test_id = _test_id;
  INSERT INTO public.test_rescore_log (test_id, run_by, attempts, note)
  VALUES (_test_id, auth.uid(), v_count, _note);

  RETURN jsonb_build_object('rescored', v_count, 'test_id', _test_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.centre_assign_test_batches(_test_id uuid, _batch_ids uuid[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _centre_id uuid;
  _test_centre_id uuid;
  _test_is_global boolean;
  _foreign_batch_count integer;
  _current_ids uuid[];
  _other_centre_ids uuid[];
BEGIN
  IF NOT public.staff_may('test_platform:edit', 'batches:edit') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
  SELECT cs.centre_id INTO _centre_id
  FROM public.centre_staff cs
  WHERE cs.user_id = auth.uid()
  LIMIT 1;

  IF _centre_id IS NULL AND NOT public.is_admin_or_super(auth.uid()) THEN
    RAISE EXCEPTION 'Not a centre staff member';
  END IF;

  SELECT centre_id, is_global, cbt_allowed_batch_ids
  INTO _test_centre_id, _test_is_global, _current_ids
  FROM public.tests WHERE id = _test_id;

  IF _test_centre_id IS NOT NULL AND NOT COALESCE(_test_is_global, false) THEN
    RAISE EXCEPTION 'Only global (super-admin) tests can be assigned this way';
  END IF;

  IF _batch_ids IS NOT NULL AND array_length(_batch_ids, 1) > 0 THEN
    SELECT count(*) INTO _foreign_batch_count
    FROM public.course_batches
    WHERE id = ANY(_batch_ids) AND centre_id IS DISTINCT FROM _centre_id;
    IF _foreign_batch_count > 0 AND NOT public.is_admin_or_super(auth.uid()) THEN
      RAISE EXCEPTION 'Can only assign batches belonging to your own centre';
    END IF;
  END IF;

  SELECT COALESCE(array_agg(cb.id), '{}')
  INTO _other_centre_ids
  FROM unnest(COALESCE(_current_ids, '{}')) AS ids(id)
  JOIN public.course_batches cb ON cb.id = ids.id
  WHERE cb.centre_id IS DISTINCT FROM _centre_id;

  UPDATE public.tests
  SET cbt_allowed_batch_ids = (
    SELECT COALESCE(array_agg(DISTINCT x), '{}')
    FROM unnest(_other_centre_ids || COALESCE(_batch_ids, '{}')) AS x
  )
  WHERE id = _test_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_test_result_sheet(_test_id uuid)
 RETURNS TABLE(user_id uuid, roll_number text, full_name text, batch_id uuid, batch_name text, batch_code text, subjects jsonb, total_score numeric, percentage numeric, rank_label text, rank_num integer, status text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_test RECORD;
  v_total_marks numeric;
  v_scoped boolean;
  v_caller_centre_id uuid;
BEGIN
  IF NOT public.staff_may('test_platform:view', 'test_platform:export', 'student_reports:view') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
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

  v_total_marks := COALESCE(NULLIF(v_test.total_marks, 0), 1);

  RETURN QUERY
  WITH
  excluded_users AS (
    SELECT tre.user_id AS uid FROM public.test_result_exclusions tre WHERE tre.test_id = _test_id
  ),
  attempts AS (
    SELECT DISTINCT ON (ta.user_id)
      ta.user_id AS uid, ta.score, ta.metadata, ta.result, ta.submitted_at
    FROM public.test_attempts ta
    WHERE ta.test_id = _test_id
      AND ta.status IN ('submitted', 'auto_submitted')
      AND ta.user_id NOT IN (SELECT eu.uid FROM excluded_users eu)
    ORDER BY ta.user_id, ta.submitted_at DESC NULLS LAST
  ),
  audience AS (
    SELECT DISTINCT sb.user_id AS uid
    FROM public.student_batches sb
    WHERE v_test.cbt_allowed_batch_ids IS NOT NULL
      AND array_length(v_test.cbt_allowed_batch_ids, 1) > 0
      AND sb.batch_id = ANY(v_test.cbt_allowed_batch_ids)
      AND sb.user_id NOT IN (SELECT eu.uid FROM excluded_users eu)
    UNION
    SELECT e.user_id AS uid
    FROM public.enrollments e
    WHERE v_test.course_id IS NOT NULL
      AND e.course_id = v_test.course_id AND e.is_active = true
      AND e.user_id NOT IN (SELECT eu.uid FROM excluded_users eu)
    UNION
    SELECT a.uid FROM attempts a
  ),
  joined AS (
    SELECT p.user_id AS uid, p.roll_number, p.full_name,
           COALESCE(mb.mbid, p.batch_id) AS bid,
           cb.name AS batch_name, cb.code AS batch_code,
           a.score, a.metadata, a.result, a.submitted_at, (a.uid IS NOT NULL) AS is_present
    FROM audience aud
    JOIN public.profiles p ON p.user_id = aud.uid
    LEFT JOIN LATERAL (
      SELECT sb.batch_id AS mbid
      FROM public.student_batches sb
      WHERE sb.user_id = p.user_id
        AND v_test.cbt_allowed_batch_ids IS NOT NULL
        AND sb.batch_id = ANY(v_test.cbt_allowed_batch_ids)
      ORDER BY (sb.batch_id IS NOT DISTINCT FROM p.batch_id) DESC, sb.created_at
      LIMIT 1
    ) mb ON true
    LEFT JOIN public.course_batches cb ON cb.id = COALESCE(mb.mbid, p.batch_id)
    LEFT JOIN attempts a ON a.uid = p.user_id
    WHERE NOT v_scoped OR p.centre_id = v_caller_centre_id
  ),
  with_subjects AS (
    SELECT j.*,
      CASE WHEN j.is_present AND jsonb_typeof(j.metadata -> 'subjects') = 'object' THEN (
        SELECT jsonb_object_agg(
          s.key,
          CASE
            WHEN jsonb_typeof(s.value) = 'object' THEN COALESCE((s.value ->> 'score')::numeric, 0)
            WHEN jsonb_typeof(s.value) = 'number' THEN (s.value)::text::numeric
            ELSE COALESCE(NULLIF(s.value #>> '{}', '')::numeric, 0)
          END
        )
        FROM jsonb_each(j.metadata -> 'subjects') s
      ) ELSE NULL END AS subj_obj
    FROM joined j
  ),
  nta AS (
    SELECT * FROM public.nta_rank(
      (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'key', a.uid::text,
                'score', COALESCE(a.score, 0),
                'submitted_at', a.submitted_at,
                'subjects', COALESCE(a.result -> 'subjects', a.metadata -> 'subjects', '{}'::jsonb)
              )), '[]'::jsonb)
       FROM attempts a),
      v_test.exam_pattern
    )
  ),
  ranked AS (
    SELECT w.*,
      CASE WHEN w.is_present THEN ROUND(COALESCE(w.score, 0) * 100.0 / v_total_marks, 2) ELSE NULL END AS pct,
      CASE WHEN w.is_present THEN n.rank_num ELSE NULL END AS r_num
    FROM with_subjects w
    LEFT JOIN nta n ON n.row_key = w.uid::text
  )
  SELECT r.uid, r.roll_number, r.full_name, r.bid, r.batch_name, r.batch_code,
         COALESCE(r.subj_obj, '{}'::jsonb),
         CASE WHEN r.is_present THEN COALESCE(r.score, 0) ELSE NULL END,
         r.pct,
         CASE WHEN r.is_present THEN r.r_num::text ELSE 'ABS' END,
         r.r_num::int,
         CASE WHEN r.is_present THEN 'present' ELSE 'absent' END
  FROM ranked r
  ORDER BY
    CASE WHEN r.is_present THEN 0 ELSE 1 END,
    r.r_num NULLS LAST,
    r.roll_number NULLS LAST,
    r.full_name NULLS LAST;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_test_not_attempted(_test_id uuid)
 RETURNS TABLE(user_id uuid, full_name text, roll_number text, batch_id uuid, batch_name text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
DECLARE
  v_test RECORD;
  v_scoped boolean;
  v_caller_centre_id uuid;
BEGIN
  IF NOT public.staff_may('test_platform:view', 'test_platform:export', 'student_reports:view') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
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

CREATE OR REPLACE FUNCTION public.admin_combined_result_ranks(_test_a uuid, _test_b uuid)
 RETURNS TABLE(merge_key text, rank_p1 integer, rank_p2 integer, rank_combined integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_pattern text;
BEGIN
  IF NOT public.staff_may('test_platform:view', 'test_platform:export', 'student_reports:view') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT (
    public.is_admin_or_super(auth.uid())
    OR public.has_role(auth.uid(), 'teacher'::app_role)
    OR public.has_role(auth.uid(), 'center_admin'::app_role)
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT t.exam_pattern INTO v_pattern FROM public.tests t WHERE t.id = _test_a;

  RETURN QUERY
  WITH latest AS (
    SELECT DISTINCT ON (ta.test_id, ta.user_id)
      ta.test_id, ta.user_id, ta.score, ta.submitted_at,
      COALESCE(ta.result -> 'subjects', ta.metadata -> 'subjects', '{}'::jsonb) AS subj
    FROM public.test_attempts ta
    WHERE ta.test_id IN (_test_a, _test_b)
      AND ta.status IN ('submitted', 'auto_submitted')
      AND NOT EXISTS (
        SELECT 1 FROM public.test_result_exclusions e
        WHERE e.test_id = ta.test_id AND e.user_id = ta.user_id
      )
    ORDER BY ta.test_id, ta.user_id, ta.submitted_at DESC NULLS LAST
  ),
  keyed AS (
    SELECT l.*,
      CASE WHEN p.roll_number IS NOT NULL AND btrim(p.roll_number) <> ''
           THEN 'R:' || btrim(p.roll_number)
           ELSE 'U:' || l.user_id::text END AS mkey
    FROM latest l
    LEFT JOIN public.profiles p ON p.user_id = l.user_id
  ),
  dedup AS (
    SELECT DISTINCT ON (k.test_id, k.mkey) k.*
    FROM keyed k
    ORDER BY k.test_id, k.mkey, k.submitted_at DESC NULLS LAST
  ),
  p1 AS (
    SELECT * FROM public.nta_rank(
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('key', d.mkey, 'score', COALESCE(d.score, 0), 'submitted_at', d.submitted_at, 'subjects', d.subj)), '[]'::jsonb)
       FROM dedup d WHERE d.test_id = _test_a),
      v_pattern)
  ),
  p2 AS (
    SELECT * FROM public.nta_rank(
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('key', d.mkey, 'score', COALESCE(d.score, 0), 'submitted_at', d.submitted_at, 'subjects', d.subj)), '[]'::jsonb)
       FROM dedup d WHERE d.test_id = _test_b),
      v_pattern)
  ),
  pc AS (
    SELECT * FROM public.nta_rank(
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('key', d.mkey, 'score', COALESCE(d.score, 0), 'submitted_at', d.submitted_at, 'subjects', d.subj)), '[]'::jsonb)
       FROM dedup d),
      v_pattern)
  ),
  keys AS (SELECT DISTINCT d.mkey FROM dedup d)
  SELECT k.mkey, p1.rank_num, p2.rank_num, pc.rank_num
  FROM keys k
  LEFT JOIN p1 ON p1.row_key = k.mkey
  LEFT JOIN p2 ON p2.row_key = k.mkey
  LEFT JOIN pc ON pc.row_key = k.mkey;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_user_role(_user_id uuid, _role app_role)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.staff_may('users:edit') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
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

CREATE OR REPLACE FUNCTION public.admin_emails_for_user_ids(_user_ids uuid[])
 RETURNS TABLE(user_id uuid, email text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.staff_may('users:view', 'centres:view', 'centres:edit') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
  IF NOT public.is_admin_or_super(auth.uid()) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  RETURN QUERY
  SELECT u.id, u.email::text
  FROM auth.users u
  WHERE u.id = ANY(_user_ids);
END;
$function$;

CREATE OR REPLACE FUNCTION public.lookup_user_id_by_email(_email text)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id uuid;
BEGIN
  IF NOT public.staff_may('users:view', 'users:create', 'centres:create', 'centres:edit') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
  IF NOT public.is_admin_or_super(auth.uid()) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  SELECT id INTO v_id FROM auth.users WHERE lower(email) = lower(_email) LIMIT 1;
  RETURN v_id;
END $function$;

CREATE OR REPLACE FUNCTION public.admin_get_school_contacts(_school_ids uuid[] DEFAULT NULL::uuid[])
 RETURNS TABLE(id uuid, contact_person text, contact_email text, contact_phone text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.staff_may('students:view') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
  IF NOT public.is_admin_or_super(auth.uid()) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  RETURN QUERY
  SELECT s.id, s.contact_person, s.contact_email, s.contact_phone
  FROM public.schools s
  WHERE _school_ids IS NULL OR s.id = ANY(_school_ids);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_test_series_order_registrations()
 RETURNS TABLE(order_id uuid, item_id uuid, item_title text, amount numeric, created_at timestamp with time zone, order_status text, user_id uuid, full_name text, email text, phone text, class_level text, target_exam text, city text, state text, parent_phone text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.staff_may('test_series_registrations:view') THEN RAISE EXCEPTION 'Your role does not allow this'; END IF;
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
$function$;

CREATE OR REPLACE FUNCTION public.get_attempt_response_sheet(_attempt_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_attempt RECORD;
  v_questions jsonb;
  v_released boolean;
  v_student_centre uuid;
  v_authorized boolean;
BEGIN
  SELECT * INTO v_attempt FROM public.test_attempts WHERE id = _attempt_id;
  IF v_attempt IS NULL THEN RAISE EXCEPTION 'Attempt not found'; END IF;

  v_authorized := v_attempt.user_id = auth.uid()
    OR (public.is_admin_or_super(auth.uid()) AND public.staff_may('test_platform:view', 'student_reports:view', 'students:view'))
    OR public.has_role(auth.uid(), 'teacher'::app_role);
  IF NOT v_authorized THEN
    SELECT centre_id INTO v_student_centre FROM public.profiles WHERE user_id = v_attempt.user_id;
    IF v_student_centre IS NOT NULL THEN
      v_authorized := public.has_permission(auth.uid(), 'test_platform', 'view', v_student_centre);
    END IF;
  END IF;
  IF NOT v_authorized THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF v_attempt.status NOT IN ('submitted','auto_submitted') THEN
    RAISE EXCEPTION 'Attempt not submitted';
  END IF;

  v_released := public.test_results_released(v_attempt.test_id);

  SELECT jsonb_agg(
    jsonb_build_object(
      'id', q.id,
      'position', q.position,
      'display_index', ord.rn - 1,
      'subject', q.subject,
      'topic', q.topic,
      'question_text', q.question_text,
      'question_image_url', q.question_image_url,
      'question_type', COALESCE(q.question_type, 'mcq-single'),
      'options', q.options,
      'option_images', q.option_images,
      'match_left', q.match_left,
      'correct_answer', CASE WHEN v_released THEN q.correct_answer ELSE NULL END,
      'numerical_answer', CASE WHEN v_released THEN q.numerical_answer ELSE NULL END,
      'numerical_answers', CASE WHEN v_released THEN to_jsonb(q.numerical_answers) ELSE NULL END,
      'answer_count', q.answer_count,
      'answer_order_matters', q.answer_order_matters,
      'answer_match_mode', q.answer_match_mode,
      'explanation', CASE WHEN v_released THEN q.explanation ELSE NULL END,
      'solution_image_url', CASE WHEN v_released THEN q.solution_image_url ELSE NULL END,
      'marks_correct', q.marks_correct,
      'marks_wrong', q.marks_wrong,
      'is_bonus', COALESCE(q.is_bonus, false),
      'selected', v_attempt.answers -> q.id::text -> 'selected'
    ) ORDER BY ord.rn
  )
  INTO v_questions
  FROM public.test_questions q
  JOIN LATERAL (
    SELECT
      CASE
        WHEN v_attempt.question_order IS NOT NULL
          THEN (SELECT ord2.rn
                FROM jsonb_array_elements_text(v_attempt.question_order) WITH ORDINALITY AS ord2(qid, rn)
                WHERE ord2.qid = q.id::text)
        ELSE q.position
      END AS rn
  ) ord ON true
  WHERE q.test_id = v_attempt.test_id;

  RETURN jsonb_build_object(
    'attempt_id', v_attempt.id,
    'test_id', v_attempt.test_id,
    'released', v_released,
    'status', v_attempt.status,
    'score', v_attempt.score,
    'percentile', v_attempt.percentile,
    'metadata', v_attempt.metadata,
    'questions', COALESCE(v_questions, '[]'::jsonb)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_test_result_bundle(_attempt_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_attempt RECORD;
  v_test RECORD;
  v_subjects jsonb;
  v_rank jsonb;
  v_student_centre uuid;
  v_authorized boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_attempt FROM public.test_attempts WHERE id = _attempt_id;
  IF v_attempt IS NULL THEN RAISE EXCEPTION 'Attempt not found'; END IF;

  v_authorized := v_attempt.user_id = auth.uid()
    OR (public.is_admin_or_super(auth.uid()) AND public.staff_may('test_platform:view', 'student_reports:view', 'students:view'))
    OR public.has_role(auth.uid(), 'teacher'::app_role);
  IF NOT v_authorized THEN
    SELECT centre_id INTO v_student_centre FROM public.profiles WHERE user_id = v_attempt.user_id;
    IF v_student_centre IS NOT NULL THEN
      v_authorized := public.has_permission(auth.uid(), 'test_platform', 'view', v_student_centre);
    END IF;
  END IF;
  IF NOT v_authorized THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT id, title, ends_at, auto_release, results_released_at, total_marks
  INTO v_test
  FROM public.tests
  WHERE id = v_attempt.test_id;

  SELECT COALESCE(jsonb_object_agg(subj, jsonb_build_object('total', total, 'max_score', max_score)), '{}'::jsonb)
  INTO v_subjects
  FROM (
    SELECT COALESCE(NULLIF(trim(q.subject), ''), 'General') AS subj,
           count(*) AS total,
           SUM(COALESCE(q.marks_correct, 1)) AS max_score
    FROM public.test_questions q
    WHERE q.test_id = v_attempt.test_id
    GROUP BY 1
  ) s;

  v_rank := public.get_test_rank(_attempt_id);

  RETURN jsonb_build_object(
    'attempt', jsonb_build_object(
      'id', v_attempt.id,
      'user_id', v_attempt.user_id,
      'test_id', v_attempt.test_id,
      'test_name', v_attempt.test_name,
      'score', v_attempt.score,
      'total_questions', v_attempt.total_questions,
      'correct_answers', v_attempt.correct_answers,
      'percentile', v_attempt.percentile,
      'time_spent_seconds', v_attempt.time_spent_seconds,
      'metadata', v_attempt.metadata,
      'status', v_attempt.status,
      'submitted_at', v_attempt.submitted_at,
      'answers', v_attempt.answers
    ),
    'test', CASE WHEN v_test IS NULL THEN NULL ELSE jsonb_build_object(
      'id', v_test.id,
      'title', v_test.title,
      'ends_at', v_test.ends_at,
      'auto_release', v_test.auto_release,
      'results_released_at', v_test.results_released_at,
      'total_marks', v_test.total_marks
    ) END,
    'subjects_max', v_subjects,
    'rank', v_rank
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_test_rank(_attempt_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_attempt RECORD;
  v_test RECORD;
  v_released boolean;
  v_excluded boolean;
  v_cache RECORD;
  v_compare_score numeric;
  v_self jsonb;
  v_student_centre uuid;
  v_authorized boolean;
BEGIN
  SELECT * INTO v_attempt FROM public.test_attempts WHERE id = _attempt_id;
  IF v_attempt IS NULL THEN RETURN jsonb_build_object('error','not_found'); END IF;

  v_authorized := v_attempt.user_id = auth.uid()
    OR (public.is_admin_or_super(auth.uid()) AND public.staff_may('test_platform:view', 'student_reports:view', 'students:view'))
    OR public.has_role(auth.uid(),'teacher'::app_role);
  IF NOT v_authorized THEN
    SELECT centre_id INTO v_student_centre FROM public.profiles WHERE user_id = v_attempt.user_id;
    IF v_student_centre IS NOT NULL THEN
      v_authorized := public.has_permission(auth.uid(), 'test_platform', 'view', v_student_centre)
        OR public.has_permission(auth.uid(), 'student_reports', 'view', v_student_centre);
    END IF;
  END IF;
  IF NOT v_authorized THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.test_result_exclusions
    WHERE test_id = v_attempt.test_id AND user_id = v_attempt.user_id
  ) INTO v_excluded;

  SELECT * INTO v_test FROM public.tests WHERE id = v_attempt.test_id;
  v_released := public.test_results_released(v_attempt.test_id);

  IF v_excluded THEN
    RETURN jsonb_build_object('excluded', true, 'released', v_released, 'your_score', v_attempt.score);
  END IF;

  IF NOT v_released THEN
    RETURN jsonb_build_object('released', false, 'release_at', v_test.ends_at, 'your_score', v_attempt.score);
  END IF;

  SELECT * INTO v_cache FROM public.test_leaderboard_cache WHERE test_id = v_attempt.test_id;
  IF v_cache IS NULL OR v_cache.computed_at < now() - interval '30 seconds' THEN
    PERFORM public.refresh_test_leaderboard(v_attempt.test_id);
    SELECT * INTO v_cache FROM public.test_leaderboard_cache WHERE test_id = v_attempt.test_id;
  END IF;

  SELECT r INTO v_self
  FROM jsonb_array_elements(COALESCE(v_cache.ranks, '[]'::jsonb)) r
  WHERE (r->>'user_id')::uuid = v_attempt.user_id
  LIMIT 1;

  v_compare_score := COALESCE((v_self->>'score')::numeric, v_attempt.score);

  RETURN jsonb_build_object(
    'released', true,
    'excluded', false,
    'rank', COALESCE((v_self->>'rank')::int, NULL),
    'total', COALESCE(v_cache.total_attempts, 0),
    'percentile', COALESCE((v_self->>'percentile')::numeric, NULL),
    'your_score', v_compare_score,
    'topper_score', v_cache.topper_score,
    'average_score', ROUND(COALESCE(v_cache.average_score, 0)::numeric, 2)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_test_question_answers(_test_id uuid)
 RETURNS TABLE(id uuid, correct_answer jsonb, explanation text, numerical_answer numeric, question_type text, tolerance numeric, numerical_answers numeric[], answer_count smallint, answer_order_matters boolean, answer_match_mode text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT (
    ((public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role)) AND public.staff_may('test_platform:view', 'test_platform:edit'))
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

CREATE OR REPLACE FUNCTION public.restore_attempt_from_snapshot(_attempt_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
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
  IF v_attempt.user_id IS DISTINCT FROM auth.uid() AND NOT (public.is_admin_or_super(auth.uid()) AND public.staff_may('test_platform:edit')) THEN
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

CREATE OR REPLACE FUNCTION public.admin_get_lessons_full(_course_id uuid)
 RETURNS TABLE(id uuid, video_url text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT l.id, l.video_url
  FROM public.lessons l
  WHERE l.course_id = _course_id
    AND (
      ((has_role(auth.uid(), 'admin'::app_role)
      OR has_role(auth.uid(), 'super_admin'::app_role)) AND public.staff_may('courses:view', 'courses:create', 'courses:edit'))
    );
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_question_bank_full(_ids uuid[])
 RETURNS TABLE(id uuid, correct_answer jsonb, numerical_answer numeric, explanation text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT (
    ((public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role)) AND public.staff_may('test_platform:view', 'test_platform:create', 'test_platform:edit'))
    OR public.has_role(auth.uid(), 'teacher'::app_role)
    OR public.is_any_centre_staff(auth.uid())
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  RETURN QUERY
  SELECT q.id, q.correct_answer::jsonb, q.numerical_answer, q.explanation
  FROM public.question_bank q
  WHERE q.id = ANY(_ids)
    AND (
      ((public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'super_admin'::app_role)) AND public.staff_may('test_platform:view', 'test_platform:create', 'test_platform:edit'))
      OR q.created_by = auth.uid()
      OR (q.centre_id IS NOT NULL AND public.is_centre_staff(auth.uid(), q.centre_id))
      OR (q.centre_id IS NULL AND public.is_any_centre_staff(auth.uid()))
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_test_questions_full(_test_id uuid)
 RETURNS TABLE(id uuid, correct_answer jsonb, numerical_answer numeric, explanation text, tolerance numeric, answer_range_min numeric, answer_range_max numeric, solution_image_url text, numerical_answers numeric[], answer_count smallint, answer_order_matters boolean, answer_match_mode text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT (
    (public.is_admin_or_super(auth.uid()) AND public.staff_may('test_platform:view', 'test_platform:create', 'test_platform:edit'))
    OR EXISTS (
      SELECT 1 FROM public.tests t
      WHERE t.id = _test_id
        AND t.centre_id IS NOT NULL
        AND public.is_centre_staff(auth.uid(), t.centre_id)
      AND public.staff_may('test_platform:view', 'test_platform:create', 'test_platform:edit')
    )
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  RETURN QUERY
  SELECT q.id, q.correct_answer::jsonb, q.numerical_answer, q.explanation,
         q.tolerance, q.answer_range_min, q.answer_range_max, q.solution_image_url,
         q.numerical_answers, q.answer_count, q.answer_order_matters, q.answer_match_mode
  FROM public.test_questions q
  WHERE q.test_id = _test_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_check_test_images(_test_ids uuid[])
 RETURNS TABLE(test_id uuid, total_refs integer, missing_refs integer, broken_questions integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'storage'
AS $function$
  WITH allowed AS (
    SELECT t.id
    FROM public.tests t
    WHERE t.id = ANY (_test_ids)
      AND (
        (public.is_admin_or_super(auth.uid()) AND public.staff_may('test_platform:view', 'test_platform:create', 'test_platform:edit'))
        OR (t.centre_id IS NOT NULL AND public.is_centre_staff(auth.uid(), t.centre_id) AND public.staff_may('test_platform:view', 'test_platform:create', 'test_platform:edit'))
      )
  ),
  refs AS (
    SELECT q.test_id, q.id AS qid,
      (regexp_matches(
        concat_ws(' ', q.question_text, q.options::text, q.option_images::text, q.question_image_url, q.stem_image_url,
                  q.solution_image_url, q.explanation, q.match_left::text),
        'object/(?:sign|public|authenticated)/question-images/([^?"'' \\)<>]+)', 'g'))[1] AS path
    FROM public.test_questions q
    JOIN allowed a ON a.id = q.test_id
  ),
  chk AS (
    SELECT r.test_id, r.qid, (o.id IS NULL) AS missing
    FROM refs r
    LEFT JOIN storage.objects o
      ON o.bucket_id = 'question-images'
     AND o.name = public._pct_decode(r.path)
  )
  SELECT c.test_id,
         count(*)::int,
         (count(*) FILTER (WHERE c.missing))::int,
         (count(DISTINCT c.qid) FILTER (WHERE c.missing))::int
  FROM chk c
  GROUP BY c.test_id;
$function$;

CREATE OR REPLACE FUNCTION public.admin_live_class_urls()
 RETURNS TABLE(id uuid, meeting_url text, recording_url text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT lc.id, lc.meeting_url, lc.recording_url
  FROM public.live_classes lc
  WHERE (public.is_admin_or_super(auth.uid()) AND public.staff_may('live_classes:view', 'live_classes:edit'))
     OR (lc.centre_id IS NOT NULL
         AND public.has_permission(auth.uid(), 'live_classes', 'edit', lc.centre_id));
$function$;

CREATE OR REPLACE FUNCTION public.admin_list_alumni_submissions()
 RETURNS SETOF alumni_submissions
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT * FROM public.alumni_submissions
  WHERE public.is_admin_or_super(auth.uid()) AND public.staff_may('alumni_submissions:view')
  ORDER BY created_at DESC;
$function$;
