BEGIN;

ALTER TABLE public.enquiries
  ADD COLUMN utm_source text,
  ADD COLUMN utm_medium text,
  ADD COLUMN utm_campaign text,
  DROP CONSTRAINT enquiries_source_check,
  ADD CONSTRAINT enquiries_source_check CHECK (
    source IN ('contact', 'admission', 'mentorship', 'center_support', 'other', 'landing_page', 'campaign')
  );

-- Keep submissions from already-open copies of the old landing page flowing
-- into the enquiry queue while the frontend is being rolled out.
DROP TRIGGER landing_page_leads_notify ON public.landing_page_leads;

CREATE FUNCTION public.forward_legacy_campaign_enquiry()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.enquiries (
    id, name, phone, email, class_level, city, message, source,
    utm_source, utm_medium, utm_campaign
  ) VALUES (
    NEW.id, NEW.full_name, NEW.phone, NEW.email, NEW.class_level, NEW.city,
    COALESCE(NEW.message, ''), 'campaign', NEW.utm_source, NEW.utm_medium, NEW.utm_campaign
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER landing_page_leads_forward_to_enquiries
  AFTER INSERT ON public.landing_page_leads
  FOR EACH ROW EXECUTE FUNCTION public.forward_legacy_campaign_enquiry();

REVOKE EXECUTE ON FUNCTION public.forward_legacy_campaign_enquiry() FROM PUBLIC, anon, authenticated;

-- Import historical leads without notifying staff for each imported row.
ALTER TABLE public.enquiries DISABLE TRIGGER trg_notify_enquiry_submitted;

INSERT INTO public.enquiries (
  id, name, phone, email, class_level, city, message, source,
  utm_source, utm_medium, utm_campaign, status, staff_notes, created_at, updated_at
)
SELECT
  id, full_name, phone, email, class_level, city, COALESCE(message, ''), 'campaign',
  utm_source, utm_medium, utm_campaign,
  CASE status
    WHEN 'contacted' THEN 'in_progress'
    WHEN 'converted' THEN 'resolved'
    WHEN 'discarded' THEN 'closed'
    ELSE 'new'
  END,
  notes, created_at, updated_at
FROM public.landing_page_leads;

ALTER TABLE public.enquiries ENABLE TRIGGER trg_notify_enquiry_submitted;

COMMIT;
