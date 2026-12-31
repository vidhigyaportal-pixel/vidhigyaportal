// Pure payment rules. Web Crypto only, so it is unit testable.

// States a successful payment may still move to "paid". A replayed webhook or a
// revisited return page must not reopen a shipped, delivered or refunded order.
export const PAYABLE_ORDER_STATUSES = ["pending", "failed", "cancelled"];
export const PAYABLE_BOOST_STATUSES = ["pending", "failed"];

export const MAX_CART_QUANTITY = 100;

export function cartQuantity(value: unknown): number {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) ? Math.min(Math.max(n, 1), MAX_CART_QUANTITY) : 1;
}

/** Enrolment expiry = end of the course's end_date; null when the course has none. */
export function enrollmentExpiry(endDate: string | null | undefined): string | null {
  return endDate ? new Date(`${endDate}T23:59:59Z`).toISOString() : null;
}

/** Cashfree webhook signature: base64(HMAC-SHA256(timestamp + rawBody, secret)). */
export async function cashfreeSignature(secret: string, timestamp: string, rawBody: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(timestamp + rawBody));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}

/** String comparison whose timing does not reveal how much matched. */
export function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}
