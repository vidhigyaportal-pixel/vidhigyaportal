-- Limits password guessing on the public kiosk login (cbt-login).
-- Counts attempts per roll number and per network address in a fixed window.

CREATE TABLE IF NOT EXISTS public.cbt_login_attempts (
  key          text PRIMARY KEY,
  attempts     integer NOT NULL,
  window_start timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.cbt_login_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cbt_login_attempts FROM anon, authenticated;

-- Records one attempt and says whether it is still within the limit. One statement,
-- so parallel guesses cannot slip past the count. A blocked key keeps its original
-- window, so it always unlocks _window_seconds after the first attempt.
CREATE OR REPLACE FUNCTION public.cbt_login_hit(_key text, _max integer, _window_seconds integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempts integer;
BEGIN
  INSERT INTO public.cbt_login_attempts AS a (key, attempts, window_start)
  VALUES (_key, 1, now())
  ON CONFLICT (key) DO UPDATE SET
    attempts = CASE WHEN a.window_start <= now() - make_interval(secs => _window_seconds)
                    THEN 1 ELSE a.attempts + 1 END,
    window_start = CASE WHEN a.window_start <= now() - make_interval(secs => _window_seconds)
                        THEN now() ELSE a.window_start END
  RETURNING a.attempts INTO v_attempts;

  RETURN v_attempts <= _max;
END;
$$;

-- After a correct password: clear the roll number's count and give the address its
-- attempt back, so a whole exam hall signing in from one address is never blocked.
CREATE OR REPLACE FUNCTION public.cbt_login_release(_roll_key text, _ip_key text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.cbt_login_attempts
  WHERE key = _roll_key OR window_start < now() - interval '1 day';
  UPDATE public.cbt_login_attempts SET attempts = greatest(attempts - 1, 0) WHERE key = _ip_key;
$$;

REVOKE ALL ON FUNCTION public.cbt_login_hit(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cbt_login_release(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cbt_login_hit(text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.cbt_login_release(text, text) TO service_role;
