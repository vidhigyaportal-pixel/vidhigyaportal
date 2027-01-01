// When a number passes the one-time code but belongs to no account, the server
// returns a single-use token. It is kept for this tab, briefly, so the person can
// link the number to the account they sign in to or create next.
import { phoneTail } from "../../supabase/functions/_shared/phone-identity";

const KEY = "vidhigya_phone_proof";
// Keep in step with public.use_phone_proof().
const TTL_MS = 15 * 60_000;

type Stored = { phone: string; proof: string; at: number };

function read(): Stored | null {
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as Stored | null;
    return stored?.proof && Date.now() - stored.at < TTL_MS ? stored : null;
  } catch {
    return null;
  }
}

export function savePhoneProof(phone: string, proof: unknown): void {
  if (typeof proof !== "string" || !proof) return;
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ phone: phoneTail(phone), proof, at: Date.now() }));
  } catch { /* storage blocked: the number is simply not linked */ }
}

/** The token, only if it was issued for this number. */
export function phoneProofFor(phone: string): string | undefined {
  const stored = read();
  return stored && stored.phone === phoneTail(phone) ? stored.proof : undefined;
}

/** The number waiting to be linked, as ten digits. */
export function pendingPhone(): string | null {
  return read()?.phone ?? null;
}

export function clearPhoneProof(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch { /* ignore */ }
}

type RpcClient = {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
};

/** Links the proved number to the signed-in account. Call only after the user agrees. */
export async function claimPendingPhone(client: unknown): Promise<boolean> {
  const stored = read();
  if (!stored) return false;
  const { data, error } = await (client as RpcClient).rpc("claim_verified_phone", { _proof: stored.proof });
  if (error) return false; // keep it for the next sign-in
  clearPhoneProof();
  return data === true;
}
