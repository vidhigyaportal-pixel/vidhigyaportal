// Verifies and reads Resend webhooks. Resend signs them the Svix way:
// HMAC-SHA256 over "<id>.<timestamp>.<raw body>" with the base64 key after "whsec_".
// No Deno or npm imports, so the unit tests can load it.

const TOLERANCE_SECONDS = 5 * 60

function fromBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0))
}

function equalConstantTime(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function signWebhook(secret: string, id: string, timestamp: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    fromBase64(secret.replace(/^whsec_/, '')),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${timestamp}.${body}`))
  return btoa(String.fromCharCode(...new Uint8Array(signature)))
}

export async function verifyWebhook(
  secret: string,
  headers: Headers,
  body: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  const id = headers.get('svix-id')
  const timestamp = headers.get('svix-timestamp')
  const signatures = headers.get('svix-signature')
  if (!id || !timestamp || !signatures) return false
  const sentAt = Number(timestamp)
  if (!Number.isFinite(sentAt) || Math.abs(nowSeconds - sentAt) > TOLERANCE_SECONDS) return false

  const expected = await signWebhook(secret, id, timestamp, body)
  // The header may carry several space-separated "v1,<signature>" entries.
  return signatures
    .split(' ')
    .some((entry) => entry.startsWith('v1,') && equalConstantTime(entry.slice(3), expected))
}

export type Suppression = { emails: string[]; reason: 'bounce' | 'complaint'; emailId: string | null }

/** Which addresses to stop mailing, or null for events that need no action. */
export function suppressionFrom(event: unknown): Suppression | null {
  const { type, data } = (event ?? {}) as {
    type?: string
    data?: { to?: unknown; email_id?: string; bounce?: { type?: string } }
  }
  // A temporary bounce (full mailbox, server down) is not a reason to stop for good.
  const reason =
    type === 'email.complained'
      ? 'complaint'
      : type === 'email.bounced' && data?.bounce?.type === 'Permanent'
        ? 'bounce'
        : null
  if (!reason) return null
  const emails = (Array.isArray(data?.to) ? data.to : [data?.to])
    .filter((e): e is string => typeof e === 'string' && e.includes('@'))
    .map((e) => e.trim().toLowerCase())
  return emails.length ? { emails, reason, emailId: data?.email_id ?? null } : null
}
