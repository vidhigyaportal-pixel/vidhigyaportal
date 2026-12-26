import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { sendSms, renderTemplate, toDestNumber, toE164, sha256Hex } from "../_shared/saakshi-sms.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const PURPOSES = ["signup", "login", "password_reset", "sensitive_action"] as const;
type Purpose = typeof PURPOSES[number];

// Fills the "for {#var#}" slot of the OTP template.
const OTP_PURPOSE_LABEL: Record<Purpose, string> = {
  signup: "Vidhigya sign-up.",
  login: "Vidhigya login.",
  password_reset: "password reset.",
  sensitive_action: "verification.",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { phone, purpose } = body as { phone?: string; purpose?: Purpose };
    if (!phone || typeof phone !== "string" || !PURPOSES.includes(purpose as Purpose)) {
      return new Response(JSON.stringify({ error: "Invalid input. Required: phone, purpose" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    let e164: string, dest: string;
    try {
      e164 = toE164(phone);
      dest = toDestNumber(phone);
    } catch (err) {
      return new Response(JSON.stringify({ error: (err as Error).message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Rate limit: max 5 OTPs per phone per hour.
    const oneHourAgo = new Date(Date.now() - 60 * 60_000).toISOString();
    const { count: recentCount } = await supabase
      .from("phone_otps")
      .select("id", { count: "exact", head: true })
      .eq("phone", e164)
      .gte("created_at", oneHourAgo);
    if ((recentCount ?? 0) >= 5) {
      return new Response(JSON.stringify({ error: "Too many OTP requests. Please try again later." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Generate a 6-digit OTP and fill Vidhigya's DLT-approved OTP template
    // (sender VDHGYA, DLT template id 1407167575463315311):
    //   "Hello, {#var#} is your One Time Password(OTP) for {#var#} This OTP is valid till {#var#}. -Vidhigya"
    // The fixed text must match the approved template exactly, or the SMS is blocked.
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAtDate = new Date(Date.now() + 10 * 60_000);
    const validTill = expiresAtDate.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true,
    }).toUpperCase() + " IST";
    const rendered = renderTemplate("OTP", { otp, purpose: OTP_PURPOSE_LABEL[purpose as Purpose], valid_till: validTill });

    const sendResult = await sendSms({ to: dest, body: rendered });

    if (!sendResult.ok) {
      await supabase.from("sms_send_log").insert({
        to_phone: e164,
        template_name: "OTP",
        vars: { otp: "******" },
        rendered_body: rendered,
        purpose: `otp:${purpose}`,
        provider_msg_id: null,
        status: "failed",
        error_code: null,
        error_message: sendResult.error ?? sendResult.raw ?? "unknown",
      });
      return new Response(JSON.stringify({ error: "Failed to send OTP. Please try again." }), { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const otpHash = await sha256Hex(`${e164}:${purpose}:${otp}`);
    const expiresAt = expiresAtDate.toISOString();
    const ip = req.headers.get("x-forwarded-for") || null;

    await supabase.from("phone_otps").insert({
      phone: e164, otp_hash: otpHash, purpose, expires_at: expiresAt, ip,
    });

    await supabase.from("sms_send_log").insert({
      to_phone: e164,
      template_name: "OTP",
      vars: { otp: "******" },
      rendered_body: rendered,
      purpose: `otp:${purpose}`,
      provider_msg_id: sendResult.msg_id ?? null,
      status: "sent",
      error_code: null,
      error_message: null,
    });

    return new Response(JSON.stringify({ ok: true, expires_at: expiresAt }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
