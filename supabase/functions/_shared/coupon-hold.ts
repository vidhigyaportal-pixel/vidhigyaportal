// A coupon is held while its checkout can still be paid. The database
// (reserve_coupon) enforces the limits; this is the calling side.

// deno-lint-ignore no-explicit-any
type Admin = any;

/** Cashfree order_expiry_time for orders that carry a coupon. */
export const COUPON_ORDER_EXPIRY_MINUTES = 30;
/** Longer than the order, to allow for a late confirmation. */
export const COUPON_HOLD_MINUTES = 45;

/**
 * BOOST payment needs no login, so a hold is renewed only this soon after
 * registration: it cannot run past this plus COUPON_HOLD_MINUTES.
 */
export const BOOST_PAY_WINDOW_MINUTES = 60;

export function boostHoldRenewable(createdAt: string, now = Date.now()): boolean {
  return now - Date.parse(createdAt) <= BOOST_PAY_WINDOW_MINUTES * 60_000;
}

export function couponOrderExpiry(now = Date.now()): string {
  return new Date(now + COUPON_ORDER_EXPIRY_MINUTES * 60_000).toISOString();
}

export type ReserveArgs = {
  couponId: string;
  discount: number;
  orderId?: string;
  boostRegistrationId?: string;
  userId?: string | null;
  identifier?: string | null;
};

export type ReserveResult = { ok: boolean; held?: boolean; message?: string };

export async function reserveCoupon(admin: Admin, a: ReserveArgs): Promise<ReserveResult> {
  const { data, error } = await admin.rpc("reserve_coupon", {
    p_coupon_id: a.couponId,
    p_discount: a.discount,
    p_order_id: a.orderId ?? null,
    p_boost_registration_id: a.boostRegistrationId ?? null,
    p_user_id: a.userId ?? null,
    p_identifier: a.identifier ?? null,
    p_hold_minutes: COUPON_HOLD_MINUTES,
  });
  if (error || !data) {
    console.error("reserve_coupon failed", error);
    return { ok: false, message: "Could not apply coupon" };
  }
  return data as ReserveResult;
}

export async function releaseCoupon(admin: Admin, orderId: string): Promise<void> {
  await admin.from("coupon_redemptions").update({ status: "failed" }).eq("order_id", orderId).eq("status", "pending");
}

export type CashfreeApi = {
  baseUrl: string;
  headers: Record<string, string>;
  fetchImpl?: typeof fetch;
};

/** True only when Cashfree confirms the order can no longer be paid. */
export async function closeCashfreeOrder(orderId: string, cf: CashfreeApi): Promise<boolean> {
  const call = cf.fetchImpl ?? fetch;
  const url = `${cf.baseUrl}/orders/${orderId}`;
  try {
    let res = await call(url, { headers: cf.headers });
    if (!res.ok) return false;
    let order = await res.json();
    if (order.order_status === "ACTIVE") {
      res = await call(url, {
        method: "PATCH",
        headers: { ...cf.headers, "Content-Type": "application/json" },
        body: JSON.stringify({ order_status: "TERMINATED" }),
      });
      if (!res.ok) return false;
      order = await res.json();
    }
    return order.order_status === "TERMINATED" || order.order_status === "EXPIRED";
  } catch (e) {
    console.error("closeCashfreeOrder failed", e);
    return false;
  }
}

/**
 * Reserve for an order. If only the same user's earlier unpaid checkouts are in
 * the way, close them at Cashfree and try once more.
 */
export async function reserveForOrder(
  admin: Admin,
  cf: CashfreeApi,
  a: ReserveArgs & { orderId: string; userId: string },
): Promise<ReserveResult> {
  const first = await reserveCoupon(admin, a);
  if (first.ok || !first.held) return first;

  const { data: holds } = await admin.from("coupon_redemptions")
    .select("order_id").eq("coupon_id", a.couponId).eq("user_id", a.userId).eq("status", "pending");
  let released = 0;
  for (const { order_id } of holds || []) {
    if (!order_id || order_id === a.orderId) continue;
    const { data: order } = await admin.from("orders")
      .select("id, status, cf_payment_session_id").eq("id", order_id).eq("user_id", a.userId).maybeSingle();
    // No session yet means the order is still being created elsewhere: leave it.
    if (!order?.cf_payment_session_id || order.status === "paid") continue;
    if (!(await closeCashfreeOrder(order.id, cf))) continue;
    await releaseCoupon(admin, order.id);
    await admin.from("orders").update({ status: "cancelled" }).eq("id", order.id).in("status", ["pending", "failed"]);
    released++;
  }
  return released ? reserveCoupon(admin, a) : first;
}
