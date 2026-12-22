/**
 * Marks the current browser tab as a CBT kiosk session. Set by CbtLoginPage after a successful
 * roll-number login (`cbt-login`), cleared on sign-out. Kiosk students are ordinary student
 * accounts, so the email domain can't tell them apart.
 *
 * This is a UX flag only (skip single-device enforcement, send students to /cbt/submitted after a
 * test). It grants no access: every permission check is done by the database.
 */
const KEY = "vidhigya_cbt_kiosk";

export const markKioskSession = (): void => {
  try { sessionStorage.setItem(KEY, "1"); } catch { /* storage unavailable */ }
};

export const clearKioskSession = (): void => {
  try { sessionStorage.removeItem(KEY); } catch { /* storage unavailable */ }
};

export const isKioskSession = (): boolean => {
  try { return sessionStorage.getItem(KEY) === "1"; } catch { return false; }
};
