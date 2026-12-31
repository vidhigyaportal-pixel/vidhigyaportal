-- The "Anyone can view published chapters" policy is meant for signed-out visitors,
-- but anon has no SELECT on the table, so the public course page shows no
-- curriculum, and reading lessons fails too (its policy looks chapters up).
-- RLS still limits rows to published chapters of published courses.
GRANT SELECT ON public.chapters TO anon;

-- Same gap for "Reviews are viewable by everyone".
GRANT SELECT ON public.course_reviews TO anon;
