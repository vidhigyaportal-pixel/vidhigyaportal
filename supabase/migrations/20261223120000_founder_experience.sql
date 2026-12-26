-- Founder experience confirmed by Vidhigya on 2026-12-23 (brochure conflict #1):
-- Baahul Shastri 16 years; Kritii Shastri and Samip Mohan 13 years.
-- Only rows still carrying the seeded text from 20261222100000_rebrand_vidhigya.sql are changed,
-- so edits made in the admin panel are never overwritten. Idempotent.

UPDATE public.leadership_profiles
SET headline = 'Founded Vidhigya in 2014 · 16 years of experience.',
    intro    = 'Baahul Shastri founded Vidhigya in 2014 and is its Director, with 16 years of experience.'
WHERE slug = 'baahul-shastri'
  AND headline = 'Founded Vidhigya in 2014.'
  AND intro = 'Baahul Shastri founded Vidhigya in 2014 and is its Director.';

UPDATE public.leadership_profiles
SET headline = 'Co-Founder of Vidhigya · 13 years of experience.',
    intro    = 'Kritii Shastri is a Co-Founder of Vidhigya, with 13 years of experience.'
WHERE slug = 'kritii-shastri'
  AND headline = 'Co-Founder of Vidhigya.'
  AND intro = 'Kritii Shastri is a Co-Founder of Vidhigya.';

UPDATE public.leadership_profiles
SET headline = 'Co-Founder of Vidhigya · 13 years of experience.',
    intro    = 'Samip Mohan is a Co-Founder of Vidhigya, with 13 years of experience.'
WHERE slug = 'samip-mohan'
  AND headline = 'Co-Founder of Vidhigya.'
  AND intro = 'Samip Mohan is a Co-Founder of Vidhigya.';
