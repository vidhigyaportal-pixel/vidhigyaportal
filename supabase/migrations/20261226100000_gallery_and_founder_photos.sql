-- Website gallery (12 videos, 12 photos from Vidhigya's own event footage, newest first)
-- and founder portraits. Media files live in public/gallery/ and public/Mentors/, so they
-- are served by the frontend: these URLs resolve only once the frontend is deployed.
-- Idempotent: safe to run again.

-- 1. Videos ----------------------------------------------------------------------------
INSERT INTO public.gallery_albums (kind, title, video_url, cover_url, sort_order)
SELECT 'video', v.title, '/gallery/videos/' || v.slug || '.mp4', '/gallery/videos/' || v.slug || '.webp', v.sort_order
FROM (VALUES
  (10,  'ranniti-clat27-session',    'Ranniti CLAT''27: Session'),
  (20,  'ranniti-clat27-stage',      'Ranniti CLAT''27: On Stage'),
  (30,  'ranbhoomi-sprint-practice', 'Ranbhoomi Bootcamp Sprint: Practice'),
  (40,  'ranbhoomi-sprint-session',  'Ranbhoomi Bootcamp Sprint: Session'),
  (50,  'shankhnaad-interaction',    'Jeet Ka Shankhnaad: Interaction'),
  (60,  'shankhnaad-address',        'Jeet Ka Shankhnaad: Address'),
  (70,  'shankhnaad-music',          'Jeet Ka Shankhnaad: Music'),
  (80,  'mock-test',                 'Mock Test Day'),
  (90,  'teachers-day-celebration',  'Teachers'' Day Celebration'),
  (100, 'teachers-day-cake',         'Teachers'' Day: Cake Cutting'),
  (110, 'debattle-winners',          'Debattle: Winners'),
  (120, 'debattle-awards',           'Debattle: Award Ceremony')
) AS v(sort_order, slug, title)
WHERE NOT EXISTS (
  SELECT 1 FROM public.gallery_albums a WHERE a.video_url = '/gallery/videos/' || v.slug || '.mp4'
);

-- 2. Photo albums ----------------------------------------------------------------------
INSERT INTO public.gallery_albums (kind, title, cover_url, sort_order)
SELECT 'image', v.title, '/gallery/images/' || v.cover || '.webp', v.sort_order
FROM (VALUES
  (10, 'CLAT 2027 Preparation',       'ranniti-clat27-stage'),
  (20, 'Celebrations & Competitions', 'debattle-trophy')
) AS v(sort_order, title, cover)
WHERE NOT EXISTS (
  SELECT 1 FROM public.gallery_albums a WHERE a.kind = 'image' AND a.title = v.title
);

INSERT INTO public.gallery_album_images (album_id, image_url, sort_order)
SELECT a.id, '/gallery/images/' || v.slug || '.webp', v.sort_order
FROM (VALUES
  ('CLAT 2027 Preparation',       10, 'ranniti-clat27-stage'),
  ('CLAT 2027 Preparation',       20, 'ranniti-clat27-hall'),
  ('CLAT 2027 Preparation',       30, 'ranbhoomi-sprint-students'),
  ('CLAT 2027 Preparation',       40, 'ranbhoomi-sprint-hall'),
  ('CLAT 2027 Preparation',       50, 'shankhnaad-music'),
  ('CLAT 2027 Preparation',       60, 'shankhnaad-audience'),
  ('Celebrations & Competitions', 10, 'mock-test-hall'),
  ('Celebrations & Competitions', 20, 'teachers-day'),
  ('Celebrations & Competitions', 30, 'debattle-trophy'),
  ('Celebrations & Competitions', 40, 'debattle-group'),
  ('Celebrations & Competitions', 50, 'excellence-conclave-guest'),
  ('Celebrations & Competitions', 60, 'excellence-conclave-awards')
) AS v(album, sort_order, slug)
JOIN public.gallery_albums a ON a.kind = 'image' AND a.title = v.album
WHERE NOT EXISTS (
  SELECT 1 FROM public.gallery_album_images i
  WHERE i.album_id = a.id AND i.image_url = '/gallery/images/' || v.slug || '.webp'
);

-- 3. Founder portraits (only where no photo has been set from the admin panel) ----------
UPDATE public.leadership_profiles p
SET hero_photo_url = '/Mentors/' || p.slug || '.webp'
WHERE p.slug IN ('baahul-shastri', 'kritii-shastri', 'samip-mohan')
  AND COALESCE(p.hero_photo_url, '') = '';
