// Rules for which accounts a staff member may act on. Plain TypeScript (no Deno
// APIs) so it can be unit tested.

export type AccountFacts = {
  roles: string[];
  /** Centres this account is centre_staff at. */
  staffCentreIds: string[];
  /** profiles.centre_id */
  profileCentreId: string | null;
};

const STAFF_ROLES = ["super_admin", "admin", "center_admin", "teacher", "mentor"];

export function isStaffAccount(account: AccountFacts): boolean {
  return account.staffCentreIds.length > 0 || account.roles.some((r) => STAFF_ROLES.includes(r));
}

export type LoginCaller = {
  isSuper: boolean;
  /** admin or super_admin */
  isAdmin: boolean;
  /** Centres the caller is staff at. */
  centreIds: string[];
};

/**
 * May the caller set the password of an EXISTING account through the centre login
 * functions? Returns the reason when not. Without this, "reset a centre login" would
 * take over any account on the platform by email address.
 */
export function centreLoginError(
  caller: LoginCaller,
  target: AccountFacts,
  centreId: string,
  action: "create" | "reset_password",
): string | null {
  if (target.roles.includes("super_admin")) return "Super admin accounts cannot be managed here";
  if (target.roles.includes("admin") && !caller.isSuper) return "Only a super admin can manage an admin account";
  if (!caller.isAdmin) {
    if (!target.staffCentreIds.includes(centreId)) {
      return "That email belongs to an account that is not on your centre's staff. Ask HQ to add it.";
    }
    if (target.staffCentreIds.some((id) => id !== centreId && !caller.centreIds.includes(id))) {
      return "That person also works at another centre. Ask HQ to change their login.";
    }
    return null;
  }
  if (!caller.isSuper && action === "reset_password" && !target.staffCentreIds.length) {
    return "That email is not a centre login";
  }
  return null;
}

export type CourseFacts = { id: string; centre_id: string | null; is_global: boolean | null };

/**
 * Courses centre staff may not give to a student: another centre's (or HQ-only)
 * courses. Allowed: their own centre's, global and unowned ones (what the Students
 * screen offers), the course behind an assignable batch, and courses the student
 * already has.
 */
export function disallowedCourseIds(input: {
  requested: string[];
  courses: CourseFacts[];
  staffCentreIds: string[];
  batchCourseIds?: string[];
  currentCourseIds?: string[];
}): string[] {
  const byId = new Map(input.courses.map((c) => [c.id, c]));
  const granted = new Set([...(input.batchCourseIds ?? []), ...(input.currentCourseIds ?? [])]);
  return input.requested.filter((id) => {
    if (granted.has(id)) return false;
    const c = byId.get(id);
    if (!c) return true;
    return !(c.is_global || c.centre_id === null || input.staffCentreIds.includes(c.centre_id));
  });
}
