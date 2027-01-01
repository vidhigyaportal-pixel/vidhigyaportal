// Verify a BOOST registration payment by polling latest status (no auth)
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { mapCashfreeStatus, recordPayment } from "../_shared/record-payment.ts";
import { paidAmountMatches, PAYABLE_BOOST_STATUSES } from "../_shared/payment-rules.ts";
import { confirmBoostPayment } from "../_shared/confirm-payment.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const APP_ID = Deno.env.get("CASHFREE_APP_ID")!;
const SECRET = Deno.env.get("CASHFREE_SECRET_KEY")!;
const ENV = (Deno.env.get("CASHFREE_ENV") || "sandbox").toLowerCase();
const CF_BASE = ENV === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";
const CF_API_VERSION = "2025-01-01";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { registration_id } = await req.json();
    if (!registration_id) return json({ error: "registration_id required" }, 400);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: reg } = await admin
      .from("boost_registrations")
      .select("id, admit_card_number, payment_status, cf_order_id, amount")
      .eq("id", registration_id)
      .maybeSingle();
    if (!reg) return json({ error: "Registration not found" }, 404);

    // If already marked paid, return.
    if (reg.payment_status === "paid") {
      return json({ status: "paid", admit_card_number: reg.admit_card_number, amount: reg.amount });
    }

    // Ask Cashfree for the latest order status
    const cfOrderId = reg.cf_order_id || `boost_${reg.id}`;
    const cfRes = await fetch(`${CF_BASE}/orders/${cfOrderId}`, {
      headers: {
        "x-api-version": CF_API_VERSION,
        "x-client-id": APP_ID,
        "x-client-secret": SECRET,
      },
    });
    const cf = await cfRes.json();
    const cfStatus: string = cf?.order_status || "";

    // Safety net if the webhook was missed: record each payment attempt in the ledger.
    let paymentId: string | null = null;
    try {
      const pr = await fetch(`${CF_BASE}/orders/${cfOrderId}/payments`, {
        headers: { "x-api-version": CF_API_VERSION, "x-client-id": APP_ID, "x-client-secret": SECRET },
      });
      const attempts = await pr.json();
      if (Array.isArray(attempts)) {
        paymentId = attempts.find((p) => p.payment_status === "SUCCESS")?.cf_payment_id?.toString() ?? null;
        const { data: full } = await admin.from("boost_registrations").select("full_name").eq("id", reg.id).maybeSingle();
        for (const p of attempts) {
          await recordPayment(admin, {
            orderRef: cfOrderId,
            externalId: p.cf_payment_id?.toString(),
            studentName: full?.full_name ?? null,
            plan: "BOOST 2026 registration",
            amount: Number(p.payment_amount ?? reg.amount),
            currency: p.payment_currency ?? "INR",
            status: mapCashfreeStatus(p.payment_status),
            metadata: {
              source: "verify",
              order_id: cfOrderId,
              payment_method: p.payment_group ?? null,
              amount_mismatch: p.payment_status === "SUCCESS" && !paidAmountMatches({ total: reg.amount }, p),
            },
          });
        }
      }
    } catch (e) {
      console.error("boost ledger sync failed (non-fatal)", e);
    }

    let newStatus = reg.payment_status;
    if (cfStatus === "PAID") {
      // A PAID order is paid in full; check it was created for the amount due.
      if (paidAmountMatches({ total: reg.amount }, { ...cf, payment_amount: cf.order_amount })) newStatus = "paid";
      else console.error("Paid amount does not match", cfOrderId);
    } else if (cfStatus === "EXPIRED" || cfStatus === "TERMINATED") newStatus = "failed";

    if (PAYABLE_BOOST_STATUSES.includes(reg.payment_status)) {
      if (newStatus === "paid") {
        await confirmBoostPayment(admin, reg.id, paymentId);
      } else if (newStatus === "failed") {
        // The order can no longer be paid: drop the coupon hold.
        const { error: failErr } = await admin.from("boost_registrations")
          .update({ payment_status: "failed" }).eq("id", reg.id).eq("payment_status", "pending");
        if (failErr) throw failErr;
        if (cfStatus === "EXPIRED" || cfStatus === "TERMINATED") {
          await admin.from("coupon_redemptions").update({ status: "failed" }).eq("boost_registration_id", reg.id).eq("status", "pending");
        }
      }
    }

    return json({
      status: newStatus,
      cf_status: cfStatus,
      admit_card_number: reg.admit_card_number,
      amount: reg.amount,
    });
  } catch (e) {
    console.error(e);
    return json({ error: "Could not verify payment" }, 500);
  }
});

function json(b: unknown, status = 200) {
  return new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
