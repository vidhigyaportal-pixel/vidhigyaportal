type FromState = { from?: { pathname?: string; search?: string } } | null | undefined;

/**
 * Where to go after signing in: `?redirect=`, else the page a route guard bounced the
 * visitor from (router state). Only in-app paths are honoured.
 */
export function loginRedirect(redirectParam: string | null, state: unknown): string | null {
  const from = (state as FromState)?.from;
  const target = redirectParam ?? (from?.pathname ? from.pathname + (from.search ?? "") : null);
  if (!target?.startsWith("/")) return null;
  // Resolve as the browser would: "/\\host" and "/<tab>/host" also leave the site.
  const base = "https://app.invalid";
  return new URL(target, base).origin === base ? target : null;
}
