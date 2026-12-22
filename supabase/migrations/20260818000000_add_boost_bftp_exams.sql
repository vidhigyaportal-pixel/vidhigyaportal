INSERT INTO public.exams (name, code, description, sort_order) VALUES
  ('BOOST', 'boost', 'Vidhigya BOOST Scholarship Test', 60),
  ('BFTP', 'bftp', 'Vidhigya Free Talent Program', 70)
ON CONFLICT (name) DO NOTHING;
