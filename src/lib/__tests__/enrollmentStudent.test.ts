import { describe, expect, it, vi } from "vitest";
import { findImportStudent } from "../../../supabase/functions/_shared/enrollment-student";

const found = (...ids: string[]) => ({ data: ids.map((user_id) => ({ user_id })), error: null });
const lookups = (profiles = found(), byEmail: string | null = null) => ({
  profiles: vi.fn().mockResolvedValue(profiles),
  userIdByEmail: vi.fn().mockResolvedValue(byEmail),
});
const row = (over: Partial<{ roll: string; phone: string; email: string }>) => ({
  roll: null, phone: null, email: null, ...over,
});

describe("findImportStudent", () => {
  it("returns the account id for a roll number", async () => {
    const l = lookups(found("user-1"));
    await expect(findImportStudent(row({ roll: "R1", phone: "9876543210" }), l)).resolves.toBe("user-1");
    expect(l.profiles).toHaveBeenCalledWith("roll_number", "R1");
  });

  it("does not try the phone when a roll number was given", async () => {
    const l = lookups(found());
    await expect(findImportStudent(row({ roll: "R1", phone: "9876543210" }), l)).rejects.toThrow(/No user matches/);
    expect(l.profiles).toHaveBeenCalledTimes(1);
  });

  it("refuses a phone shared by several students", async () => {
    const l = lookups(found("a", "b"), "c");
    await expect(findImportStudent(row({ phone: "9876543210", email: "x@t.test" }), l)).rejects.toThrow(/Several students/);
  });

  it("reports a failed lookup instead of carrying on", async () => {
    const l = lookups({ data: null, error: { message: "timeout" } } as never, "c");
    await expect(findImportStudent(row({ roll: "R1", email: "x@t.test" }), l)).rejects.toThrow(/timeout/);
    expect(l.userIdByEmail).not.toHaveBeenCalled();
  });

  it("falls back to the email address", async () => {
    await expect(findImportStudent(row({ email: "x@t.test" }), lookups(found(), "e"))).resolves.toBe("e");
  });
});
