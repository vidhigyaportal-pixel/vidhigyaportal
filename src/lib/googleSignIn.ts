import { supabase } from "@/integrations/supabase/client";
import { loginRedirect } from "@/lib/loginRedirect";
import { getSupabaseAnonKey, getSupabaseUrl } from "@/lib/supabaseEnv";

const RETURN_KEY = "vidhigya:oauth_return";

let enabled: Promise<boolean> | null = null;

/**
 * Whether the Google provider is switched on in Supabase. Asked at run time so the
 * button appears as soon as it is enabled, and never leads to an error page before.
 */
export function isGoogleSignInEnabled(): Promise<boolean> {
  enabled ??= fetch(`${getSupabaseUrl()}/auth/v1/settings`, {
    headers: { apikey: getSupabaseAnonKey() },
  })
    .then(async (res) => {
      if (!res.ok) throw new Error(String(res.status));
      return (await res.json())?.external?.google === true;
    })
    .catch(() => {
      enabled = null; // ask again next time
      return false;
    });
  return enabled;
}

/** Sends the browser to Google. `returnTo` is the in-app page to open afterwards. */
export async function signInWithGoogle(returnTo?: string | null) {
  // Kept here, not in the redirect URL, which Supabase matches against an allow list.
  if (returnTo) sessionStorage.setItem(RETURN_KEY, returnTo);
  else sessionStorage.removeItem(RETURN_KEY);
  return supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      queryParams: { prompt: "select_account" },
    },
  });
}

/** The page saved before leaving for Google, if it is an in-app path. Read once. */
export function takeReturnPath(): string | null {
  const saved = sessionStorage.getItem(RETURN_KEY);
  sessionStorage.removeItem(RETURN_KEY);
  return loginRedirect(saved, null);
}
