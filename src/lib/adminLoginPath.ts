/**
 * Where staff sign in. Set VITE_ADMIN_LOGIN_SLUG (.env.local, and the hosting
 * provider's environment variables) to serve the page at /admin/<slug>.
 * Without a valid slug it stays at /admin/login so nobody is locked out.
 *
 * The value ships in the JavaScript bundle: it hides the page from guessing,
 * it is not access control.
 */
export const resolveAdminLoginPath = (slug: string | undefined): string => {
  const value = slug?.trim() ?? "";
  return /^[A-Za-z0-9_-]{12,64}$/.test(value) ? `/admin/${value}` : "/admin/login";
};

export const ADMIN_LOGIN_PATH = resolveAdminLoginPath(import.meta.env.VITE_ADMIN_LOGIN_SLUG);
