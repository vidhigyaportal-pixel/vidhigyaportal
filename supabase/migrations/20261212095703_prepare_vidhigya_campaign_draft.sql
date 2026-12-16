DROP POLICY lpc_public_read ON public.landing_page_config;
DROP POLICY lpc_admin_insert ON public.landing_page_config;
DROP POLICY lpc_admin_update ON public.landing_page_config;
DROP POLICY lpc_admin_delete ON public.landing_page_config;

CREATE POLICY lpc_public_read ON public.landing_page_config
  FOR SELECT TO anon, authenticated
  USING (is_published);

CREATE POLICY lpc_admin_read ON public.landing_page_config
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super((SELECT auth.uid()))
    AND (
      public.has_permission((SELECT auth.uid()), 'landing_page', 'view', NULL)
      OR public.has_permission((SELECT auth.uid()), 'landing_page', 'edit', NULL)
    )
  );

CREATE POLICY lpc_admin_insert ON public.landing_page_config
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin_or_super((SELECT auth.uid()))
    AND public.has_permission((SELECT auth.uid()), 'landing_page', 'edit', NULL)
  );

CREATE POLICY lpc_admin_update ON public.landing_page_config
  FOR UPDATE TO authenticated
  USING (
    public.is_admin_or_super((SELECT auth.uid()))
    AND public.has_permission((SELECT auth.uid()), 'landing_page', 'edit', NULL)
  )
  WITH CHECK (
    public.is_admin_or_super((SELECT auth.uid()))
    AND public.has_permission((SELECT auth.uid()), 'landing_page', 'edit', NULL)
  );

ALTER TABLE public.landing_page_config ALTER COLUMN is_published SET DEFAULT false;

-- Replace the original seeded campaign only when its launch content is still intact.
UPDATE public.landing_page_config
SET hero = '{"title":"Study with Vidhigya","subtitle":"Tell us what you are preparing for and our team will help you find a course or practice test.","cta_label":"Enquire now"}'::jsonb,
    contact = '{}'::jsonb,
    form_config = '{"show_city":true,"show_message":true,"submit_label":"Send enquiry"}'::jsonb,
    is_published = false
WHERE id = 'default'
  AND hero = '{"banner_url":"","title":"Bansal Crash Course 2026","subtitle":"Crack JEE / NEET with India''s most trusted classroom legacy.","start_date":"Starts 1 July 2026","seats_left":50,"seats_enabled":true,"early_bird_deadline":null,"early_bird_enabled":false,"cta_label":"Register Now"}'::jsonb
  AND contact = '{"phone":"+91 90000 00000","whatsapp":"+91 90000 00000","email":"admissions@bansalclasses.com","address":"Bansal Classes, Kota, Rajasthan"}'::jsonb
  AND form_config = '{"show_city":true,"show_message":false,"submit_label":"Reserve My Seat","success_message":"Thank you! Our counsellor will reach out within 24 hours."}'::jsonb;
