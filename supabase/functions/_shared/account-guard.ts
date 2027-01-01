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

export type CourseFacts = {
  id: string;
  centre_id: string | null;
  is_global: boolean | null;
  price?: number | string | null;
  mode?: string | null;
};

/**
 * Courses centre staff may give to a student on their own say: their own centre's,
 * and shared (global or unowned) ones that are not sold online, meaning free,
 * offline or residential. Mirrors public.centre_may_grant_course().
 */
export function centreMayGrantCourse(course: CourseFacts, staffCentreIds: string[]): boolean {
  if (course.centre_id !== null && staffCentreIds.includes(course.centre_id)) return true;
  if (!course.is_global && course.centre_id !== null) return false;
  if (Number(course.price ?? 0) <= 0) return true;
  return ["offline", "residential"].includes((course.mode ?? "").trim().toLowerCase());
}

/**
 * The requested courses the caller may not give. The course behind an assignable
 * batch and courses the student holds right now are always allowed.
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
    return !c || !centreMayGrantCourse(c, input.staffCentreIds);
  });
}
