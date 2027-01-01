import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  isUuid,
  paidAmountMatches,
  WEBHOOK_MAX_AGE_MS,
  WEBHOOK_MAX_AHEAD_MS,
  webhookTimestampFresh,
} from "../../../supabase/functions/_shared/payment-rules";
import { confirmBoostPayment, confirmOrderPayment } from "../../../supabase/functions/_shared/confirm-payment";
import {
  BOOST_PAY_WINDOW_MINUTES,
  boostHoldRenewable,
  closeCashfreeOrder,
  COUPON_HOLD_MINUTES,
  COUPON_ORDER_EXPIRY_MINUTES,
  reserveForOrder,
} from "../../../supabase/functions/_shared/coupon-hold";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("webhook timestamp", () => {
  const now = 1_800_000_000_000;

  it("accepts recent timestamps in milliseconds or seconds", () => {
    expect(webhookTimestampFresh(String(now), now)).toBe(true);
    expect(webhookTimestampFresh(String(now / 1000), now)).toBe(true);
    expect(webhookTimestampFresh(String(now - WEBHOOK_MAX_AGE_MS), now)).toBe(true);
  });

  it("accepts a redelivery days later with its original timestamp", () => {
    expect(webhookTimestampFresh(String(now - 2 * 24 * 60 * 60 * 1000), now)).toBe(true);
  });

  it("rejects old, future and malformed ones", () => {
    expect(webhookTimestampFresh(String(now - WEBHOOK_MAX_AGE_MS - 1), now)).toBe(false);
    expect(webhookTimestampFresh(String(now + WEBHOOK_MAX_AHEAD_MS + 1), now)).toBe(false);
    for (const bad of ["", "abc", "-1", "1.8e12"]) expect(webhookTimestampFresh(bad, now)).toBe(false);
  });
});

describe("order ids", () => {
  it("recognises only UUIDs as ours", () => {
    expect(isUuid("3f2b8c1e-9a4d-4e77-b2a1-0c5d6e7f8a90")).toBe(true);
    for (const other of ["order_OFR_2", "", "boost_3f2b8c1e-9a4d-4e77-b2a1-0c5d6e7f8a90"]) expect(isUuid(other)).toBe(false);
  });
});

describe("paid amount", () => {
  const order = { total: "499.50", currency: "INR" };
  const paid = { order_amount: 499.5, order_currency: "INR", payment_amount: 499.5, payment_currency: "INR" };

  it("accepts the full amount, with or without a customer-borne fee", () => {
    expect(paidAmountMatches(order, paid)).toBe(true);
    expect(paidAmountMatches(order, { ...paid, payment_amount: 511.29 })).toBe(true);
  });

  it("counts a gateway offer towards the total", () => {
    const offers = [{ offer_redemption: { discount_amount: 100 } }];
    expect(paidAmountMatches(order, { ...paid, payment_amount: 399.5, payment_offers: offers })).toBe(true);
  });

  it("rejects a short payment, a different order amount or currency, and a missing amount", () => {
    expect(paidAmountMatches(order, { ...paid, payment_amount: 499.49 })).toBe(false);
    expect(paidAmountMatches(order, { ...paid, order_amount: 1, payment_amount: 1 })).toBe(false);
    expect(paidAmountMatches(order, { ...paid, payment_currency: "USD" })).toBe(false);
    expect(paidAmountMatches(order, { ...paid, payment_amount: undefined })).toBe(false);
  });
});

describe("payment confirmation", () => {
  // The database function answers true to the first caller only.
  const fakeDb = () => {
    let paid = false;
    const invoke = vi.fn().mockResolvedValue({ error: null });
    const rows: Record<string, unknown> = {
      orders: { user_id: "u1" },
      profiles: { full_name: "Stu", phone_e164: "+919000000001" },
      order_items: [{ item_title: "CLAT" }],
    };
    const from = (table: string) => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: async () => ({ data: rows[table] }),
        then: (done: (v: unknown) => unknown) => done({ data: rows[table] }),
      };
      return chain;
    };
    const rpc = vi.fn(async () => {
      const first = !paid;
      paid = true;
      return { data: first, error: null };
    });
    return { from, rpc, functions: { invoke } };
  };

  it("sends one SMS whichever path arrives first, even when both run together", async () => {
    const db = fakeDb();
    const results = await Promise.all([confirmOrderPayment(db, "o1", "p1"), confirmOrderPayment(db, "o1", "p1")]);
    expect(results.sort()).toEqual([false, true]);
    expect(db.functions.invoke).toHaveBeenCalledTimes(1);
    expect(db.functions.invoke.mock.calls[0][1].body).toMatchObject({
      to_phone: "+919000000001",
      template_name: "Payment Confirmation-1",
      vars: { name: "Stu", test_date: "CLAT" },
    });
    expect(db.rpc).toHaveBeenCalledWith("confirm_order_payment", { p_order_id: "o1", p_payment_id: "p1" });
  });

  it("stays confirmed when the SMS fails", async () => {
    const db = fakeDb();
    db.functions.invoke.mockRejectedValue(new Error("sms down"));
    await expect(confirmOrderPayment(db, "o1")).resolves.toBe(true);
  });

  it("raises a database error so the caller can retry, and sends nothing", async () => {
    const db = fakeDb();
    db.rpc.mockResolvedValue({ data: null, error: new Error("down") } as never);
    await expect(confirmOrderPayment(db, "o1")).rejects.toThrow("down");
    await expect(confirmBoostPayment(db, "r1")).rejects.toThrow("down");
    expect(db.functions.invoke).not.toHaveBeenCalled();
  });
});

describe("coupon holds", () => {
  const cashfree = (...replies: Array<{ order_status: string } | number>) => {
    const fetchImpl = vi.fn();
    for (const r of replies) {
      fetchImpl.mockResolvedValueOnce(
        typeof r === "number" ? new Response("{}", { status: r }) : new Response(JSON.stringify(r)),
      );
    }
    return { baseUrl: "https://cf.test/pg", headers: {}, fetchImpl };
  };

  it("renews a BOOST hold only soon after registration", () => {
    const created = "2027-01-01T10:00:00Z";
    const after = (minutes: number) => Date.parse(created) + minutes * 60_000;
    expect(boostHoldRenewable(created, after(BOOST_PAY_WINDOW_MINUTES))).toBe(true);
    expect(boostHoldRenewable(created, after(BOOST_PAY_WINDOW_MINUTES + 1))).toBe(false);
  });

  it("keeps the order shorter than the hold", () => {
    expect(COUPON_ORDER_EXPIRY_MINUTES).toBeLessThan(COUPON_HOLD_MINUTES);
  });

  it("treats an order as closed only when Cashfree says so", async () => {
    await expect(closeCashfreeOrder("o", cashfree({ order_status: "EXPIRED" }))).resolves.toBe(true);
    await expect(closeCashfreeOrder("o", cashfree({ order_status: "ACTIVE" }, { order_status: "TERMINATED" }))).resolves.toBe(true);
    await expect(closeCashfreeOrder("o", cashfree({ order_status: "ACTIVE" }, { order_status: "TERMINATION_REQUESTED" }))).resolves.toBe(false);
    await expect(closeCashfreeOrder("o", cashfree({ order_status: "PAID" }))).resolves.toBe(false);
    await expect(closeCashfreeOrder("o", cashfree(404))).resolves.toBe(false);
  });

  // One earlier pending order holds a single-use coupon.
  const fakeDb = (earlier: { status: string; cf_payment_session_id: string | null }) => {
    const state = { held: true };
    const writes: Array<[string, unknown]> = [];
    const from = (table: string) => {
      let patch: unknown;
      const chain = {
        select: () => chain,
        eq: () => chain,
        in: () => chain,
        update: (p: unknown) => {
          patch = p;
          return chain;
        },
        maybeSingle: async () => ({ data: { id: "old", ...earlier } }),
        then: (done: (v: unknown) => unknown) => {
          if (!patch) return done({ data: [{ order_id: "old" }, { order_id: "new" }] });
          writes.push([table, patch]);
          if (table === "coupon_redemptions") state.held = false;
          return done({ error: null });
        },
      };
      return chain;
    };
    const rpc = vi.fn(async () => ({
      data: state.held ? { ok: false, held: true, message: "in use" } : { ok: true },
      error: null,
    }));
    return { from, rpc, writes };
  };
  const args = { couponId: "c", discount: 10, orderId: "new", userId: "u1" };

  it("closes the user's earlier checkout and retries", async () => {
    const db = fakeDb({ status: "pending", cf_payment_session_id: "s" });
    const cf = cashfree({ order_status: "ACTIVE" }, { order_status: "TERMINATED" });
    await expect(reserveForOrder(db, cf, args)).resolves.toEqual({ ok: true });
    expect(db.writes).toEqual([["coupon_redemptions", { status: "failed" }], ["orders", { status: "cancelled" }]]);
    expect(cf.fetchImpl.mock.calls.map(([url]) => url)).toEqual(["https://cf.test/pg/orders/old", "https://cf.test/pg/orders/old"]);
  });

  it("refuses while the earlier order could still be paid", async () => {
    const db = fakeDb({ status: "pending", cf_payment_session_id: "s" });
    const cf = cashfree({ order_status: "ACTIVE" }, 400);
    await expect(reserveForOrder(db, cf, args)).resolves.toMatchObject({ ok: false, message: "in use" });
    expect(db.writes).toEqual([]);
  });

  it("leaves an order that is still being created", async () => {
    const db = fakeDb({ status: "pending", cf_payment_session_id: null });
    const cf = cashfree();
    await expect(reserveForOrder(db, cf, args)).resolves.toMatchObject({ ok: false });
    expect(cf.fetchImpl).not.toHaveBeenCalled();
  });

  it("refuses without touching anything when the coupon is used up", async () => {
    const db = fakeDb({ status: "pending", cf_payment_session_id: "s" });
    db.rpc.mockResolvedValue({ data: { ok: false, held: false, message: "used" }, error: null } as never);
    const cf = cashfree();
    await expect(reserveForOrder(db, cf, args)).resolves.toMatchObject({ ok: false, message: "used" });
    expect(cf.fetchImpl).not.toHaveBeenCalled();
  });
});
