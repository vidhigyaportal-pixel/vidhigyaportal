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

// Accepted age of a webhook timestamp. Wide enough for late redeliveries that
// keep the original timestamp; confirmation is safe to repeat.
export const WEBHOOK_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
export const WEBHOOK_MAX_AHEAD_MS = 5 * 60 * 1000;

/** Our order and registration ids are UUIDs; anything else is not ours. */
export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** Cashfree sends epoch milliseconds; seconds are accepted too. */
export function webhookTimestampFresh(timestamp: string, now = Date.now()): boolean {
  if (!/^\d+$/.test(timestamp)) return false;
  const value = Number(timestamp);
  const age = now - (value < 1e12 ? value * 1000 : value);
  return age <= WEBHOOK_MAX_AGE_MS && age >= -WEBHOOK_MAX_AHEAD_MS;
}

/** Amount fields of a Cashfree payment (webhook or payments list). */
export type PaidDetails = {
  order_amount?: number | string | null;
  order_currency?: string | null;
  payment_amount?: number | string | null;
  payment_currency?: string | null;
  payment_offers?: unknown;
};

const paise = (v: unknown) => Math.round(Number(v) * 100);

/**
 * True when the payment covers what we asked for. It may exceed the total
 * (customer-borne fees) and a gateway offer counts towards it.
 */
export function paidAmountMatches(
  expected: { total: number | string; currency?: string | null },
  paid: PaidDetails,
): boolean {
  const total = paise(expected.total);
  const currency = (expected.currency || "INR").toUpperCase();
  if ([paid.order_currency, paid.payment_currency].some((c) => c && c.toUpperCase() !== currency)) return false;
  if (paid.order_amount != null && paise(paid.order_amount) !== total) return false;
  if (paid.payment_amount == null) return false;
  const offers = [paid.payment_offers].flat() as Array<{ offer_redemption?: { discount_amount?: number } } | null | undefined>;
  const discount = offers.reduce((sum, o) => sum + paise(o?.offer_redemption?.discount_amount || 0), 0);
  return total > 0 && paise(paid.payment_amount) + discount >= total;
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
