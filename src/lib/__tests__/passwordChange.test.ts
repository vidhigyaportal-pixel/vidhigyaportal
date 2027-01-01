import { describe, expect, it, vi } from "vitest";
import { finishForcedPasswordChange } from "../../../supabase/functions/_shared/password-change";

const wrongPassword = { message: "Invalid login credentials", code: "invalid_credentials" };
const flagged = { provider: "email", must_change_password: true };

const deps = (probe: { message: string; code?: string } | null) => ({
  signIn: vi.fn().mockResolvedValue({ error: probe }),
  save: vi.fn().mockResolvedValue({ error: null }),
});

describe("finishForcedPasswordChange", () => {
  it("saves a different password together with the cleared flag", async () => {
    const d = deps(wrongPassword);
    const result = await finishForcedPasswordChange("a-new-password", flagged, d);
    expect(result.status).toBe(200);
    expect(d.save).toHaveBeenCalledWith("a-new-password", { provider: "email", must_change_password: false });
  });

  it("refuses the password the account already has", async () => {
    for (const probe of [null, { message: "Email not confirmed", code: "email_not_confirmed" }]) {
      const d = deps(probe);
      const result = await finishForcedPasswordChange("temporary-pass", flagged, d);
      expect(result.status).toBe(400);
      expect(d.save).not.toHaveBeenCalled();
    }
  });

  it("refuses a missing or short password", async () => {
    for (const password of [undefined, "", "short", 12345678]) {
      const d = deps(wrongPassword);
      expect((await finishForcedPasswordChange(password, flagged, d)).status).toBe(400);
      expect(d.save).not.toHaveBeenCalled();
    }
  });

  it("changes nothing when the current password cannot be checked", async () => {
    const d = deps({ message: "Request rate limit reached", code: "over_request_rate_limit" });
    expect((await finishForcedPasswordChange("a-new-password", flagged, d)).status).toBe(503);
    expect(d.save).not.toHaveBeenCalled();
  });

  it("does nothing for an account without the flag", async () => {
    const d = deps(wrongPassword);
    const result = await finishForcedPasswordChange(undefined, { provider: "email" }, d);
    expect(result.status).toBe(200);
    expect(d.signIn).not.toHaveBeenCalled();
    expect(d.save).not.toHaveBeenCalled();
  });

  it("reports why a password was rejected", async () => {
    const d = deps(wrongPassword);
    d.save.mockResolvedValue({ error: { message: "Password is too common" } });
    const result = await finishForcedPasswordChange("password123", flagged, d);
    expect(result).toEqual({ status: 400, body: { error: "Password is too common" } });
  });
});
