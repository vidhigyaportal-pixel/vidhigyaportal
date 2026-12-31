// OTP generation and attempt counting. No Deno APIs, so it is unit testable.

export const MAX_OTP_ATTEMPTS = 5;
export const OTP_WINDOW_SECONDS = 60 * 60;
export const MAX_OTP_PER_PHONE = 5;
// Students of one centre can share an address, so this is deliberately generous.
export const MAX_OTP_PER_IP = 40;

// deno-lint-ignore no-explicit-any
type Db = any;

/** Six digits from the secure random generator. */
export function generateOtp(): string {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / 900000) * 900000;
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return String(100000 + (buf[0] % 900000));
}

/**
 * Takes one of the record's attempts BEFORE the code is compared. The update only
 * matches the count that was read, so parallel guesses cannot all pass the limit:
 * one wins, the rest are refused.
 */
export async function claimOtpAttempt(db: Db, record: { id: string; attempts: number | null }): Promise<boolean> {
  const used = record.attempts ?? 0;
  if (used >= MAX_OTP_ATTEMPTS) return false;
  const { data, error } = await db
    .from("phone_otps")
    .update({ attempts: used + 1 })
    .eq("id", record.id)
    .eq("attempts", used)
    .select("id");
  return !error && Array.isArray(data) && data.length === 1;
}
