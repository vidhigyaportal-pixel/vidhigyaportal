// Cashfree webhook receiver (signature verified)
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { describeOrder, mapCashfreeStatus, recordPayment } from "../_shared/record-payment.ts";
import {
  cashfreeSignature,
  isUuid,
  paidAmountMatches,
  type PaidDetails,
  PAYABLE_BOOST_STATUSES,
  PAYABLE_ORDER_STATUSES,
  safeEqual,
  webhookTimestampFresh,
} from "../_shared/payment-rules.ts";
import { confirmBoostPayment, confirmOrderPayment } from "../_shared/confirm-payment.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SECRET = Deno.env.get("CASHFREE_SECRET_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const rawBody = await req.text();
  const signature = req.headers.get("x-webhook-signature") || "";
  const timestamp = req.headers.get("x-webhook-timestamp") || "";

  if (!signature || !timestamp) return new Response("Missing signature", { status: 400 });

  // Verify HMAC-SHA256(timestamp + rawBody, CASHFREE_SECRET_KEY), base64
  try {
    const expected = await cashfreeSignature(SECRET, timestamp, rawBody);
    if (!safeEqual(expected, signature)) {
      // Never log the expected value: it is a valid signature for this body.
      console.warn("Signature mismatch");
      return new Response("Bad signature", { status: 401 });
    }
  } catch (e) {
    console.error("sig verify error", e);
    return new Response("Signature error", { status: 401 });
  }

  // The timestamp is part of the signed string, so it is checked after the signature.
  if (!webhookTimestampFresh(timestamp)) {
    console.warn("Webhook timestamp outside the accepted window");
    return new Response("Stale timestamp", { status: 401 });
  }

  let payload: any;
  try { payload = JSON.parse(rawBody); } catch { return new Response("Bad JSON", { status: 400 }); }

  const type = payload?.type as string;
  const data = payload?.data || {};
  const cfOrder = data?.order || {};
  const cfPayment = data?.payment || {};
  const orderId: string | undefined = cfOrder?.order_id; // we set this to our public.orders.id
  const paymentId: string | undefined = cfPayment?.cf_payment_id?.toString();
  const paymentStatus: string | undefined = cfPayment?.payment_status; // SUCCESS / FAILED / USER_DROPPED / PENDING
  const isSuccess = type === "PAYMENT_SUCCESS_WEBHOOK" && paymentStatus === "SUCCESS";
  const paid: PaidDetails = {
    ...cfPayment,
    order_amount: cfOrder.order_amount,
    order_currency: cfOrder.order_currency,
    payment_offers: data.payment_offers,
  };

  if (!orderId) {
    console.warn("No order_id in webhook");
    return new Response("ok", { status: 200 });
  }

  // Ids that cannot be ours (such as dashboard test events) are acknowledged, so
  // that a lookup error below always means "try again".
  if (!isUuid(orderId.replace(/^boost_/, ""))) {
    console.warn("Unknown order_id in webhook");
    return new Response("ok", { status: 200 });
  }

  const admin = createClient(SUPABASE_URL, SERVICE_KEY);

  // Branch: BOOST registration payments use order_id prefix "boost_<uuid>"
  if (orderId.startsWith("boost_")) {
    const regId = orderId.slice("boost_".length);
    const { data: reg, error: regErr } = await admin
      .from("boost_registrations")
      .select("id, payment_status, full_name, amount")
      .eq("id", regId)
      .maybeSingle();
    if (regErr) {
      console.error("registration lookup failed", regErr);
      return new Response("lookup failed", { status: 500 });
    }
    if (!reg) {
      console.warn("BOOST registration not found", regId);
      return new Response("ok", { status: 200 });
    }
    const amountMismatch = isSuccess && !paidAmountMatches({ total: reg.amount }, paid);
    if (amountMismatch) console.error("Paid amount does not match", orderId);
    const boostLedgerOk = paymentId
      ? await recordPayment(admin, {
          orderRef: orderId,
          externalId: paymentId,
          studentName: reg.full_name,
          plan: "BOOST 2026 registration",
          amount: Number(cfPayment.payment_amount ?? reg.amount),
          currency: cfPayment.payment_currency ?? "INR",
          status: mapCashfreeStatus(paymentStatus),
          metadata: { type, order_id: orderId, payment_method: cfPayment.payment_group ?? null, amount_mismatch: amountMismatch },
        })
      : true;
    if (isSuccess && !amountMismatch && PAYABLE_BOOST_STATUSES.includes(reg.payment_status)) {
      try {
        await confirmBoostPayment(admin, reg.id, paymentId);
      } catch (e) {
        console.error("boost confirmation failed", e);
        return new Response("registration update failed", { status: 500 });
      }
    } else if ((type === "PAYMENT_FAILED_WEBHOOK" || type === "PAYMENT_USER_DROPPED_WEBHOOK") && reg.payment_status === "pending") {
      // One failed attempt does not close the order, so the coupon stays held.
      await admin.from("boost_registrations").update({
        payment_status: "failed",
        payment_ref: paymentId ?? null,
      }).eq("id", reg.id).eq("payment_status", "pending");
    }
    if (!boostLedgerOk) return new Response("ledger write failed", { status: 500 });
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  const { data: order, error: orderErr } = await admin
    .from("orders").select("id, user_id, total, currency, status").eq("id", orderId).maybeSingle();
  if (orderErr) {
    console.error("order lookup failed", orderErr);
    return new Response("lookup failed", { status: 500 });
  }
  if (!order) {
    console.warn("Order not found", orderId);
    return new Response("ok", { status: 200 });
  }

  // A mismatch is recorded and acknowledged, but does not confirm the order.
  const amountMismatch = isSuccess && !paidAmountMatches(order, paid);
  if (amountMismatch) console.error("Paid amount does not match", orderId);

  // Record in the payments ledger (Super Admin → Payments & Revenue).
  let ledgerOk = true;
  if (paymentId) {
    const { studentName, plan } = await describeOrder(admin, order.id, order.user_id);
    ledgerOk = await recordPayment(admin, {
      orderRef: order.id,
      externalId: paymentId,
      userId: order.user_id,
      studentName,
      plan,
      amount: Number(cfPayment.payment_amount ?? order.total),
      currency: cfPayment.payment_currency ?? order.currency,
      status: mapCashfreeStatus(paymentStatus),
      metadata: { type, order_id: orderId, payment_method: cfPayment.payment_group ?? null, amount_mismatch: amountMismatch },
    });
  }

  // Shared with the return page: whichever arrives first applies everything once.
  if (isSuccess && !amountMismatch && PAYABLE_ORDER_STATUSES.includes(order.status)) {
    try {
      await confirmOrderPayment(admin, order.id, paymentId);
    } catch (e) {
      console.error("order confirmation failed", e);
      return new Response("order update failed", { status: 500 });
    }
  } else if (type === "PAYMENT_FAILED_WEBHOOK" || type === "PAYMENT_USER_DROPPED_WEBHOOK") {
    if (order.status === "pending") {
      // The order stays payable at Cashfree, so its coupon stays held.
      await admin.from("orders").update({
        status: type === "PAYMENT_FAILED_WEBHOOK" ? "failed" : "cancelled",
      }).eq("id", order.id).eq("status", "pending");
    }
    // Flip enquiry to failed too (only if it isn't already paid).
    await admin.from("course_enquiries").update({
      payment_status: "failed",
      payment_id: paymentId ?? null,
    }).eq("payment_order_id", order.id).neq("payment_status", "paid");
  }

  // Ledger write failed: answer 500 so Cashfree retries (everything above is idempotent).
  if (!ledgerOk) return new Response("ledger write failed", { status: 500 });
  return new Response("ok", { status: 200, headers: corsHeaders });
});
