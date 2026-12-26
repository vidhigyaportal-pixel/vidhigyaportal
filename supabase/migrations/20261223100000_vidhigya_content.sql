-- Phase 3: convert the remaining JEE/NEET marketing content in CMS tables to Vidhigya content.
--
-- Every fact below comes from the Vidhigya brochure knowledge base
-- (vidhigya-lp/knowledge/Vidhigya_Brochures_Agent_Knowledge_Prompt.md); the source tag of each
-- fact is noted next to it. Where the KB has no value (batch dates, timings, duration, language
-- of instruction) the field is set to a neutral "Contact us for details".
--
-- Rows are addressed by their stable key (site_pages.slug, landing_page_config.id,
-- site_stats.key, site_testimonials id / name) and each change only fires while the old
-- JEE/NEET text is still present, so the script is idempotent and does not overwrite later
-- admin edits. Every block is skipped if its table is missing.
--
-- Not touched here (on purpose):
--   * boost_page_content - BOOST scholarship-test content, owner decision pending.
--   * site_pages 'refund-policy' and the other legal pages - legal entity name unknown.
--   * exams rows jee-main / jee-advanced / neet - already is_active = false (taxonomy migration).

DO $content$
DECLARE
  jee constant text := '\m(jee|neet|iit|aiims)\M';
BEGIN
  -- ---------------------------------------------------------------------------------------
  -- 1. site_stats - homepage counter strip (key is UNIQUE)
  --    clat_2026_top25 : "6 students in Top 25 AIRs" CLAT 2026          [VID p18-19]
  --    nlu_selections  : "950+ NLU selections from Classroom Programme"  [VID p17]
  --    mgmt_selections : "1200+ selections in Symbiosis, NIRMA, NMIMS & MHCET" [IPM p9]
  --    founded         : founded 2014                                    [VID p2, p4, p5]
  --    ("40+ Years of Legacy" was the former brand's claim; Vidhigya was founded in 2014.)
  -- ---------------------------------------------------------------------------------------
  IF to_regclass('public.site_stats') IS NOT NULL THEN
    UPDATE public.site_stats s
    SET key = v.new_key, label = v.label, value = v.value, suffix = NULL, icon = v.icon,
        sort_order = v.sort_order
    FROM (VALUES
      ('air_top_100',  'clat_2026_top25', 'Students in CLAT 2026 Top 25 AIRs',             '6',     'Trophy',        1),
      ('iit_select',   'nlu_selections',  'NLU selections (Classroom Programme)',          '950+',  'GraduationCap', 2),
      ('neet_qual',    'mgmt_selections', 'Selections in Symbiosis, NIRMA, NMIMS & MHCET', '1200+', 'Star',          3),
      ('legacy_years', 'founded',         'Year founded',                                  '2014',  'ShieldCheck',   4)
    ) AS v(old_key, new_key, label, value, icon, sort_order)
    WHERE s.key = v.old_key
      AND NOT EXISTS (SELECT 1 FROM public.site_stats s2 WHERE s2.key = v.new_key);

    -- If a row with the new key already existed, the old JEE/NEET row could not be renamed:
    -- hide it instead.
    UPDATE public.site_stats
    SET is_active = false
    WHERE key IN ('air_top_100', 'iit_select', 'neet_qual', 'legacy_years')
      AND is_active;
  END IF;

  -- ---------------------------------------------------------------------------------------
  -- 2. site_testimonials - the JEE/NEET student testimonial is not a Vidhigya testimonial.
  --    Replace it with two verbatim KB quotes.
  --    Saara Lunawat, AILET 2025 AIR 4                                   [VID p17]
  --    Late Mr. Ram Jethmalani, Senior Advocate, Supreme Court            [VID p2; PG p2; IPM p2; CUET p2]
  -- ---------------------------------------------------------------------------------------
  IF to_regclass('public.site_testimonials') IS NOT NULL THEN
    -- Match by the known id, or by a JEE/NEET rank label only (not by quote text and not by
    -- "IIT", which also names a legitimate LL.M entrance - IIT KGP [PG p5]).
    DELETE FROM public.site_testimonials
    WHERE id = '1ec94d5a-27af-44b7-a85f-913ef3d12b44'
       OR coalesce(rank_label, '') ~* '\m(jee|neet|aiims)\M';

    INSERT INTO public.site_testimonials (name, rank_label, quote, sort_order, is_active)
    SELECT v.name, v.rank_label, v.quote, v.sort_order, true
    FROM (VALUES
      ('Saara Lunawat', 'AILET 2025 AIR 4',
       'The resources, mock tests, and work-driven approach created the right environment for such an exam… above all for Bahul sir and Samip sir, I owe a large part of this result to their guidance.',
       1),
      ('Late Mr. Ram Jethmalani', 'Senior Advocate, Supreme Court',
       'To the students of VIDHIGYA, You are lucky to be in this institution with unusual mission of National Service. I wish you all the best in life. It is a great institution to prepare for glorious career in law.',
       2)
    ) AS v(name, rank_label, quote, sort_order)
    WHERE NOT EXISTS (SELECT 1 FROM public.site_testimonials t WHERE t.name = v.name);
  END IF;

  -- ---------------------------------------------------------------------------------------
  -- 3. site_pages 'achievements' - replace only the Highlights list; the intro paragraph,
  --    heading and closing paragraph are kept as they are.
  --    6 in CLAT 2026 Top 25 AIRs [VID p18-19]; 950+ NLU selections [VID p17];
  --    1200+ management selections [IPM p9]; 8 centres [PG p8].
  -- ---------------------------------------------------------------------------------------
  IF to_regclass('public.site_pages') IS NOT NULL THEN
    UPDATE public.site_pages
    SET content_html = regexp_replace(content_html,
          -- the list body may not contain '</ul>', so only the first list after the heading matches
          '<h2>Highlights</h2>\s*<ul>(?:[^<]|<(?!/ul>))*</ul>',
          '<h2>Highlights</h2><ul>'
          || '<li><strong>6</strong> students in the CLAT 2026 Top 25 AIRs</li>'
          || '<li><strong>950+</strong> NLU selections from the Classroom Programme</li>'
          || '<li><strong>1200+</strong> selections in Symbiosis, NIRMA, NMIMS &amp; MHCET</li>'
          || '<li><strong>8</strong> centres: Indore, Delhi, Noida, Bhopal, Ranchi, Bilaspur, Gwalior and Prayagraj</li>'
          || '</ul>')
    WHERE slug = 'achievements'
      AND content_html ~* jee;
  END IF;

  -- ---------------------------------------------------------------------------------------
  -- 4. landing_page_config 'default' - campaign landing page (currently unpublished).
  --    JSON keys and array shapes are preserved; only the JEE/NEET / unbacked values change.
  -- ---------------------------------------------------------------------------------------
  IF to_regclass('public.landing_page_config') IS NOT NULL THEN
    -- 4a. highlights: match each element by its old text.
    --     NLU alumni & exam veterans [VID p13]; mock/topic/sectional tests [VID p10, IPM p7, CUET p4];
    --     950+ NLU selections [VID p17].
    UPDATE public.landing_page_config c
    SET highlights = coalesce((
          SELECT jsonb_agg(
                   CASE e ->> 'text'
                     WHEN 'Learn from the same teachers who have shaped IIT toppers for decades.'
                       THEN jsonb_set(e, '{text}', to_jsonb('Learn from NLU alumni and exam veterans who have been there themselves.'::text))
                     WHEN 'Every lecture, DPP and test mirrors the latest JEE / NEET pattern.'
                       THEN jsonb_set(e, '{text}', to_jsonb('Mock tests, topic tests and sectional tests for CLAT, AILET, IPMAT and CUET.'::text))
                     WHEN 'Thousands of selections — join the legacy that delivers.'
                       THEN jsonb_set(e, '{text}', to_jsonb('950+ NLU selections from the Vidhigya Classroom Programme.'::text))
                     ELSE e
                   END
                   ORDER BY x.ord)
          FROM jsonb_array_elements(c.highlights) WITH ORDINALITY AS x(e, ord)
        ), c.highlights)
    WHERE c.id = 'default'
      AND jsonb_typeof(c.highlights) = 'array'
      AND c.highlights::text ~* '(\m(jee|neet|iit|aiims)\M|Thousands of selections)';

    -- 4b. faqs: rewrite the "Who can enrol?" answer.
    --     Exams [KB §0]; CLAT programmes for Class 11th & 12th and after Class 12th [VID p10].
    UPDATE public.landing_page_config c
    SET faqs = coalesce((
          SELECT jsonb_agg(
                   CASE WHEN e ->> 'a' ~* jee
                     THEN jsonb_set(e, '{a}', to_jsonb('Students preparing for law and management entrance exams such as CLAT, AILET, CLAT PG, IPMAT and CUET. Vidhigya''s CLAT programmes cover students in Class 11, Class 12 and after Class 12.'::text))
                     ELSE e
                   END
                   ORDER BY x.ord)
          FROM jsonb_array_elements(c.faqs) WITH ORDINALITY AS x(e, ord)
        ), c.faqs)
    WHERE c.id = 'default'
      AND jsonb_typeof(c.faqs) = 'array'
      AND c.faqs::text ~* jee;

    -- 4c. details: replace only the values still equal to the old seeded ones.
    --     Eligibility from VID p10; the KB has no batch dates, durations, timings or
    --     language of instruction (KB §0 rule 2, §7 #15).
    UPDATE public.landing_page_config c
    SET details = c.details
          || CASE WHEN c.details ->> 'eligibility' = 'Class 11, 12 & Droppers'
                  THEN jsonb_build_object('eligibility', 'Class 11, Class 12 & after Class 12') ELSE '{}'::jsonb END
          || CASE WHEN c.details ->> 'batch_start' = '1 July 2026'
                  THEN jsonb_build_object('batch_start', 'Contact us for details') ELSE '{}'::jsonb END
          || CASE WHEN c.details ->> 'duration' = '12 Weeks'
                  THEN jsonb_build_object('duration', 'Contact us for details') ELSE '{}'::jsonb END
          || CASE WHEN c.details ->> 'schedule' = 'Mon–Sat, 5 PM – 8 PM IST'
                  THEN jsonb_build_object('schedule', 'Contact us for details') ELSE '{}'::jsonb END
          || CASE WHEN c.details ->> 'language' = 'English & Hindi'
                  THEN jsonb_build_object('language', 'Contact us for details') ELSE '{}'::jsonb END
    WHERE c.id = 'default'
      AND jsonb_typeof(c.details) = 'object'
      AND (c.details ->> 'eligibility' = 'Class 11, 12 & Droppers'
        OR c.details ->> 'batch_start' = '1 July 2026'
        OR c.details ->> 'duration' = '12 Weeks'
        OR c.details ->> 'schedule' = 'Mon–Sat, 5 PM – 8 PM IST'
        OR c.details ->> 'language' = 'English & Hindi');
  END IF;

  -- ---- franchise_contacts: the former brand's "Kota H.O." contacts (its phone numbers were
  --      already removed from contact_channels by 20261222100000_rebrand_vidhigya.sql)
  IF to_regclass('public.franchise_contacts') IS NOT NULL THEN
    DELETE FROM public.franchise_contacts
    WHERE id IN ('a01c59e6-c38a-4db0-98c8-e80caa1b8e9e', '3a2eb547-1b2d-45cc-839a-af92c23e5264')
       OR phone IN ('9001822790', '9119321345', '+91 9001822790', '+91 9119321345');
  END IF;
END
$content$;
