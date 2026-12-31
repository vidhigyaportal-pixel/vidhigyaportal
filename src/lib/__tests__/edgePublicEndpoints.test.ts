import { describe, expect, it, vi } from "vitest";
import { isEmail, publicTemplateData, stripLinks } from "../../../supabase/functions/_shared/email-policy";
import { claimOtpAttempt, generateOtp, MAX_OTP_ATTEMPTS } from "../../../supabase/functions/_shared/otp";
import { clientIp, withinLimit } from "../../../supabase/functions/_shared/rate-limit";
import {
  cartQuantity,
  cashfreeSignature,
  enrollmentExpiry,
  PAYABLE_ORDER_STATUSES,
  safeEqual,
} from "../../../supabase/functions/_shared/payment-rules";

describe("payment rules", () => {
  it("never reopens a settled or fulfilled order", () => {
    for (const status of ["paid", "shipped", "delivered", "refunded"]) {
      expect(PAYABLE_ORDER_STATUSES).not.toContain(status);
    }
    expect(PAYABLE_ORDER_STATUSES).toContain("pending");
  });

  it("clamps cart quantities", () => {
    expect([cartQuantity(-5), cartQuantity(undefined), cartQuantity("x"), cartQuantity(2.9), cartQuantity(1e12)])
      .toEqual([1, 1, 1, 2, 100]);
  });

  it("expires access at the end of the course's last day", () => {
    expect(enrollmentExpiry("2027-05-31")).toBe("2027-05-31T23:59:59.000Z");
    expect(enrollmentExpiry(null)).toBeNull();
  });

  it("signs webhooks the way Cashfree does", async () => {
    const signature = await cashfreeSignature("test-secret", "1700000000", JSON.stringify({ a: 1 }));
    expect(signature).toBe("+kBagZBMSINkdGd+Jh/Sxa1sd5W+BgfhO/+oD2oYDfA=");
    expect(safeEqual(signature, signature)).toBe(true);
    expect(safeEqual(signature, signature.slice(0, -1))).toBe(false);
    expect(safeEqual(signature, "")).toBe(false);
  });
});

describe("OTP", () => {
  it("is always six digits", () => {
    for (let i = 0; i < 200; i++) expect(generateOtp()).toMatch(/^[1-9]\d{5}$/);
  });

  // A table with one row whose update only matches the expected attempt count.
  const fakeOtpTable = (row: { attempts: number }) => ({
    from: () => ({
      update: (patch: { attempts: number }) => {
        const wanted: Record<string, unknown> = {};
        const chain = {
          eq: (column: string, value: unknown) => {
            wanted[column] = value;
            return chain;
          },
          select: async () => {
            if (wanted.attempts !== row.attempts) return { data: [], error: null };
            row.attempts = patch.attempts;
            return { data: [{ id: "otp" }], error: null };
          },
        };
        return chain;
      },
    }),
  });

  it("lets only one of many parallel guesses use the same attempt", async () => {
    const row = { attempts: 0 };
    const db = fakeOtpTable(row);
    const results = await Promise.all(
      Array.from({ length: 50 }, () => claimOtpAttempt(db, { id: "otp", attempts: 0 })),
    );
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(row.attempts).toBe(1);
  });

  it("stops at the limit", async () => {
    const row = { attempts: MAX_OTP_ATTEMPTS };
    await expect(claimOtpAttempt(fakeOtpTable(row), { id: "otp", attempts: MAX_OTP_ATTEMPTS })).resolves.toBe(false);
  });
});

describe("rate limit", () => {
  it("takes the first forwarded address", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers())).toBeNull();
  });

  it("blocks only when the counter says so", async () => {
    const answer = (data: unknown, error: unknown = null) => ({ rpc: vi.fn().mockResolvedValue({ data, error }) });
    await expect(withinLimit(answer(false), "k", 1, 60)).resolves.toBe(false);
    await expect(withinLimit(answer(true), "k", 1, 60)).resolves.toBe(true);
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(withinLimit(answer(null, { message: "down" }), "k", 1, 60)).resolves.toBe(true);
    vi.restoreAllMocks();
  });
});

describe("public email", () => {
  it("accepts one plain address only", () => {
    expect(isEmail("a@b.com")).toBe(true);
    for (const bad of ["a@b.com,c@d.com", "a b@c.com", "<a@b.com>", "nope", 5]) expect(isEmail(bad)).toBe(false);
  });

  it("removes links but keeps ordinary text", () => {
    expect(stripLinks("Pay at https://evil.example/x now", 200)).toBe("Pay at [link removed] now");
    expect(stripLinks("visit evil-site.com/login", 200)).toBe("visit [link removed]");
    expect(stripLinks("I have a B.Com degree.", 200)).toBe("I have a B.Com degree.");
    expect(stripLinks("claim at t.me/fake or prize.ai today", 200)).toBe("claim at [link removed] or [link removed] today");
  });

  it("passes on only the template's fields, length limited", () => {
    const data = publicTemplateData({ name: "x".repeat(200), source: "bank", message: "hi", extra: "<b>" });
    expect(data).toEqual({ name: "x".repeat(60), source: undefined, message: "hi" });
    expect(publicTemplateData({ source: "contact" }).source).toBe("contact");
  });
});
