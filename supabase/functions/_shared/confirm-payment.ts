// Payment confirmation, used by both the webhook and the return page. The
// database function makes the changes once; only its winner sends the SMS.

// deno-lint-ignore no-explicit-any
type Admin = any;

/** True if this call confirmed the order. Throws if the database call fails. */
export async function confirmOrderPayment(admin: Admin, orderId: string, paymentId?: string | null): Promise<boolean> {
  const { data, error } = await admin.rpc("confirm_order_payment", {
    p_order_id: orderId,
    p_payment_id: paymentId ?? null,
  });
  if (error) throw error;
  if (data !== true) return false;
  await sendPaymentSms(admin, orderId);
  return true;
}

export async function confirmBoostPayment(admin: Admin, registrationId: string, paymentId?: string | null): Promise<boolean> {
  const { data, error } = await admin.rpc("confirm_boost_payment", {
    p_registration_id: registrationId,
    p_payment_id: paymentId ?? null,
  });
  if (error) throw error;
  return data === true;
}

/** Never throws: the payment is already confirmed. */
async function sendPaymentSms(admin: Admin, orderId: string): Promise<void> {
  try {
    const { data: order } = await admin.from("orders").select("user_id").eq("id", orderId).maybeSingle();
    const { data: profile } = await admin
      .from("profiles").select("full_name, phone_e164, phone").eq("user_id", order?.user_id).maybeSingle();
    const { data: items } = await admin.from("order_items").select("item_title").eq("order_id", orderId);
    const phone = profile?.phone_e164 || profile?.phone;
    const firstItem = (items || [])[0];
    if (!phone || !firstItem) return;
    const { error } = await admin.functions.invoke("prpsms-send-transactional", {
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
    if (error) console.error("payment SMS failed (non-fatal)", error);
  } catch (e) {
    console.error("payment SMS failed (non-fatal)", e);
  }
}
