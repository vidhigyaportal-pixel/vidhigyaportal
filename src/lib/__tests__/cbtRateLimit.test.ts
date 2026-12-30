import { describe, expect, it } from "vitest";
import { loginLimitKeys, pastedRollCandidate } from "../../../supabase/functions/_shared/cbt-rate-limit";

const h = (init: Record<string, string> = {}) => new Headers(init);

describe("pastedRollCandidate", () => {
  it("recovers the roll when roll and password were pasted together", () => {
    expect(pastedRollCandidate("26115395602759", "95602759", 32)).toBe("261153");
  });
  it("ignores normal, short and alphanumeric rolls", () => {
    expect(pastedRollCandidate("93685", "95602759", 32)).toBeNull();
    expect(pastedRollCandidate("KOLH0001", "0001", 32)).toBeNull();
    expect(pastedRollCandidate("1234567", "567", 32)).toBeNull();
  });
  it("needs at least two characters of roll left, within the length limit", () => {
    expect(pastedRollCandidate("12345678", "2345678", 32)).toBeNull();
    expect(pastedRollCandidate("1".repeat(40) + "9999", "9999", 32)).toBeNull();
  });
});

describe("loginLimitKeys", () => {
  it("counts pasted guesses against the real roll, so each guess cannot get a new counter", () => {
    const a = loginLimitKeys(h(), "2611531111", "1111", 32);
    const b = loginLimitKeys(h(), "2611532222", "2222", 32);
    expect(a.rollKey).toBe("roll:261153");
    expect(b.rollKey).toBe(a.rollKey);
  });
  it("prefers the Cloudflare address, then the first forwarded one", () => {
    expect(loginLimitKeys(h({ "cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "9.9.9.9" }), "A1", "pass", 32).ipKey).toBe("ip:1.1.1.1");
    expect(loginLimitKeys(h({ "x-forwarded-for": "2.2.2.2, 10.0.0.1" }), "A1", "pass", 32).ipKey).toBe("ip:2.2.2.2");
  });
  it("skips the address limit when no address is known", () => {
    expect(loginLimitKeys(h(), "A1", "pass", 32).ipKey).toBeNull();
  });
});
