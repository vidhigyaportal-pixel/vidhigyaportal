// Sends one queued email through Resend (https://resend.com/docs/api-reference/emails/send-email).
// No Deno or npm imports, so the unit tests can load it.

export type OutgoingEmail = {
  to: string
  from: string
  subject: string
  html: string
  text?: string
  message_id?: string
  idempotency_key?: string
  unsubscribe_token?: string
}

export type ResendConfig = {
  apiKey: string
  /** Base URL of the edge functions, for the one-click unsubscribe header. */
  functionsUrl: string
  /** Public address of the portal. Without it no unsubscribe link is added to the body. */
  siteUrl?: string
}

/**
 * - rate_limited: wait, then carry on.
 * - not_configured: key or domain problem. Nothing will send until someone fixes it.
 * - rejected: this message can never be sent.
 * - transient: try this message again later.
 */
export type FailureKind = 'rate_limited' | 'not_configured' | 'rejected' | 'transient'

export class ResendError extends Error {
  constructor(
    message: string,
    readonly kind: FailureKind,
    readonly retryAfterSeconds: number,
  ) {
    super(message)
    this.name = 'ResendError'
  }
}

const RESEND_URL = 'https://api.resend.com/emails'

function classify(status: number, name: string): FailureKind {
  if (status === 429) return 'rate_limited'
  if (status === 401 || status === 403) return 'not_configured'
  if (status === 400 || status === 422 || name === 'invalid_idempotent_request') return 'rejected'
  return 'transient'
}

function retryAfter(name: string, header: string | null): number {
  const seconds = Number(header)
  if (header && Number.isFinite(seconds) && seconds > 0) return Math.ceil(seconds)
  // A used-up daily or monthly quota will not recover within a minute.
  return name.endsWith('quota_exceeded') ? 3600 : 60
}

export function buildResendBody(mail: OutgoingEmail, config: ResendConfig): Record<string, unknown> {
  let { html, text } = mail
  const headers: Record<string, string> = {}

  if (mail.unsubscribe_token) {
    const token = encodeURIComponent(mail.unsubscribe_token)
    headers['List-Unsubscribe'] = `<${config.functionsUrl}/handle-email-unsubscribe?token=${token}>`
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click'

    const site = config.siteUrl?.replace(/\/+$/, '')
    if (site) {
      const link = `${site}/unsubscribe?token=${token}`
      const footer =
        `<p style="margin:24px 0 0;text-align:center;font:12px Arial,sans-serif;color:#8a8a8a">` +
        `<a href="${link}" style="color:#8a8a8a">Unsubscribe from these emails</a></p>`
      html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, () => `${footer}</body>`) : html + footer
      if (text) text = `${text}\n\nUnsubscribe: ${link}`
    }
  }

  return {
    from: mail.from,
    to: [mail.to],
    subject: mail.subject,
    html,
    ...(text ? { text } : {}),
    ...(Object.keys(headers).length ? { headers } : {}),
  }
}

export async function sendWithResend(
  mail: OutgoingEmail,
  config: ResendConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  // Keeps a retried or doubly queued message from being delivered twice (Resend keeps keys 24 h).
  const key = (mail.idempotency_key || mail.message_id || '').slice(0, 256)
  const response = await fetchImpl(RESEND_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: JSON.stringify(buildResendBody(mail, config)),
  })
  if (response.ok) return

  const body = (await response.json().catch(() => ({}))) as { name?: string; message?: string }
  const name = body.name ?? 'unknown_error'
  throw new ResendError(
    `Resend ${response.status} ${name}: ${body.message ?? 'no message'}`,
    classify(response.status, name),
    retryAfter(name, response.headers.get('retry-after')),
  )
}
