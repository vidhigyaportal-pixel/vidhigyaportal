import { describe, expect, it } from "vitest";
import { loginRedirect } from "../loginRedirect";

describe("loginRedirect", () => {
  it("prefers the redirect query parameter", () => {
    expect(loginRedirect("/test-series/a", { from: { pathname: "/profile" } })).toBe("/test-series/a");
  });

  it("falls back to the page the guard bounced from", () => {
    expect(loginRedirect(null, { from: { pathname: "/tests/a/instructions", search: "?x=1" } })).toBe("/tests/a/instructions?x=1");
  });

  it("ignores missing and off-site targets", () => {
    expect(loginRedirect(null, null)).toBeNull();
    expect(loginRedirect("https://example.com", null)).toBeNull();
    expect(loginRedirect("//example.com", null)).toBeNull();
    expect(loginRedirect("/\\example.com", null)).toBeNull();
    expect(loginRedirect("/\t/example.com", null)).toBeNull();
  });
});
