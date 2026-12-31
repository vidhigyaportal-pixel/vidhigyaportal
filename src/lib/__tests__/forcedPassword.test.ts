import { describe, expect, it } from "vitest";
import type { User } from "@supabase/supabase-js";
import { needsPasswordChange } from "../forcedPassword";

const user = (app_metadata: Record<string, unknown>) => ({ app_metadata }) as unknown as User;

describe("needsPasswordChange", () => {
  it("is true only while the flag is set", () => {
    expect(needsPasswordChange(user({ must_change_password: true }), false)).toBe(true);
    expect(needsPasswordChange(user({}), false)).toBe(false);
    expect(needsPasswordChange(null, false)).toBe(false);
  });

  it("never interrupts a CBT kiosk session", () => {
    expect(needsPasswordChange(user({ must_change_password: true }), true)).toBe(false);
  });
});
