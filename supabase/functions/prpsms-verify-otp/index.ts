import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { toE164, sha256Hex } from "../_shared/saakshi-sms.ts";
import { claimOtpAttempt } from "../_shared/otp.ts";
import { newPhoneProof, phoneTail } from "../_shared/phone-identity.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const PURPOSES = ["signup", "login", "password_reset", "sensitive_action"] as const;
type Purpose = typeof PURPOSES[number];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { phone, otp, purpose } = body as { phone?: string; otp?: string; purpose?: Purpose };
    if (!phone || !otp || !PURPOSES.includes(purpose as Purpose)) {
      return new Response(JSON.stringify({ error: "Invalid input. Required: phone, otp, purpose" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    let e164: string;
    try { e164 = toE164(phone); } catch (err) {
      return new Response(JSON.stringify({ error: (err as Error).message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: rows, error } = await supabase
      .from("phone_otps")
      .select("*")
      .eq("phone", e164).eq("purpose", purpose)
      .is("verified_at", null)
      .order("created_at", { ascending: false })
      .limit(1);
    if (error) throw error;
    const record = rows?.[0];
    if (!record) {
      return new Response(JSON.stringify({ error: "No OTP requested" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (new Date(record.expires_at).getTime() < Date.now()) {
      return new Response(JSON.stringify({ error: "OTP expired" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    // Count the attempt before comparing, atomically, so parallel guesses cannot
    // all be checked against the same attempt count.
    if (!(await claimOtpAttempt(supabase, record))) {
      return new Response(JSON.stringify({ error: "Too many attempts" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const hash = await sha256Hex(`${e164}:${purpose}:${otp}`);
    if (hash !== record.otp_hash) {
      return new Response(JSON.stringify({ error: "Incorrect OTP" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    await supabase.from("phone_otps").update({ verified_at: new Date().toISOString() }).eq("id", record.id);


    // Purpose-specific outcomes
    if (purpose === "signup") {
      // Return a short-lived verification token (15 min) — caller stores it and presents it during user creation.
      const token = await sha256Hex(`${record.id}:${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`);
      return new Response(JSON.stringify({ ok: true, purpose, phone: e164, verification_token: token, expires_in: 900 }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (purpose === "login") {
      // Only a verified number identifies an account (see _shared/phone-identity.ts).
      const { data: profRows, error: profErr } = await supabase
        .from("profiles")
        .select("user_id")
        .eq("phone_e164", e164)
        .eq("phone_verified", true)
        .limit(10);
      if (profErr) throw profErr;
      let userId: string | undefined;
      let userEmail: string | undefined;

      // A profile alone is not an account: old imports or deleted auth users
      // can leave profile rows behind. Only an active auth user may log in.
      for (const profile of profRows ?? []) {
        const { data: candidate } = await supabase.auth.admin.getUserById(profile.user_id);
        if (candidate.user) {
          userId = candidate.user.id;
          userEmail = candidate.user.email ?? undefined;
          break;
        }
      }

      // Fallback: an auth user whose phone Supabase itself confirmed.
      if (!userId) {
        const { data: list } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
        const match = list?.users?.find((u) => u.phone_confirmed_at && phoneTail(u.phone) === phoneTail(e164));
        if (match) {
          userId = match.id;
          userEmail = match.email ?? undefined;
        }
      }

      if (userId && !userEmail) {
        const { data: u } = await supabase.auth.admin.getUserById(userId);
        userEmail = u?.user?.email ?? undefined;
      }

      if (!userId) {
        // Never create a hidden placeholder account here. A verified, unknown
        // phone must continue to the signup form so the student supplies their
        // name, email, class, and other profile details.
        const { data: settings } = await supabase
          .from("platform_settings")
          .select("open_registrations")
          .eq("id", 1)
          .maybeSingle();
        if (settings && settings.open_registrations === false) {
          return new Response(JSON.stringify({ error: "Registrations are currently closed. Please contact support." }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        // Lets the account they sign in to, or create, next claim this number.
        const proof = await newPhoneProof();
        const { error: proofErr } = await supabase.from("phone_otps").update({ proof_hash: proof.hash }).eq("id", record.id);
        if (proofErr) console.error("could not store phone proof", proofErr);
        return new Response(JSON.stringify({
          ok: true, purpose, phone: e164, registration_required: true,
          phone_proof: proofErr ? undefined : proof.token,
        }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }


      // Block login if the user's centre (as student or staff) is suspended.
      const { data: suspended } = await supabase.rpc("is_centre_suspended_for_user", { _user_id: userId });
      if (suspended) {
        return new Response(JSON.stringify({ error: "This centre is currently suspended. Please contact Vidhigya HQ." }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Mint a magic link the client will exchange.
      const { data: link, error: linkErr } = await supabase.auth.admin.generateLink({
        type: "magiclink",
        email: userEmail!,
      });
      if (linkErr) throw linkErr;

      return new Response(JSON.stringify({
        ok: true, purpose, phone: e164,
        user_id: userId,
        email: userEmail,
        // The hashed token is what the client needs for verifyOtp({ type: 'magiclink' })
        token_hash: link?.properties?.hashed_token,
        action_link: link?.properties?.action_link,
      }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (purpose === "password_reset") {
      const { data: matches } = await supabase
        .from("profiles").select("user_id").eq("phone_e164", e164).eq("phone_verified", true).limit(1);
      const profile = matches?.[0];
      if (!profile?.user_id) {
        return new Response(JSON.stringify({ error: "No account is linked to this phone. Reset your password by email instead." }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const { data: u } = await supabase.auth.admin.getUserById(profile.user_id);
      const email = u?.user?.email;
      if (!email) {
        return new Response(JSON.stringify({ error: "Account has no email" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const { data: suspended, error: suspendedError } = await supabase.rpc("is_centre_suspended_for_user", { _user_id: profile.user_id });
      if (suspendedError) throw suspendedError;
      if (suspended) {
        return new Response(JSON.stringify({ error: "This centre is currently suspended. Please contact Vidhigya HQ." }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const { data: link, error: linkErr } = await supabase.auth.admin.generateLink({
        type: "recovery", email,
      });
      if (linkErr) throw linkErr;
      return new Response(JSON.stringify({
        ok: true, purpose, phone: e164,
        token_hash: link?.properties?.hashed_token,
        email,
      }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // sensitive_action
    const auth = req.headers.get("Authorization");
    let userId: string | null = null;
    if (auth) {
      const userClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_ANON_KEY")!,
        { global: { headers: { Authorization: auth } } },
      );
      const { data: u } = await userClient.auth.getUser();
      userId = u.user?.id ?? null;
    }
    if (userId) {
      await supabase.from("phone_verifications").insert({
        user_id: userId, phone: e164, purpose: "sensitive_action",
        expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
      });
    }
    return new Response(JSON.stringify({ ok: true, purpose, phone: e164, valid_for_minutes: 10 }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("prpsms-verify-otp failed", e);
    return new Response(JSON.stringify({ error: "Could not verify OTP. Please try again." }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
