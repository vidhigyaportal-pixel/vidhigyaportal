-- Storage for Vidhigya Landing Page Studio (the separate vidhigya-lp app).
--
-- These tables are only ever used by that app's server, with the project's secret key
-- (service_role). RLS is on with no policies and anon/authenticated have no grants, so the
-- public portal keys can't read or change them. Leads still go to public.enquiries as before;
-- lp_leads only keeps the studio's own copy (with ad attribution and delivery status).
-- Purely additive: nothing existing is altered.

CREATE TABLE public.lp_pages (
  id          text PRIMARY KEY CHECK (id ~ '^[a-z]_[a-z0-9]{4,16}$'),
  slug        text NOT NULL,
  status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  doc         jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lp_pages_slug_idx ON public.lp_pages (slug);
CREATE INDEX lp_pages_updated_at_idx ON public.lp_pages (updated_at DESC);

-- one row of site-wide settings (WhatsApp number, tracking IDs, …)
CREATE TABLE public.lp_settings (
  id          smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data        jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.lp_leads (
  id          text PRIMARY KEY,
  page_id     text NOT NULL,
  slug        text NOT NULL,
  created_at  timestamptz NOT NULL,
  portal      text CHECK (portal IN ('sent', 'failed', 'off')),
  data        jsonb NOT NULL
);
CREATE INDEX lp_leads_created_at_idx ON public.lp_leads (created_at DESC);
CREATE INDEX lp_leads_page_idx ON public.lp_leads (page_id, created_at DESC);

-- first-party page analytics: one row per page view ('v') or first form touch ('f').
-- No IP, cookie or personal data.
CREATE TABLE public.lp_events (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  t        timestamptz NOT NULL,
  page_id  text NOT NULL,
  e        text NOT NULL CHECK (e IN ('v', 'f')),
  m        smallint NOT NULL DEFAULT 0 CHECK (m IN (0, 1)),
  src      text NOT NULL DEFAULT '',
  c        text NOT NULL DEFAULT ''
);
CREATE INDEX lp_events_t_idx ON public.lp_events (t);

-- admin sign-in sessions (only the SHA-256 of the session id is stored)
CREATE TABLE public.lp_sessions (
  id_hash     text PRIMARY KEY,
  fp          text NOT NULL,
  expires_at  timestamptz NOT NULL
);
CREATE INDEX lp_sessions_expires_idx ON public.lp_sessions (expires_at);

ALTER TABLE public.lp_pages    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lp_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lp_leads    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lp_events   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lp_sessions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.lp_pages, public.lp_settings, public.lp_leads, public.lp_events, public.lp_sessions
  FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.lp_pages, public.lp_settings, public.lp_leads, public.lp_events, public.lp_sessions
  TO service_role;

-- Dashboard numbers: events grouped per IST day / page / source / campaign, so the app never
-- has to download raw rows.
CREATE OR REPLACE FUNCTION public.lp_event_summary(p_from date, p_to date)
RETURNS TABLE (day date, page_id text, src text, c text, e text, m smallint, n bigint)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT (ev.t AT TIME ZONE 'Asia/Kolkata')::date AS day,
         ev.page_id, ev.src, ev.c, ev.e, ev.m, count(*) AS n
  FROM public.lp_events AS ev
  WHERE ev.t >= (p_from::timestamp AT TIME ZONE 'Asia/Kolkata')
    AND ev.t <  ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Kolkata')
  GROUP BY 1, 2, 3, 4, 5, 6
$$;
REVOKE ALL ON FUNCTION public.lp_event_summary(date, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lp_event_summary(date, date) TO service_role;

-- Images (converted to WebP) and guide PDFs used on landing pages. Public read, so pages can
-- show them; only the server (secret key) can upload.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('lp-uploads', 'lp-uploads', true, 15728640, ARRAY['image/webp', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;
