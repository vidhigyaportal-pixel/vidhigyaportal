-- Vidhigya's eight centres, as printed in the brochures (same data as src/data/centres.ts).
-- Indore (Head Office) is the HQ centre (see CONTEXT.md): the placeholder 'vidhigya-hq' row becomes Indore,
-- keeping its id so that anything already linked to HQ stays linked. HQ keeps manual roll numbers.
-- For franchise centres, city_code + centre_code form the roll number prefix (e.g. BPL010001).
-- Safe to re-run: edits made later in the admin panel are left untouched.
UPDATE public.centres
SET slug = 'indore', city = 'Indore', state = 'Madhya Pradesh', region = 'Central', theme = 'heritage',
    address = '1st, 2nd & 4th Floor, Tulsi Tower, Geeta Bhawan Sq., A.B. Road, Indore (M.P.)',
    phone = '+91 90397 99000', email = 'info@vidhigya.in', established = 2014,
    is_pinned = true, verified = true, is_published = true
WHERE slug = 'vidhigya-hq'
  AND NOT EXISTS (SELECT 1 FROM public.centres WHERE slug = 'indore');

-- A database without the placeholder gets Indore as a new row (HQ only if there is none yet).
INSERT INTO public.centres
  (slug, city, state, region, theme, address, phone, email, established, is_hq, is_pinned, verified, is_published)
SELECT 'indore', 'Indore', 'Madhya Pradesh', 'Central', 'heritage',
  '1st, 2nd & 4th Floor, Tulsi Tower, Geeta Bhawan Sq., A.B. Road, Indore (M.P.)',
  '+91 90397 99000', 'info@vidhigya.in', 2014,
  NOT EXISTS (SELECT 1 FROM public.centres WHERE is_hq), true, true, true
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.centres
  (slug, city, state, region, theme, address, phone, city_code, centre_code, sort_order, verified, is_published)
VALUES
  ('bhopal', 'Bhopal', 'Madhya Pradesh', 'Central', 'plains',
   'Plot No. 142, Zone 2, MP Nagar, Behind SBI Bank, Bhopal (M.P.)',
   '+91 90397 99000', 'BPL', '01', 1, true, true),
  ('delhi', 'Delhi', 'Delhi', 'North', 'metro',
   '3rd Floor, 640, Westend Marg, Saidulajab, Saket, Opposite Satnam Building, New Delhi',
   '+91 90397 99000', 'DEL', '01', 2, true, true),
  ('noida', 'Noida', 'Uttar Pradesh', 'North', 'metro',
   '4th Floor, C-56A, Sector 62, Noida (U.P.)',
   '+91 90397 99000', 'NOI', '01', 3, true, true),
  ('ranchi', 'Ranchi', 'Jharkhand', 'East', 'east',
   '302, Vasundhara Mega Mart, Opposite to Mahi Restaurant, Argora Chowk, Ranchi (Jharkhand)',
   '+91 90397 99000', 'RAN', '01', 4, true, true),
  ('bilaspur', 'Bilaspur', 'Chhattisgarh', 'Central', 'tier2',
   'Pareeksha Knowledge Hub, Sen Marg, Mangla Chowk, Bilaspur (Chhattisgarh)',
   '+91 90397 99000', 'BIL', '01', 5, true, true),
  ('gwalior', 'Gwalior', 'Madhya Pradesh', 'Central', 'heritage',
   '90, Panchwati Vastra Nagar, Roshni Ghar Mohalla, Lashkar, Gwalior (M.P.)',
   '+91 90397 99000', 'GWL', '01', 6, true, true),
  ('prayagraj', 'Prayagraj', 'Uttar Pradesh', 'North', 'temple',
   '3rd Floor, Milan Kamdhenu Tower, Near Dosa Plaza, Civil Lines, Prayagraj (U.P.)',
   '+91 90397 99000', 'PRJ', '01', 7, true, true)
ON CONFLICT (slug) DO NOTHING;
