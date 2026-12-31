// Database-backed permission checks for edge functions, run with the service-role
// client. Every check fails closed. No Deno or URL imports, so it is unit testable.
import type { AccountFacts } from "./account-guard.ts";

// Any supabase-js client; kept loose so the functions' differing client versions fit.
// deno-lint-ignore no-explicit-any
type Db = any;

/**
 * has_permission() from the database. Pass centreId for centre staff. Leave it out
 * ONLY for callers already known to be admin/super_admin: without a centre the SQL
 * function does not check that the caller belongs to the admin portal.
 */
export async function hasPermission(
  db: Db,
  userId: string,
  module: string,
  action: "view" | "create" | "edit" | "delete",
  centreId: string | null = null,
): Promise<boolean> {
  const { data, error } = await db.rpc("has_permission", {
    _user_id: userId,
    _module: module,
    _action: action,
    _centre_id: centreId,
  });
  if (error) {
    console.error("has_permission failed", error.message);
    return false;
  }
  return data === true;
}

export async function isSuspended(db: Db, userId: string): Promise<boolean> {
  const { data, error } = await db.rpc("is_centre_suspended_for_user", { _user_id: userId });
  if (error) {
    console.error("is_centre_suspended_for_user failed", error.message);
    return true;
  }
  return data === true;
}

/** Roles, staffed centres and profile centre of one account. Throws if unreadable. */
export async function loadAccount(db: Db, userId: string): Promise<AccountFacts> {
  const [roles, staff, profile] = await Promise.all([
    db.from("user_roles").select("role").eq("user_id", userId),
    db.from("centre_staff").select("centre_id").eq("user_id", userId),
    db.from("profiles").select("centre_id").eq("user_id", userId).maybeSingle(),
  ]);
  const error = roles.error ?? staff.error ?? profile.error;
  if (error) throw new Error("Could not verify the account");
  return {
    roles: (roles.data ?? []).map((r: { role: string }) => r.role),
    staffCentreIds: (staff.data ?? []).map((s: { centre_id: string }) => s.centre_id),
    profileCentreId: profile.data?.centre_id ?? null,
  };
}

export async function roleHasScope(db: Db, roleId: string, scope: "admin" | "centre"): Promise<boolean> {
  const { data, error } = await db.from("roles").select("id").eq("id", roleId).eq("scope", scope).maybeSingle();
  return !error && !!data;
}
