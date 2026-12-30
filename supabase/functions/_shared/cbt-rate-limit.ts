// Kiosk login limits. Plain TypeScript (no Deno APIs) so it can be unit tested.

export const LOGIN_WINDOW_SECONDS = 15 * 60;
export const MAX_ATTEMPTS_PER_ROLL = 10;
// Exam halls share one public address, so this is deliberately generous.
export const MAX_ATTEMPTS_PER_IP = 300;

/**
 * Students sometimes paste roll+password into the roll field (26115395602759 with
 * password 95602759). Returns the real roll in that case, otherwise null.
 */
export function pastedRollCandidate(roll: string, password: string, maxRollLength: number): string | null {
  if (!/^\d{7,}$/.test(roll) || password.length < 4 || !roll.endsWith(password)) return null;
  const candidate = roll.slice(0, -password.length);
  return candidate.length >= 2 && candidate.length <= maxRollLength ? candidate : null;
}

/**
 * Keys an attempt is counted under. A pasted roll+password counts against the real
 * roll, otherwise every guess would get a fresh counter.
 */
export function loginLimitKeys(
  headers: Headers,
  roll: string,
  password: string,
  maxRollLength: number,
): { rollKey: string; ipKey: string | null } {
  const ip = headers.get("cf-connecting-ip")?.trim() || headers.get("x-forwarded-for")?.split(",")[0].trim();
  return {
    rollKey: `roll:${pastedRollCandidate(roll, password, maxRollLength) ?? roll}`,
    ipKey: ip ? `ip:${ip}` : null,
  };
}
