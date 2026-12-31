-- Earlier migrations revoked SELECT on a few private columns, but on this database
-- the API roles hold no table-level SELECT at all, so every read of these two tables
-- failed with "permission denied". Grant the non-private columns. RLS still applies.

-- video_url stays private: students get it from get_lesson_video_url(), staff from
-- admin_get_lessons_full().
GRANT SELECT (
  id, course_id, chapter_id, slug, title, position, duration_seconds,
  is_free_preview, is_published, type, lecture_id, created_at, updated_at
) ON public.lessons TO anon, authenticated;

-- Contact person, email and phone stay private: staff get them from
-- admin_get_school_contacts().
GRANT SELECT (
  id, name, code, city, country, board, address, is_active,
  created_by, created_at, updated_at
) ON public.schools TO authenticated;
