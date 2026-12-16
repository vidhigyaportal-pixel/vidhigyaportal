-- New Supabase projects require explicit table grants in addition to RLS.
-- Public visitors only need catalogue/content reads and public form inserts.
GRANT SELECT ON TABLE
  public.achievement_posters, public.blog_categories, public.blog_posts,
  public.books, public.boost_page_content, public.boost_settings,
  public.boost_syllabus_resources, public.centre_banners,
  public.centre_carousel_banners, public.centre_gallery, public.centre_updates,
  public.centres, public.contact_channels, public.course_offerings,
  public.courses, public.exams, public.franchise_contacts,
  public.gallery_album_images, public.gallery_albums, public.landing_advantages,
  public.landing_hero_banners, public.landing_page_config,
  public.leadership_profiles, public.leadership_sections, public.module_pack_items,
  public.module_packs, public.platform_settings, public.site_banners,
  public.site_pages, public.site_stats, public.site_testimonials,
  public.test_series, public.test_series_images, public.tests, public.toppers
TO anon;

GRANT INSERT ON TABLE public.alumni_submissions, public.course_enquiries,
  public.enquiries, public.landing_page_leads TO anon;

-- Grant authenticated CRUD only where an existing RLS policy permits the operation.
-- Tables with restricted metadata retain their original column grants below.
DO $$
DECLARE
  permission record;
BEGIN
  FOR permission IN
    SELECT DISTINCT t.relname, action.cmd
    FROM pg_catalog.pg_class AS t
    JOIN pg_catalog.pg_namespace AS n ON n.oid = t.relnamespace
    JOIN pg_catalog.pg_policies AS policy
      ON policy.schemaname = n.nspname AND policy.tablename = t.relname
    CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) AS action(cmd)
    WHERE n.nspname = 'public' AND t.relkind IN ('r', 'p') AND t.relrowsecurity
      AND policy.permissive = 'PERMISSIVE'
      AND policy.roles && ARRAY['public', 'authenticated']::name[]
      AND policy.cmd IN ('ALL', action.cmd)
      AND t.relname NOT IN (
        'email_send_log', 'email_send_state', 'email_unsubscribe_tokens',
        'phone_otps', 'suppressed_emails', 'test_attempt_answer_snapshots',
        'test_attempt_numeric_specs', 'test_rescore_log', 'test_rescore_pending'
      )
      AND (action.cmd <> 'SELECT' OR t.relname NOT IN (
        'alumni_submissions', 'chapter_quiz_questions', 'lessons', 'live_classes',
        'question_bank', 'schools', 'subtopic_quiz_questions', 'test_questions'
      ))
  LOOP
    EXECUTE format('GRANT %s ON TABLE public.%I TO authenticated', permission.cmd, permission.relname);
  END LOOP;
END;
$$;

-- The earlier security migrations already grant approved columns on the other
-- protected tables. Subtopic quizzes use a narrower student-facing question list.
GRANT SELECT (id, quiz_id, question_text, option_a, option_b, option_c, option_d,
  marks, negative_marks, position)
ON public.subtopic_quiz_questions TO authenticated;

-- Edge Functions use the Supabase service role from their server environment.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
