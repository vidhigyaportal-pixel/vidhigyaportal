// Fixed-window limits for public endpoints, on the same counter the kiosk login
// uses (cbt_login_hit, service role only). No Deno APIs, so it is unit testable.

// deno-lint-ignore no-explicit-any
type Db = any;

export function clientIp(headers: Headers): string | null {
  return headers.get("cf-connecting-ip")?.trim() || headers.get("x-forwarded-for")?.split(",")[0].trim() || null;
}

/** Counts one attempt. A broken counter lets the request through. */
export async function withinLimit(db: Db, key: string, max: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await db.rpc("cbt_login_hit", { _key: key, _max: max, _window_seconds: windowSeconds });
  if (error) {
    console.error("rate limiter failed", error.message);
    return true;
  }
  return data !== false;
}
