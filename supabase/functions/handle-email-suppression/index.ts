import { createClient } from 'npm:@supabase/supabase-js@2'
import { suppressionFrom, verifyWebhook } from '../_shared/resend-webhook.ts'

// Resend webhook: stops mail to addresses that bounce for good or complain.
// verify_jwt is off (Resend cannot send one); the signature is the check.

function jsonResponse(data: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  const secret = Deno.env.get('RESEND_WEBHOOK_SECRET')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!secret || !supabaseUrl || !supabaseServiceKey) {
    console.error('Missing required environment variables')
    return jsonResponse({ error: 'Server configuration error' }, 500)
  }

  // The signature covers the exact bytes, so read the body as text first.
  const body = await req.text()
  let event: unknown
  try {
    if (!(await verifyWebhook(secret, req.headers, body))) {
      return jsonResponse({ error: 'Invalid signature' }, 401)
    }
    event = JSON.parse(body)
  } catch (error) {
    console.error('Could not read webhook', { error })
    return jsonResponse({ error: 'Invalid payload' }, 400)
  }

  const suppression = suppressionFrom(event)
  if (!suppression) return jsonResponse({ success: true, ignored: true })

  const supabase = createClient(supabaseUrl, supabaseServiceKey)
  const { emails, reason, emailId } = suppression
  const metadata = { resend_email_id: emailId }

  for (const email of emails) {
    // Upsert is idempotent, so Resend's retries are safe.
    const { error } = await supabase
      .from('suppressed_emails')
      .upsert({ email, reason, metadata }, { onConflict: 'email' })
    if (error) {
      console.error('Failed to upsert suppressed email', { error })
      return jsonResponse({ error: 'Failed to write suppression' }, 500)
    }

    const { error: logError } = await supabase.from('email_send_log').insert({
      message_id: null,
      template_name: 'system',
      recipient_email: email,
      status: mapReasonToStatus(reason),
      error_message: mapReasonToMessage(reason),
      metadata,
    })
    // Non-fatal: the suppression is already recorded.
    if (logError) console.warn('Failed to insert email_send_log', { error: logError })
  }

  return jsonResponse({ success: true })
})

function mapReasonToStatus(
  reason: string,
): 'bounced' | 'complained' | 'suppressed' {
  switch (reason) {
    case 'bounce':
      return 'bounced'
    case 'complaint':
      return 'complained'
    default:
      return 'suppressed'
  }
}

function mapReasonToMessage(reason: string): string {
  switch (reason) {
    case 'bounce':
      return 'Permanent bounce — email address is invalid or rejected'
    case 'complaint':
      return 'Spam complaint — recipient marked email as spam'
    case 'unsubscribe':
      return 'Recipient unsubscribed'
    default:
      return 'Email suppressed'
  }
}
