// Which phone numbers identify an account. Plain TypeScript (no Deno APIs) so it
// can be unit tested.
//
// A number signs someone in only when the server marked it verified: staff
// entered it, or its owner proved it with a one-time code.

export function toIndianE164(phone: unknown): string | null {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
  if (/^91[6-9]\d{9}$/.test(digits)) return `+${digits}`;
  if (/^0[6-9]\d{9}$/.test(digits)) return `+91${digits.slice(1)}`;
  return null;
}

export const phoneTail = (phone: unknown): string => String(phone ?? "").replace(/\D/g, "").slice(-10);

type Numbers = { phone?: unknown; parent_phone?: unknown };

/**
 * Profile columns for numbers entered by staff. Pass `current` when the numbers
 * already on the account were not entered for this particular person by staff,
 * so that an unchanged number keeps whatever status it has.
 */
export function staffPhoneFields(input: Numbers, current?: Numbers | null): Record<string, string | boolean | null> {
  const out: Record<string, string | boolean | null> = {};
  for (const key of ["phone", "parent_phone"] as const) {
    if (input[key] === undefined) continue;
    const value = String(input[key] ?? "").trim() || null;
    out[key] = value;
    if (current && phoneTail(current[key]) === phoneTail(value)) continue;
    const e164 = toIndianE164(value);
    out[`${key}_e164`] = e164;
    out[`${key}_verified`] = e164 !== null;
  }
  return out;
}

/** PostgREST filter for the mobile app, where a recorded parent number may sign in too. */
export const studentOrParentFilter = (e164: string): string =>
  `and(phone_verified.eq.true,phone_e164.eq.${e164}),and(parent_phone_verified.eq.true,parent_phone_e164.eq.${e164})`;

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

/**
 * Single-use token for a number that passed the code but has no account yet. The
 * database keeps only the hash (see public.use_phone_proof).
 */
export async function newPhoneProof(): Promise<{ token: string; hash: string }> {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return { token, hash: hex(new Uint8Array(digest)) };
}
