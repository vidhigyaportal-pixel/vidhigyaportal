import { describe, expect, it, vi } from "vitest";
import {
  centreLoginError,
  centreMayGrantCourse,
  disallowedCourseIds,
  isStaffAccount,
  type AccountFacts,
  type LoginCaller,
} from "../../../supabase/functions/_shared/account-guard";
import { hasPermission, isSuspended, loadAccount } from "../../../supabase/functions/_shared/permissions";

const account = (over: Partial<AccountFacts> = {}): AccountFacts => ({
  roles: ["student"],
  staffCentreIds: [],
  profileCentreId: null,
  ...over,
});
const superAdmin: LoginCaller = { isSuper: true, isAdmin: true, centreIds: [] };
const admin: LoginCaller = { isSuper: false, isAdmin: true, centreIds: [] };
const centreAdmin: LoginCaller = { isSuper: false, isAdmin: false, centreIds: ["c1"] };

describe("isStaffAccount", () => {
  it("counts every staff role and any centre_staff row", () => {
    for (const role of ["super_admin", "admin", "center_admin", "teacher", "mentor"]) {
      expect(isStaffAccount(account({ roles: [role] }))).toBe(true);
    }
    expect(isStaffAccount(account({ roles: [], staffCentreIds: ["c1"] }))).toBe(true);
    expect(isStaffAccount(account())).toBe(false);
  });
});

describe("centreLoginError", () => {
  it("never lets anyone set a super admin's password", () => {
    const target = account({ roles: ["super_admin"] });
    for (const caller of [superAdmin, admin, centreAdmin]) {
      expect(centreLoginError(caller, target, "c1", "reset_password")).toMatch(/Super admin/);
    }
  });

  it("lets only a super admin manage an admin account", () => {
    const target = account({ roles: ["admin"], staffCentreIds: ["c1"] });
    expect(centreLoginError(admin, target, "c1", "create")).toMatch(/super admin/);
    expect(centreLoginError(centreAdmin, target, "c1", "create")).toMatch(/super admin/);
    expect(centreLoginError(superAdmin, target, "c1", "reset_password")).toBeNull();
  });

  it("stops a centre admin taking over an account that is not their centre's staff", () => {
    expect(centreLoginError(centreAdmin, account(), "c1", "create")).not.toBeNull();
    expect(centreLoginError(centreAdmin, account({ staffCentreIds: ["c2"] }), "c1", "reset_password")).not.toBeNull();
  });

  it("stops a centre admin resetting someone who also works at a centre they do not", () => {
    const shared = account({ staffCentreIds: ["c1", "c2"] });
    expect(centreLoginError(centreAdmin, shared, "c1", "reset_password")).toMatch(/another centre/);
    expect(centreLoginError({ ...centreAdmin, centreIds: ["c1", "c2"] }, shared, "c1", "reset_password")).toBeNull();
  });

  it("allows the normal cases", () => {
    expect(centreLoginError(centreAdmin, account({ staffCentreIds: ["c1"] }), "c1", "reset_password")).toBeNull();
    expect(centreLoginError(admin, account(), "c1", "create")).toBeNull();
    expect(centreLoginError(admin, account({ staffCentreIds: ["c2"] }), "c1", "reset_password")).toBeNull();
  });

  it("keeps a plain admin's reset to centre logins", () => {
    expect(centreLoginError(admin, account(), "c1", "reset_password")).toMatch(/not a centre login/);
  });
});

describe("disallowedCourseIds", () => {
  const courses = [
    { id: "own", centre_id: "c1", is_global: false },
    { id: "global", centre_id: "c2", is_global: true },
    { id: "unowned", centre_id: null, is_global: false },
    { id: "foreign", centre_id: "c2", is_global: false },
  ];
  const run = (requested: string[], extra = {}) =>
    disallowedCourseIds({ requested, courses, staffCentreIds: ["c1"], ...extra });

  it("refuses another centre's course and unknown ids", () => {
    expect(run(["own", "global", "unowned", "foreign", "ghost"])).toEqual(["foreign", "ghost"]);
  });
  it("keeps courses the student already has or gets through a batch", () => {
    expect(run(["foreign"], { currentCourseIds: ["foreign"] })).toEqual([]);
    expect(run(["foreign"], { batchCourseIds: ["foreign"] })).toEqual([]);
  });
});

describe("centreMayGrantCourse", () => {
  const shared = { id: "s", centre_id: null, is_global: true, price: 5000 };

  it("keeps paid online HQ courses for HQ", () => {
    for (const mode of [null, "", "Online", "Hybrid"]) {
      expect(centreMayGrantCourse({ ...shared, mode }, ["c1"])).toBe(false);
    }
    expect(centreMayGrantCourse({ id: "h", centre_id: "hq", is_global: true, price: 1, mode: null }, ["c1"])).toBe(false);
  });
  it("allows free, offline and residential shared courses", () => {
    expect(centreMayGrantCourse({ ...shared, price: 0 }, ["c1"])).toBe(true);
    expect(centreMayGrantCourse({ ...shared, price: null }, ["c1"])).toBe(true);
    expect(centreMayGrantCourse({ ...shared, mode: "Offline" }, ["c1"])).toBe(true);
    expect(centreMayGrantCourse({ ...shared, mode: "residential" }, ["c1"])).toBe(true);
  });
  it("allows a centre's own course at any price, and no other centre's", () => {
    expect(centreMayGrantCourse({ id: "o", centre_id: "c1", is_global: false, price: 900 }, ["c1"])).toBe(true);
    expect(centreMayGrantCourse({ id: "f", centre_id: "c2", is_global: false, price: 0 }, ["c1"])).toBe(false);
  });
});

describe("permission helpers", () => {
  it("passes the centre to has_permission and fails closed", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    await expect(hasPermission({ rpc }, "u", "students", "edit", "c1")).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith("has_permission", {
      _user_id: "u", _module: "students", _action: "edit", _centre_id: "c1",
    });

    vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = { rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "down" } }) };
    await expect(hasPermission(broken, "u", "students", "edit")).resolves.toBe(false);
    await expect(isSuspended(broken, "u")).resolves.toBe(true);
    vi.restoreAllMocks();
  });

  it("refuses to guess about an account it cannot read", async () => {
    const result = { data: null, error: { message: "down" } };
    const chain = {
      select: () => chain,
      eq: () => chain,
      maybeSingle: () => Promise.resolve(result),
      then: (resolve: (v: typeof result) => unknown) => resolve(result),
    };
    await expect(loadAccount({ from: () => chain }, "u")).rejects.toThrow(/verify/);
  });
});
