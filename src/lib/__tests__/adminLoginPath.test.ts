import { describe, expect, it } from "vitest";
import { resolveAdminLoginPath } from "../adminLoginPath";

describe("resolveAdminLoginPath", () => {
  it("uses a long slug under /admin", () => {
    expect(resolveAdminLoginPath(" staff-0123456789ab ")).toBe("/admin/staff-0123456789ab");
  });

  it.each([undefined, "", "login", "dashboard", "a/b/c/d/e/f/g", "has space here ok"])(
    "falls back to /admin/login for %j",
    (slug) => {
      expect(resolveAdminLoginPath(slug)).toBe("/admin/login");
    },
  );
});
