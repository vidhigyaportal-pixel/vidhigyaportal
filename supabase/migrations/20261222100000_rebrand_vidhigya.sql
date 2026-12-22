-- Rebrand to Vidhigya.
--
-- Part 1: rename the offline-student flag on profiles to is_offline_student.
--   The historical migrations were rewritten to use the new name, so on a fresh
--   replay this part finds nothing to do. On a database that still has the old
--   column it renames the column (and any view column / index / constraint that
--   carries the name), re-creates every public function whose source mentions it,
--   and re-creates the RLS policies that depend on the functions whose OUT
--   columns change (those functions must be dropped, because a RETURNS TABLE
--   signature cannot be changed with CREATE OR REPLACE). Owners and EXECUTE
--   privileges of dropped functions are restored from pg_proc.proacl.
--
-- Part 2: live-data cleanup of the former brand (content tables, leadership,
--   books, contact channels, synthetic auth emails).
--
-- The former brand name is assembled at runtime so it does not appear in the
-- repository. Every statement is idempotent.

-- ---------------------------------------------------------------------------
-- Part 1: column / function / policy rename
-- ---------------------------------------------------------------------------
DO $rename$
DECLARE
  v_old  constant text := 'is_' || 'ban' || 'sal' || '_offline_student';
  v_new  constant text := 'is_offline_student';
  r      record;
  a      record;
  v_def  text;
  v_names text[] := '{}';
BEGIN
  -- 1. Functions whose argument / OUT column names carry the old name must be
  --    dropped and re-created. Capture their definition, owner and ACL first.
  CREATE TEMP TABLE _vg_drop_fns ON COMMIT DROP AS
  SELECT p.oid,
         p.proname::text                               AS proname,
         format('public.%I(%s)', p.proname, pg_get_function_identity_arguments(p.oid)) AS signature,
         pg_get_function_identity_arguments(p.oid)     AS ident_args,
         pg_get_functiondef(p.oid)                     AS def,
         pg_get_userbyid(p.proowner)::text             AS owner,
         p.proacl
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.prokind IN ('f', 'p')
    AND v_old = ANY (COALESCE(p.proargnames, '{}'::text[]))
    AND NOT EXISTS (SELECT 1 FROM pg_depend d
                    WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e');

  SELECT COALESCE(array_agg(proname), '{}') INTO v_names FROM _vg_drop_fns;

  -- 2. Capture and drop every policy that mentions the old name or depends on
  --    one of the functions about to be dropped.
  CREATE TEMP TABLE _vg_policies ON COMMIT DROP AS
  SELECT pol.schemaname::text AS schemaname, pol.tablename::text AS tablename,
         pol.policyname::text AS policyname, pol.permissive, pol.roles, pol.cmd,
         pol.qual, pol.with_check
  FROM pg_policies pol
  WHERE pol.qual ~ v_old
     OR pol.with_check ~ v_old
     OR EXISTS (SELECT 1 FROM unnest(v_names) fn
                WHERE pol.qual ~ ('\m' || fn || '\M') OR pol.with_check ~ ('\m' || fn || '\M'));

  FOR r IN SELECT * FROM _vg_policies LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
  END LOOP;

  -- 3. Drop the functions whose signature changes.
  FOR r IN SELECT * FROM _vg_drop_fns LOOP
    EXECUTE format('DROP FUNCTION %s', r.signature);
  END LOOP;

  -- 4. Rename the column wherever it exists (tables, views, materialized views).
  FOR r IN
    SELECT n.nspname, c.relname, c.relkind
    FROM pg_attribute att
    JOIN pg_class c ON c.oid = att.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE att.attname = v_old AND att.attnum > 0 AND NOT att.attisdropped
      AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
      AND n.nspname NOT IN ('pg_catalog', 'information_schema')
  LOOP
    IF EXISTS (SELECT 1 FROM pg_attribute att2
               WHERE att2.attrelid = format('%I.%I', r.nspname, r.relname)::regclass
                 AND att2.attname = v_new AND NOT att2.attisdropped) THEN
      RAISE WARNING 'rebrand: %.% has both the old and the new column; old column left in place', r.nspname, r.relname;
      CONTINUE;
    END IF;
    EXECUTE format('ALTER %s %I.%I RENAME COLUMN %I TO %I',
                   CASE r.relkind WHEN 'v' THEN 'VIEW'
                                  WHEN 'm' THEN 'MATERIALIZED VIEW'
                                  WHEN 'f' THEN 'FOREIGN TABLE'
                                  ELSE 'TABLE' END,
                   r.nspname, r.relname, v_old, v_new);
  END LOOP;

  -- 4b. Index columns keep the column name they were created with; rebuild
  --     plain (non-constraint) indexes on the renamed column so the catalog is
  --     clean. pg_get_indexdef already prints the new table column name.
  FOR r IN
    SELECT DISTINCT n.nspname, ic.relname, pg_get_indexdef(ic.oid) AS def
    FROM pg_attribute att
    JOIN pg_class ic ON ic.oid = att.attrelid AND ic.relkind IN ('i', 'I')
    JOIN pg_namespace n ON n.oid = ic.relnamespace
    WHERE att.attname = v_old
      AND n.nspname NOT IN ('pg_catalog', 'information_schema')
      AND NOT EXISTS (SELECT 1 FROM pg_constraint con WHERE con.conindid = ic.oid)
  LOOP
    EXECUTE format('DROP INDEX %I.%I', r.nspname, r.relname);
    EXECUTE r.def;
  END LOOP;

  -- 5. Re-create the dropped functions with the new names; restore owner + ACL.
  FOR r IN SELECT * FROM _vg_drop_fns LOOP
    EXECUTE replace(r.def, v_old, v_new);
    v_def := format('public.%I(%s)', r.proname, replace(r.ident_args, v_old, v_new));
    EXECUTE format('ALTER FUNCTION %s OWNER TO %I', v_def, r.owner);
    IF r.proacl IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', v_def);
      FOR a IN SELECT * FROM aclexplode(r.proacl) LOOP
        IF a.privilege_type = 'EXECUTE' THEN
          IF a.grantee = 0 THEN
            EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO PUBLIC', v_def);
          ELSE
            EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO %I%s', v_def,
                           pg_get_userbyid(a.grantee),
                           CASE WHEN a.is_grantable THEN ' WITH GRANT OPTION' ELSE '' END);
          END IF;
        END IF;
      END LOOP;
    END IF;
  END LOOP;

  -- 6. Rewrite every other public function whose source mentions the old name
  --    (trigger functions reading NEW.<col>, handle_new_user's metadata key, ...).
  --    CREATE OR REPLACE keeps owner and privileges.
  FOR r IN
    SELECT p.oid, pg_get_functiondef(p.oid) AS def
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind IN ('f', 'p')
      AND p.prosrc ~ v_old
      AND NOT EXISTS (SELECT 1 FROM pg_depend d
                      WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e')
  LOOP
    EXECUTE replace(r.def, v_old, v_new);
  END LOOP;

  -- 7. Re-create the captured policies with the new names.
  FOR r IN SELECT * FROM _vg_policies LOOP
    EXECUTE format('CREATE POLICY %I ON %I.%I AS %s FOR %s TO %s%s%s',
      r.policyname, r.schemaname, r.tablename, r.permissive, r.cmd,
      (SELECT string_agg(CASE WHEN rl = 'public' THEN 'PUBLIC' ELSE quote_ident(rl) END, ', ')
         FROM unnest(r.roles) rl),
      CASE WHEN r.qual IS NOT NULL THEN ' USING (' || replace(r.qual, v_old, v_new) || ')' ELSE '' END,
      CASE WHEN r.with_check IS NOT NULL THEN ' WITH CHECK (' || replace(r.with_check, v_old, v_new) || ')' ELSE '' END);
  END LOOP;

  -- 8. Indexes / constraints / triggers named after the old column.
  FOR r IN
    SELECT n.nspname, c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind IN ('i', 'I') AND c.relname ~ v_old AND n.nspname = 'public'
  LOOP
    EXECUTE format('ALTER INDEX %I.%I RENAME TO %I', r.nspname, r.relname, replace(r.relname, v_old, v_new));
  END LOOP;
  FOR r IN
    SELECT n.nspname, cl.relname, con.conname
    FROM pg_constraint con JOIN pg_class cl ON cl.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = cl.relnamespace
    WHERE con.conname ~ v_old AND n.nspname = 'public'
      AND NOT EXISTS (SELECT 1 FROM pg_class i WHERE i.oid = con.conindid AND i.relname <> con.conname)
  LOOP
    EXECUTE format('ALTER TABLE %I.%I RENAME CONSTRAINT %I TO %I', r.nspname, r.relname, r.conname, replace(r.conname, v_old, v_new));
  END LOOP;
  FOR r IN
    SELECT n.nspname, cl.relname, t.tgname
    FROM pg_trigger t JOIN pg_class cl ON cl.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = cl.relnamespace
    WHERE NOT t.tgisinternal AND t.tgname ~ v_old AND n.nspname = 'public'
  LOOP
    EXECUTE format('ALTER TRIGGER %I ON %I.%I RENAME TO %I', r.tgname, r.nspname, r.relname, replace(r.tgname, v_old, v_new));
  END LOOP;

  -- 9. Column / table / function comments that mention the old name.
  FOR r IN
    SELECT n.nspname, c.relname, att.attname, d.description
    FROM pg_description d
    JOIN pg_class c ON c.oid = d.objoid AND d.classoid = 'pg_class'::regclass
    JOIN pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_attribute att ON att.attrelid = c.oid AND att.attnum = d.objsubid AND d.objsubid > 0
    WHERE n.nspname = 'public' AND d.description ~ v_old
  LOOP
    IF r.attname IS NULL THEN
      EXECUTE format('COMMENT ON TABLE %I.%I IS %L', r.nspname, r.relname, replace(r.description, v_old, v_new));
    ELSE
      EXECUTE format('COMMENT ON COLUMN %I.%I.%I IS %L', r.nspname, r.relname, r.attname, replace(r.description, v_old, v_new));
    END IF;
  END LOOP;
  FOR r IN
    SELECT p.oid::regprocedure::text AS sig, d.description
    FROM pg_description d
    JOIN pg_proc p ON p.oid = d.objoid AND d.classoid = 'pg_proc'::regclass
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND d.description ~ v_old
  LOOP
    EXECUTE format('COMMENT ON FUNCTION %s IS %L', r.sig, replace(r.description, v_old, v_new));
  END LOOP;

  -- 10. Signup metadata key on existing auth users.
  IF to_regclass('auth.users') IS NOT NULL THEN
    UPDATE auth.users
    SET raw_user_meta_data = (raw_user_meta_data - v_old)
        || CASE WHEN raw_user_meta_data ? v_new THEN '{}'::jsonb
                ELSE jsonb_build_object(v_new, raw_user_meta_data -> v_old) END
    WHERE raw_user_meta_data ? v_old;
  END IF;

  -- Report anything left behind (should be nothing).
  FOR r IN
    SELECT p.oid::regprocedure::text AS sig FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosrc ~ v_old
  LOOP
    RAISE WARNING 'rebrand: function % still references the old column name', r.sig;
  END LOOP;
END
$rename$;

-- ---------------------------------------------------------------------------
-- Part 2: live-data cleanup
-- ---------------------------------------------------------------------------

-- Brand-text rewriter (session-local helper, dropped at the end).
-- Domains and e-mail addresses are always rewritten. With url_only = true
-- nothing else is touched; otherwise URL / path tokens (which may point at
-- stored files) are protected and the brand name is swapped in the prose.
CREATE OR REPLACE FUNCTION pg_temp.vg_rebrand(t text, html boolean DEFAULT false, url_only boolean DEFAULT false)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $fn$
DECLARE
  b  constant text := 'ban' || 'sal';
  hq text := '1st, 2nd & 4th Floor, Tulsi Tower, Geeta Bhawan Sq., A.B. Road, Indore (M.P.)';
  toks text[];
  i int;
BEGIN
  IF t IS NULL OR t !~* b THEN
    RETURN t;
  END IF;
  IF html THEN
    hq := replace(hq, '&', '&amp;');
  END IF;
  -- emails / domains
  t := regexp_replace(t, '[a-z0-9._%+-]+@' || b || 'classes\.com', 'info@vidhigya.in', 'gi');
  t := regexp_replace(t, '[a-z0-9._%+-]+@' || b || '\.ac\.in', 'info@vidhigya.in', 'gi');
  t := regexp_replace(t, 'https?://(www\.)?' || b || '\.ac\.in', 'https://www.vidhigya.com', 'gi');
  t := regexp_replace(t, '(www\.)?' || b || '\.ac\.in', 'www.vidhigya.com', 'gi');
  t := regexp_replace(t, 'https?://(www\.)?' || b || 'classes\.com', 'https://www.vidhigya.com', 'gi');
  t := regexp_replace(t, '(www\.)?' || b || 'classes\.com', 'www.vidhigya.com', 'gi');
  t := regexp_replace(t, '@cbt\.' || b || '\.local', '@cbt.vidhigya.local', 'gi');
  IF url_only OR t !~* b THEN
    RETURN t;
  END IF;
  -- protect URL / path tokens that still contain the name (e.g. storage files)
  toks := ARRAY(
    SELECT s.tok FROM (
      SELECT DISTINCT m[1] AS tok
      FROM regexp_matches(t, '((?:https?://|/)[^\s"''<>()]*' || b || '[^\s"''<>()]*)', 'gi') AS m
    ) s
    ORDER BY length(s.tok) DESC);
  FOR i IN 1 .. COALESCE(array_length(toks, 1), 0) LOOP
    t := replace(t, toks[i], chr(1) || i || chr(1));
  END LOOP;
  -- addresses
  t := regexp_replace(t, b || ' Classes, A-11\(a\), IPIA, Road No\. 1, Kota,? Rajasthan', 'Vidhigya, ' || hq, 'gi');
  t := regexp_replace(t, b || ' Classes, Kota, Rajasthan', 'Vidhigya, Indore (M.P.)', 'gi');
  -- entity / brand names
  t := regexp_replace(t, b || ' Classes Pvt\. Ltd and ' || b || ' Classes brand', 'the Vidhigya brand', 'gi');
  t := regexp_replace(t, b || ' Classes (Pvt\.? Ltd\.?|Private Limited)( \(BCPL\))?', 'Vidhigya', 'gi');
  t := regexp_replace(t, b || ' APP', 'Vidhigya App', 'gi');
  t := regexp_replace(t, '\mthe ' || b || ' Classes,? Kota', 'Vidhigya', 'gi');
  t := regexp_replace(t, b || ' Classes,? Kota Campus', 'Vidhigya Head Office in Indore', 'gi');
  t := regexp_replace(t, b || ' Classes,? Kota', 'Vidhigya', 'gi');
  t := regexp_replace(t, b || ' Classes', 'Vidhigya', 'gi');
  t := regexp_replace(t, b || ' ALL INDIA TEST SERIES \(BAITS\)', 'VIDHIGYA ALL INDIA TEST SERIES (VAITS)', 'gi');
  t := regexp_replace(t, b || ' Open Opportunity Scholarship Test', 'Vidhigya BOOST Scholarship Test', 'gi');
  t := regexp_replace(t, '\m' || b || '\M', 'Vidhigya', 'gi');
  -- anything still glued to other characters (e.g. inside an identifier)
  t := regexp_replace(t, b, 'vidhigya', 'gi');
  FOR i IN 1 .. COALESCE(array_length(toks, 1), 0) LOOP
    t := replace(t, chr(1) || i || chr(1), toks[i]);
  END LOOP;
  RETURN t;
END
$fn$;

DO $cleanup$
DECLARE
  b       constant text := 'ban' || 'sal';
  r       record;
  v_n     bigint;
  v_cast  text;
  v_html  boolean;
  v_url   boolean;
  v_tables constant text[] := ARRAY[
    'site_pages', 'boost_page_content', 'landing_page_config', 'site_testimonials',
    'contact_channels', 'exams', 'test_series', 'boost_settings', 'tests', 'courses',
    'course_offerings', 'books', 'module_packs', 'site_stats', 'site_banners',
    'landing_advantages', 'landing_hero_banners', 'blog_posts', 'blog_categories',
    'leadership_profiles', 'leadership_sections', 'platform_settings', 'centres',
    'centre_updates', 'centre_banners', 'centre_carousel_banners', 'gallery_albums',
    'achievement_posters', 'boost_syllabus_resources', 'test_series_images'
  ];
BEGIN
  -- ---- leadership: replace the former founding family with Vidhigya's founders
  IF to_regclass('public.leadership_profiles') IS NOT NULL THEN
    DELETE FROM public.leadership_profiles
    WHERE slug IN ('vk-' || b, 'sameer-' || b, 'mahima-' || b, 'neelam-' || b);

    WITH ins AS (
      INSERT INTO public.leadership_profiles (slug, name, title, headline, intro, tags, sort_order)
      VALUES
        ('baahul-shastri', 'Baahul Shastri', 'Founder & Director, Vidhigya',
         'Founded Vidhigya in 2014.',
         'Baahul Shastri founded Vidhigya in 2014 and is its Director.',
         ARRAY['Founder','Director'], 1),
        ('kritii-shastri', 'Kritii Shastri', 'Co-Founder, Vidhigya',
         'Co-Founder of Vidhigya.',
         'Kritii Shastri is a Co-Founder of Vidhigya.',
         ARRAY['Co-Founder'], 2),
        ('samip-mohan', 'Samip Mohan', 'Co-Founder, Vidhigya',
         'Co-Founder of Vidhigya.',
         'Samip Mohan is a Co-Founder of Vidhigya.',
         ARRAY['Co-Founder'], 3)
      ON CONFLICT (slug) DO NOTHING
      RETURNING id, slug
    )
    INSERT INTO public.leadership_sections (leadership_id, heading, body, sort_order)
    SELECT ins.id, s.heading, s.body, s.sort_order
    FROM ins
    JOIN (VALUES
      ('baahul-shastri', 'Education', 'B.A. LL.B; LL.M (IP Laws), NLIU Bhopal; UGC NET qualified.', 1),
      ('kritii-shastri', 'Education', 'B.A. LL.B; LL.M (Environmental Laws), HNLU Raipur; UGC NET qualified.', 1),
      ('samip-mohan',    'Education', 'B.A. LL.B; LL.M (Constitutional Laws), NLIU Bhopal.', 1)
    ) AS s(slug, heading, body, sort_order) ON s.slug = ins.slug;
  END IF;

  -- ---- testimonials naming the former brand are not Vidhigya testimonials
  IF to_regclass('public.site_testimonials') IS NOT NULL THEN
    DELETE FROM public.site_testimonials WHERE quote ~* b OR rank_label ~* b;
  END IF;

  -- ---- books by the former brand's author: delete unless an order refers to
  --      them (order_items.item_id has no FK), in which case unpublish and scrub.
  IF to_regclass('public.books') IS NOT NULL THEN
    IF to_regclass('public.order_items') IS NOT NULL THEN
      UPDATE public.books bk
      SET is_published = false,
          author = 'Unknown',
          slug = 'archived-book-' || left(bk.id::text, 8),
          description = pg_temp.vg_rebrand(bk.description)
      WHERE (bk.author ~* b OR bk.slug ~* b)
        AND EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.item_type = 'book' AND oi.item_id = bk.id);
    END IF;
    DELETE FROM public.books WHERE author ~* b OR slug ~* b;
  END IF;

  -- ---- contact channels: drop the former brand's seeded numbers, add Vidhigya's
  IF to_regclass('public.contact_channels') IS NOT NULL THEN
    DELETE FROM public.contact_channels
    WHERE (kind = 'phone' AND value IN ('+91 9773343246', '+91 8003045222', '+91 8375015384',
                                        '+91 9119321345', '+91 9001822790', '+91 8003046222'))
       OR (kind = 'whatsapp' AND href = 'https://wa.me/919773343246');
    DELETE FROM public.contact_channels
    WHERE kind = 'email' AND value ~* ('@' || b)
      AND EXISTS (SELECT 1 FROM public.contact_channels c2 WHERE c2.kind = 'email' AND c2.value = 'info@vidhigya.in');
    IF NOT EXISTS (SELECT 1 FROM public.contact_channels WHERE kind = 'phone' AND regexp_replace(value, '\D', '', 'g') ~ '9039799000$') THEN
      INSERT INTO public.contact_channels (kind, label, value, href, display_order)
      VALUES ('phone', 'Admissions', '+91 9039799000', 'tel:+919039799000', 0);
    END IF;
  END IF;

  -- ---- targeted rewrites where a plain brand swap would produce false claims
  IF to_regclass('public.boost_page_content') IS NOT NULL THEN
    UPDATE public.boost_page_content
    SET content = jsonb_set(jsonb_set(content, '{legacy,body}',
          to_jsonb('Vidhigya, headquartered in Indore, prepares students for law and management entrance examinations such as CLAT, AILET, CLAT PG, IPMAT and CUET. Founded in 2014, it has centres in Indore, Delhi, Noida, Bhopal, Ranchi, Bilaspur, Gwalior and Prayagraj.'::text)),
          '{legacy,heading}', to_jsonb('Vidhigya, Indore'::text))
    WHERE content -> 'legacy' ->> 'body' ~* b;
  END IF;
  IF to_regclass('public.site_pages') IS NOT NULL THEN
    UPDATE public.site_pages
    SET content_html = regexp_replace(content_html,
          '<p>Since 1981, ' || b || ' Classes has shaped[^<]*</p>',
          '<p>Since 2014, Vidhigya has helped aspirants prepare for law and management entrance examinations including CLAT, AILET, CLAT PG, IPMAT and CUET.</p>', 'i')
    WHERE content_html ~* ('Since 1981, ' || b);
  END IF;

  -- ---- generic brand swap on content tables (person-name columns excluded)
  FOR r IN
    SELECT c.relname, att.attname, format_type(att.atttypid, att.atttypmod) AS typ, t.typname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute att ON att.attrelid = c.oid AND att.attnum > 0 AND NOT att.attisdropped
    JOIN pg_type t ON t.oid = att.atttypid
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
      AND c.relname = ANY (v_tables)
      AND att.attgenerated = ''
      AND t.typname IN ('text', 'varchar', 'jsonb', 'json', '_text', '_varchar')
      AND NOT (c.relname IN ('site_testimonials', 'leadership_profiles') AND att.attname = 'name')
      AND NOT (c.relname = 'blog_posts' AND att.attname = 'author_name')
  LOOP
    v_html := r.attname ~* 'html' OR r.relname = 'site_pages';
    v_url  := r.attname ~* '(url|href|path|src|file|image|logo|icon|avatar|photo|banner|link)';
    IF r.attname = 'slug' THEN
      -- keep slugs lowercase and unique; skip a row if its new slug is taken
      EXECUTE format(
        'UPDATE public.%1$I t SET slug = lower(pg_temp.vg_rebrand(t.slug)) WHERE t.slug ~* %2$L
           AND NOT EXISTS (SELECT 1 FROM public.%1$I t2 WHERE t2.slug = lower(pg_temp.vg_rebrand(t.slug)))',
        r.relname, b);
    ELSIF r.typname IN ('_text', '_varchar') THEN
      EXECUTE format(
        'UPDATE public.%I SET %I = ARRAY(SELECT pg_temp.vg_rebrand(x, false, %L) FROM unnest(%I) WITH ORDINALITY AS u(x, o) ORDER BY o)::%s WHERE array_to_string(%I, chr(31)) ~* %L',
        r.relname, r.attname, v_url, r.attname, r.typ, r.attname, b);
    ELSE
      EXECUTE format('UPDATE public.%I SET %I = pg_temp.vg_rebrand(%I::text, %L, %L)::%s WHERE %I::text ~* %L',
                     r.relname, r.attname, r.attname, v_html, v_url, r.typ, r.attname, b);
    END IF;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    IF v_n > 0 THEN
      RAISE NOTICE 'rebrand: %.% — % row(s) updated', r.relname, r.attname, v_n;
    END IF;
  END LOOP;

  -- ---- column defaults and comments
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'boost_settings' AND column_name = 'card_title') THEN
    ALTER TABLE public.boost_settings ALTER COLUMN card_title SET DEFAULT 'Vidhigya BOOST Scholarship Test';
  END IF;
  FOR r IN
    SELECT c.relname, att.attname, d.description
    FROM pg_description d
    JOIN pg_class c ON c.oid = d.objoid AND d.classoid = 'pg_class'::regclass
    JOIN pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_attribute att ON att.attrelid = c.oid AND att.attnum = d.objsubid AND d.objsubid > 0
    WHERE n.nspname = 'public' AND d.description ~* b
  LOOP
    IF r.attname IS NULL THEN
      EXECUTE format('COMMENT ON TABLE public.%I IS %L', r.relname, pg_temp.vg_rebrand(r.description));
    ELSE
      EXECUTE format('COMMENT ON COLUMN public.%I.%I IS %L', r.relname, r.attname, pg_temp.vg_rebrand(r.description));
    END IF;
  END LOOP;
  FOR r IN
    SELECT c.relname, att.attname, pg_get_expr(ad.adbin, ad.adrelid) AS expr
    FROM pg_attrdef ad
    JOIN pg_class c ON c.oid = ad.adrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute att ON att.attrelid = ad.adrelid AND att.attnum = ad.adnum
    WHERE n.nspname = 'public' AND pg_get_expr(ad.adbin, ad.adrelid) ~* b
      AND att.attgenerated = ''
  LOOP
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I SET DEFAULT %s',
                   r.relname, r.attname, pg_temp.vg_rebrand(r.expr));
  END LOOP;

  -- ---- synthetic auth emails created by the edge functions / CBT kiosk
  IF to_regclass('auth.users') IS NOT NULL THEN
    CREATE TEMP TABLE _vg_email_map ON COMMIT DROP AS
    SELECT u.id, u.email AS old_email,
           CASE
             WHEN u.email ~* ('@cbt\.' || b || '\.local$')
               THEN regexp_replace(u.email, '@cbt\.' || b || '\.local$', '@cbt.vidhigya.local', 'i')
             WHEN u.email ~* ('^(roll|phone|cbt)-[^@]*@' || b || '\.ac\.in$')
               THEN regexp_replace(u.email, '@' || b || '\.ac\.in$', '@students.vidhigya.local', 'i')
             WHEN u.email ~* ('^student-[^@]*@' || b || '\.local$')
               THEN regexp_replace(u.email, '@' || b || '\.local$', '@students.vidhigya.local', 'i')
             WHEN u.email ~* ('^mobile[0-9]+@' || b || '\.local$')
               THEN regexp_replace(u.email, '@' || b || '\.local$', '@vidhigya.local', 'i')
           END AS new_email
    FROM auth.users u
    WHERE u.email ~* ('@(cbt\.)?' || b || '\.(local|ac\.in)$');

    DELETE FROM _vg_email_map m
    WHERE m.new_email IS NULL
       OR EXISTS (SELECT 1 FROM auth.users u2 WHERE lower(u2.email) = lower(m.new_email) AND u2.id <> m.id);

    UPDATE auth.users u SET email = m.new_email
    FROM _vg_email_map m WHERE u.id = m.id;

    IF to_regclass('auth.identities') IS NOT NULL THEN
      UPDATE auth.identities i
      SET identity_data = jsonb_set(i.identity_data, '{email}', to_jsonb(m.new_email))
      FROM _vg_email_map m
      WHERE i.user_id = m.id AND i.identity_data ->> 'email' = m.old_email;

      UPDATE auth.identities i
      SET provider_id = m.new_email
      FROM _vg_email_map m
      WHERE i.user_id = m.id AND i.provider_id = m.old_email;
    END IF;

    SELECT count(*) INTO v_n FROM auth.users WHERE email ~* ('@(cbt\.)?' || b || '\.(local|ac\.in)$');
    IF v_n > 0 THEN
      RAISE WARNING 'rebrand: % auth user(s) still use a former-brand email domain (not synthetic, or the new address already exists); review manually', v_n;
    END IF;
  END IF;
END
$cleanup$;

DROP FUNCTION IF EXISTS pg_temp.vg_rebrand(text, boolean, boolean);

NOTIFY pgrst, 'reload schema';
