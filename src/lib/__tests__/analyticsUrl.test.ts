import { describe, expect, it } from "vitest";
import { analyticsUrl } from "../analyticsUrl";

const login = "/admin/staff-0123456789ab";

describe("analyticsUrl", () => {
  it("drops phone numbers, tokens and hashes", () => {
    expect(analyticsUrl("https://x.test/signup?phone=9000000000", login)).toBe("https://x.test/signup");
    expect(analyticsUrl("https://x.test/unsubscribe?token=abc#access_token=def", login)).toBe(
      "https://x.test/unsubscribe",
    );
  });

  it("keeps campaign parameters only", () => {
    expect(analyticsUrl("https://x.test/courses?utm_source=ig&phone=1&utm_campaign=clat", login)).toBe(
      "https://x.test/courses?utm_source=ig&utm_campaign=clat",
    );
  });

  it.each([login, `${login}/`])("hides the staff sign-in slug in %s", (path) => {
    expect(analyticsUrl(`https://x.test${path}`, login)).toBe("https://x.test/admin/login");
  });
});
