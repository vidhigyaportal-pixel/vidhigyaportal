
-- =========================================================
-- 1. SITE TESTIMONIALS
-- =========================================================
CREATE TABLE public.site_testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  rank_label text,
  quote text NOT NULL,
  avatar_url text,
  rating int DEFAULT 5,
  region text,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.site_testimonials TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_testimonials TO authenticated;
GRANT ALL ON public.site_testimonials TO service_role;
ALTER TABLE public.site_testimonials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read active testimonials" ON public.site_testimonials
  FOR SELECT USING (is_active = true OR public.is_admin_or_super(auth.uid()));
CREATE POLICY "Admins manage testimonials" ON public.site_testimonials
  FOR ALL USING (public.is_admin_or_super(auth.uid()))
  WITH CHECK (public.is_admin_or_super(auth.uid()));
CREATE TRIGGER trg_site_testimonials_updated BEFORE UPDATE ON public.site_testimonials
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- 2. SITE STATS (homepage counter strip)
-- =========================================================
CREATE TABLE public.site_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  label text NOT NULL,
  value text NOT NULL,
  suffix text,
  icon text,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.site_stats TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_stats TO authenticated;
GRANT ALL ON public.site_stats TO service_role;
ALTER TABLE public.site_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read active stats" ON public.site_stats
  FOR SELECT USING (is_active = true OR public.is_admin_or_super(auth.uid()));
CREATE POLICY "Admins manage stats" ON public.site_stats
  FOR ALL USING (public.is_admin_or_super(auth.uid()))
  WITH CHECK (public.is_admin_or_super(auth.uid()));
CREATE TRIGGER trg_site_stats_updated BEFORE UPDATE ON public.site_stats
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- 3. LEADERSHIP PROFILES + SECTIONS
-- =========================================================
CREATE TABLE public.leadership_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  title text,
  hero_photo_url text,
  headline text,
  pull_quote text,
  intro text,
  recognition_text text,
  tags text[] DEFAULT '{}',
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.leadership_profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leadership_profiles TO authenticated;
GRANT ALL ON public.leadership_profiles TO service_role;
ALTER TABLE public.leadership_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read active leaders" ON public.leadership_profiles
  FOR SELECT USING (is_active = true OR public.is_admin_or_super(auth.uid()));
CREATE POLICY "Admins manage leaders" ON public.leadership_profiles
  FOR ALL USING (public.is_admin_or_super(auth.uid()))
  WITH CHECK (public.is_admin_or_super(auth.uid()));
CREATE TRIGGER trg_leadership_profiles_updated BEFORE UPDATE ON public.leadership_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.leadership_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  leadership_id uuid NOT NULL REFERENCES public.leadership_profiles(id) ON DELETE CASCADE,
  heading text NOT NULL,
  body text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.leadership_sections TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leadership_sections TO authenticated;
GRANT ALL ON public.leadership_sections TO service_role;
ALTER TABLE public.leadership_sections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read leader sections" ON public.leadership_sections
  FOR SELECT USING (true);
CREATE POLICY "Admins manage leader sections" ON public.leadership_sections
  FOR ALL USING (public.is_admin_or_super(auth.uid()))
  WITH CHECK (public.is_admin_or_super(auth.uid()));
CREATE TRIGGER trg_leadership_sections_updated BEFORE UPDATE ON public.leadership_sections
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_leadership_sections_leader ON public.leadership_sections(leadership_id, sort_order);

-- =========================================================
-- 4. SEED CONTENT
-- =========================================================
INSERT INTO public.site_testimonials (name, rank_label, quote, sort_order) VALUES
('Ishita Verma', 'AIR 112 — NEET UG 2024', 'Personal attention from mentors and constant test practice made all the difference in my final year.', 2);

INSERT INTO public.site_stats (key, label, value, icon, sort_order) VALUES
('air_top_100',  'AIR in JEE Top 100', '30+',     'Trophy',        1),
('iit_select',   'IIT Selections',     '2,500+',  'GraduationCap', 2),
('neet_qual',    'NEET Qualifiers',    '5,000+',  'Star',          3),
('legacy_years', 'Years of Legacy',    '40+',     'ShieldCheck',   4);

WITH ins AS (
  INSERT INTO public.leadership_profiles (slug, name, title, headline, pull_quote, intro, recognition_text, tags, sort_order) VALUES
  ('baahul-shastri', 'Baahul Shastri', 'Founder & Director, Vidhigya',
    'Founded Vidhigya in 2014.',
    NULL,
    'Baahul Shastri founded Vidhigya in 2014 and is its Director.',
    NULL,
    ARRAY['Founder','Director'], 1),
  ('kritii-shastri', 'Kritii Shastri', 'Co-Founder, Vidhigya',
    'Co-Founder of Vidhigya.',
    NULL,
    'Kritii Shastri is a Co-Founder of Vidhigya.',
    NULL,
    ARRAY['Co-Founder'], 2),
  ('samip-mohan', 'Samip Mohan', 'Co-Founder, Vidhigya',
    'Co-Founder of Vidhigya.',
    NULL,
    'Samip Mohan is a Co-Founder of Vidhigya.',
    NULL,
    ARRAY['Co-Founder'], 3)
  RETURNING id, slug
)
INSERT INTO public.leadership_sections (leadership_id, heading, body, sort_order)
SELECT ins.id, s.heading, s.body, s.sort_order
FROM ins
JOIN (VALUES
  ('baahul-shastri','Education','B.A. LL.B; LL.M (IP Laws), NLIU Bhopal; UGC NET qualified.',1),
  ('kritii-shastri','Education','B.A. LL.B; LL.M (Environmental Laws), HNLU Raipur; UGC NET qualified.',1),
  ('samip-mohan','Education','B.A. LL.B; LL.M (Constitutional Laws), NLIU Bhopal.',1)
) AS s(slug, heading, body, sort_order) ON s.slug = ins.slug;

-- =========================================================
-- 5. TESTS: rank release
-- =========================================================
ALTER TABLE public.tests
  ADD COLUMN IF NOT EXISTS auto_release boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS results_released_at timestamptz;

-- Boolean helper
CREATE OR REPLACE FUNCTION public.test_results_released(_test_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    CASE
      WHEN t.ends_at IS NULL THEN true
      WHEN t.results_released_at IS NOT NULL AND now() >= t.results_released_at THEN true
      WHEN t.auto_release AND now() >= t.ends_at THEN true
      ELSE false
    END
  FROM public.tests t WHERE t.id = _test_id;
$$;

-- Rank + comparison
CREATE OR REPLACE FUNCTION public.get_test_rank(_attempt_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt RECORD;
  v_test RECORD;
  v_released boolean;
  v_rank int;
  v_total int;
  v_topper numeric;
  v_avg numeric;
BEGIN
  SELECT * INTO v_attempt FROM public.test_attempts WHERE id = _attempt_id;
  IF v_attempt IS NULL THEN RETURN jsonb_build_object('error','not_found'); END IF;
  IF v_attempt.user_id <> auth.uid()
     AND NOT public.is_admin_or_super(auth.uid())
     AND NOT public.has_role(auth.uid(),'teacher'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT * INTO v_test FROM public.tests WHERE id = v_attempt.test_id;
  v_released := public.test_results_released(v_attempt.test_id);

  IF NOT v_released THEN
    RETURN jsonb_build_object(
      'released', false,
      'release_at', v_test.ends_at,
      'your_score', v_attempt.score
    );
  END IF;

  SELECT COUNT(*) INTO v_total FROM public.test_attempts
    WHERE test_id = v_attempt.test_id AND status IN ('submitted','auto_submitted');
  SELECT COUNT(*) + 1 INTO v_rank FROM public.test_attempts
    WHERE test_id = v_attempt.test_id
      AND status IN ('submitted','auto_submitted')
      AND score > v_attempt.score;
  SELECT MAX(score), AVG(score) INTO v_topper, v_avg FROM public.test_attempts
    WHERE test_id = v_attempt.test_id AND status IN ('submitted','auto_submitted');

  RETURN jsonb_build_object(
    'released', true,
    'rank', v_rank,
    'total', v_total,
    'percentile', v_attempt.percentile,
    'your_score', v_attempt.score,
    'topper_score', v_topper,
    'average_score', ROUND(COALESCE(v_avg,0)::numeric, 2)
  );
END;
$$;

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.site_testimonials;
ALTER PUBLICATION supabase_realtime ADD TABLE public.site_stats;
ALTER PUBLICATION supabase_realtime ADD TABLE public.leadership_profiles;
ALTER PUBLICATION supabase_realtime ADD TABLE public.leadership_sections;
