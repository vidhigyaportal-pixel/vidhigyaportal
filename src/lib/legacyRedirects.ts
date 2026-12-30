// Addresses of the previous www.vidhigya.com site, mapped to pages here so old
// links and search results keep working. The same data builds the server rules
// (scripts/generate-redirects.mjs).
import rules from "@/data/legacyRedirects.json";

const exact = rules.exact as Record<string, string>;
const prefixes = rules.prefixes as [string, string][];

/** Returns where an old address should go (query string kept), or null if it isn't one. */
export function legacyRedirect(pathname: string, search = ""): string | null {
  const path = pathname.toLowerCase().replace(/\/{2,}/g, "/").replace(/(.)\/$/, "$1");
  const target = Object.prototype.hasOwnProperty.call(exact, path)
    ? exact[path]
    : prefixes.find(([from]) => path.startsWith(from))?.[1];
  if (!target) return null;

  // Ad clicks carry tracking parameters; keep them, without overriding the target's own.
  const [base, query] = target.split("?");
  const params = new URLSearchParams(query);
  new URLSearchParams(search).forEach((value, key) => {
    if (!params.has(key)) params.append(key, value);
  });
  const merged = params.toString();
  return merged ? `${base}?${merged}` : base;
}
