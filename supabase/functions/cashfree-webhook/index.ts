// Cashfree webhook receiver (signature verified)
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { describeOrder, mapCashfreeStatus, recordPayment } from "../_shared/record-payment.ts";
import {
  cashfreeSignature,
  enrollmentExpiry,
  PAYABLE_BOOST_STATUSES,
  PAYABLE_ORDER_STATUSES,
  safeEqual,
} from "../_shared/payment-rules.ts";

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

  let payload: any;
  try { payload = JSON.parse(rawBody); } catch { return new Response("Bad JSON", { status: 400 }); }

  const type = payload?.type as string;
  const data = payload?.data || {};
  const cfOrder = data?.order || {};
  const cfPayment = data?.payment || {};
  const orderId: string | undefined = cfOrder?.order_id; // we set this to our public.orders.id
  const paymentId: string | undefined = cfPayment?.cf_payment_id?.toString();
  const paymentStatus: string | undefined = cfPayment?.payment_status; // SUCCESS / FAILED / USER_DROPPED / PENDING

  if (!orderId) {
    console.warn("No order_id in webhook");
    return new Response("ok", { status: 200 });
  }

  const admin = createClient(SUPABASE_URL, SERVICE_KEY);


  // Branch: BOOST registration payments use order_id prefix "boost_<uuid>"
  if (orderId.startsWith("boost_")) {
    const regId = orderId.slice("boost_".length);
    const { data: reg } = await admin
      .from("boost_registrations")
      .select("id, payment_status, full_name, amount")
      .eq("id", regId)
      .maybeSingle();
    if (!reg) {
      console.warn("BOOST registration not found", regId);
      return new Response("ok", { status: 200 });
    }
    const boostLedgerOk = paymentId
      ? await recordPayment(admin, {
          orderRef: orderId,
          externalId: paymentId,
          studentName: reg.full_name,
          plan: "BOOST 2026 registration",
          amount: Number(cfPayment.payment_amount ?? reg.amount),
          currency: cfPayment.payment_currency ?? "INR",
          status: mapCashfreeStatus(paymentStatus),
          metadata: { type, order_id: orderId, payment_method: cfPayment.payment_group ?? null },
        })
      : true;
    if (type === "PAYMENT_SUCCESS_WEBHOOK" && paymentStatus === "SUCCESS" && PAYABLE_BOOST_STATUSES.includes(reg.payment_status)) {
      const { data: moved, error: moveErr } = await admin.from("boost_registrations").update({
        payment_status: "paid",
        status: "confirmed",
        payment_ref: paymentId ?? null,
        paid_at: new Date().toISOString(),
      }).eq("id", reg.id).in("payment_status", PAYABLE_BOOST_STATUSES).select("id");
      if (moveErr) return new Response("registration update failed", { status: 500 });
      if (moved?.length) {
        await admin.from("coupon_redemptions").update({ status: "confirmed" }).eq("boost_registration_id", reg.id);
      }
    } else if ((type === "PAYMENT_FAILED_WEBHOOK" || type === "PAYMENT_USER_DROPPED_WEBHOOK") && reg.payment_status === "pending") {
      await admin.from("boost_registrations").update({
        payment_status: "failed",
        payment_ref: paymentId ?? null,
      }).eq("id", reg.id).eq("payment_status", "pending");
      await admin.from("coupon_redemptions").update({ status: "failed" }).eq("boost_registration_id", reg.id).eq("status", "pending");
    }
    if (!boostLedgerOk) return new Response("ledger write failed", { status: 500 });
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  // Fetch order + items + user
  const { data: order } = await admin
    .from("orders").select("id, user_id, total, currency, status, resolved_centre_id, resolved_offering_id").eq("id", orderId).maybeSingle();
  if (!order) {
    console.warn("Order not found", orderId);
    return new Response("ok", { status: 200 });
  }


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
      metadata: { type, order_id: orderId, payment_method: cfPayment.payment_group ?? null },
    });
  }

  // Handle success. The update is conditional so a replayed event (or verify-order
  // running at the same time) cannot repeat it, or reopen a shipped/refunded order.
  let newlyPaid = false;
  if (type === "PAYMENT_SUCCESS_WEBHOOK" && paymentStatus === "SUCCESS" && PAYABLE_ORDER_STATUSES.includes(order.status)) {
    const { data: moved, error: moveErr } = await admin.from("orders")
      .update({ status: "paid" }).eq("id", order.id).in("status", PAYABLE_ORDER_STATUSES).select("id");
    if (moveErr) return new Response("order update failed", { status: 500 });
    newlyPaid = !!moved?.length;
  }
  if (newlyPaid) {
    await admin.from("coupon_redemptions").update({ status: "confirmed" }).eq("order_id", order.id);

    // Reflect on linked course enquiry, if any.
    await admin.from("course_enquiries").update({
      payment_status: "paid",
      payment_id: paymentId ?? null,
      paid_at: new Date().toISOString(),
      status: "converted",
    }).eq("payment_order_id", order.id);

    // For course / test_series items, create enrollments + notification
    const { data: items } = await admin
      .from("order_items").select("item_type, item_id, item_title").eq("order_id", order.id);

    for (const it of items || []) {
      if (it.item_type === "course") {
        // Course validity: access expires at course.end_date (if set).
        const { data: course } = await admin
          .from("courses").select("end_date").eq("id", it.item_id).maybeSingle();
        await admin.from("enrollments").upsert({
          user_id: order.user_id,
          course_id: it.item_id,
          is_active: true,
          expires_at: enrollmentExpiry(course?.end_date),
          last_accessed_at: new Date().toISOString(),
          centre_id: order.resolved_centre_id ?? null,
          offering_id: order.resolved_offering_id ?? null,
        }, { onConflict: "user_id,course_id" });
      }
      await admin.from("notifications").insert({
        user_id: order.user_id,
        title: "Payment successful",
        body: `Your payment for ${it.item_title} is confirmed.`,
        type: it.item_type === "course" ? "course" : "order",
        link: it.item_type === "course" ? "/my-courses" : "/orders",
      });
    }

    // Send PRPSMS payment confirmation SMS (non-fatal)
    try {
      const { data: profile } = await admin
        .from("profiles").select("full_name, phone_e164, phone").eq("user_id", order.user_id).maybeSingle();
      const phone = profile?.phone_e164 || profile?.phone;
      const firstItem = (items || [])[0];
      if (phone && firstItem) {
        await admin.functions.invoke("prpsms-send-transactional", {
          body: {
            to_phone: phone,
            template_name: "Payment Confirmation-1",
            vars: {
              name: profile?.full_name || "Student",
              test_date: firstItem.item_title || "your course",
              time_slot: "as scheduled",
            },
            purpose: "enrollment_confirmation",
          },
        });
      }
    } catch (smsErr) {
      console.error("PRPSMS SMS failed (non-fatal)", smsErr);
    }
  } else if (type === "PAYMENT_FAILED_WEBHOOK" || type === "PAYMENT_USER_DROPPED_WEBHOOK") {
    if (order.status === "pending") {
      await admin.from("orders").update({
        status: type === "PAYMENT_FAILED_WEBHOOK" ? "failed" : "cancelled",
      }).eq("id", order.id).eq("status", "pending");
      await admin.from("coupon_redemptions").update({ status: "failed" }).eq("order_id", order.id).eq("status", "pending");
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
