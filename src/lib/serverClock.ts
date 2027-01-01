import { supabase } from "@/integrations/supabase/client";

/** Server time in ms. Counted with performance.now(), so changing the device clock does not move it. */
export type ServerClock = () => number;

export const clockAt = (serverMs: number): ServerClock => {
  const anchor = performance.now();
  return () => serverMs + (performance.now() - anchor);
};

/** null when the server's time could not be read. */
export async function readServerClock(): Promise<ServerClock | null> {
  try {
    const { data, error } = await supabase.rpc("server_now" as never);
    const serverMs = Date.parse(String(data));
    // Anchored at the reply, so any network delay gives time rather than takes it.
    return error || Number.isNaN(serverMs) ? null : clockAt(serverMs);
  } catch {
    return null;
  }
}

// The difference from the device clock is kept per attempt, for a reload that cannot reach the server.
const key = (attemptId: string) => `attempt:${attemptId}:clockOffset`;

export function rememberClock(attemptId: string, clock: ServerClock) {
  try { localStorage.setItem(key(attemptId), String(Math.round(clock() - Date.now()))); } catch { /* ignore */ }
}

export function storedClock(attemptId: string): ServerClock | null {
  try {
    const raw = localStorage.getItem(key(attemptId));
    return raw !== null && Number.isFinite(Number(raw)) ? clockAt(Date.now() + Number(raw)) : null;
  } catch {
    return null;
  }
}
