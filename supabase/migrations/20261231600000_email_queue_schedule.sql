-- Runs the email queue. Nothing did before, so queued mail was never sent.
--
-- The job calls process-email-queue with a random secret generated here and kept
-- in Vault, so no key has to be copied by hand or stored in the repository.

SELECT vault.create_secret(
  replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  'email_queue_cron_secret'
)
WHERE NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'email_queue_cron_secret');

CREATE OR REPLACE FUNCTION public.verify_email_cron_secret(_secret text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets
    WHERE name = 'email_queue_cron_secret' AND decrypted_secret = _secret
  )
$$;

REVOKE ALL ON FUNCTION public.verify_email_cron_secret(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_email_cron_secret(text) TO service_role;

-- Calls the worker only when there is mail waiting and no pause is in force.
CREATE OR REPLACE FUNCTION public.run_email_queue()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.email_send_state WHERE retry_after_until > now()) THEN
    RETURN;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pgmq.q_transactional_emails)
     AND NOT EXISTS (SELECT 1 FROM pgmq.q_auth_emails) THEN
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := 'https://ukorxpsbwnygfnuacoql.supabase.co/functions/v1/process-email-queue',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_cron_secret')
    ),
    body := '{}'::jsonb
  );
END;
$$;

REVOKE ALL ON FUNCTION public.run_email_queue() FROM PUBLIC, anon, authenticated;

-- Scheduling under an existing name replaces that job.
SELECT cron.schedule('process-email-queue', '30 seconds', 'SELECT public.run_email_queue()');
