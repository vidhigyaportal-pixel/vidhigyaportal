import type { User } from "@supabase/supabase-js";

/**
 * Accounts created by staff carry `app_metadata.must_change_password` until the
 * owner picks their own password. A CBT kiosk session is exempt so that the flag
 * never interrupts an exam.
 */
export const needsPasswordChange = (user: User | null | undefined, isKiosk: boolean): boolean =>
  !isKiosk && user?.app_metadata?.must_change_password === true;
