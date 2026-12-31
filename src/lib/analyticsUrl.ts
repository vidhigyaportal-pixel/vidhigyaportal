import { ADMIN_LOGIN_PATH } from "@/lib/adminLoginPath";

const KEPT_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];

/**
 * Cleans a page URL before it is sent to analytics. Query strings can carry phone
 * numbers, e-mail links and one-time tokens, so only campaign parameters survive.
 * The staff sign-in slug is reported as /admin/login.
 */
export const analyticsUrl = (href: string, loginPath: string = ADMIN_LOGIN_PATH): string => {
  const url = new URL(href);
  if (url.pathname.replace(/\/+$/, "") === loginPath) url.pathname = "/admin/login";

  const kept = new URLSearchParams();
  for (const name of KEPT_PARAMS) {
    const value = url.searchParams.get(name);
    if (value) kept.set(name, value);
  }
  url.search = kept.toString();
  url.hash = "";
  return url.toString();
};
