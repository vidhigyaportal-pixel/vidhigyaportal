// Public CBT login (kiosk): roll number + password -> returns Supabase session.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import {
  LOGIN_WINDOW_SECONDS,
  MAX_ATTEMPTS_PER_IP,
  MAX_ATTEMPTS_PER_ROLL,
  loginLimitKeys,
  pastedRollCandidate,
} from "../_shared/cbt-rate-limit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

type StudentRow = { user_id: string; full_name: string; batch_id: string | null };

// One message for unknown roll and wrong password, so the endpoint can't be used
// to find out which roll numbers exist.
const INVALID_LOGIN = "Invalid roll number or password. Contact your centre if you need help.";

// Roll numbers are generated uppercase (assign_roll_number) from letters and digits.
const MAX_ROLL_LENGTH = 32;
const MAX_PASSWORD_LENGTH = 128;
const ROLL_PATTERN = /^[A-Z0-9][A-Z0-9./_ -]*$/;

function normaliseRoll(raw: unknown): string {
  return String(raw ?? "").trim().toUpperCase();
}

// cbt_verify_password compares upper(roll_number) = upper(_roll) exactly (no LIKE),
// and is callable only by the service role.
async function verifyRollPassword(
  admin: ReturnType<typeof createClient>,
  roll: string,
  password: string,
): Promise<StudentRow | null> {
  const { data: match, error: mErr } = await admin.rpc("cbt_verify_password", {
    _roll: roll,
    _password: password,
  });
  if (mErr) throw mErr;
  const student = Array.isArray(match) ? match[0] : match;
  return student ?? null;
}

const TOO_MANY = "Too many attempts. Wait 15 minutes, or ask your centre for help.";

// If the limiter itself fails (for example, not migrated yet), let the login continue:
// a broken counter must not stop an exam.
async function withinLimit(admin: ReturnType<typeof createClient>, key: string, max: number): Promise<boolean> {
  const { data, error } = await admin.rpc("cbt_login_hit", {
    _key: key,
    _max: max,
    _window_seconds: LOGIN_WINDOW_SECONDS,
  });
  if (error) {
    console.error("cbt-login limiter failed", error.message);
    return true;
  }
  return data !== false;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const body = await req.json().catch(() => ({}));
    let roll = normaliseRoll(body?.roll_number);
    const password = typeof body?.password === "string" ? body.password : "";
    if (!roll || !password) return json(400, { error: "Missing roll number / password" });
    // Students sometimes paste roll+password into the roll field, so the roll field
    // may legitimately be up to MAX_ROLL_LENGTH + MAX_PASSWORD_LENGTH long here.
    if (
      roll.length > MAX_ROLL_LENGTH + MAX_PASSWORD_LENGTH ||
      password.length > MAX_PASSWORD_LENGTH ||
      !ROLL_PATTERN.test(roll)
    ) {
      return json(401, { error: INVALID_LOGIN });
    }

    const admin = createClient(url, service);

    const { rollKey, ipKey } = loginLimitKeys(req.headers, roll, password, MAX_ROLL_LENGTH);
    // Address first: a blocked address must not use up other students' roll counters.
    if (ipKey && !(await withinLimit(admin, ipKey, MAX_ATTEMPTS_PER_IP))) return json(429, { error: TOO_MANY });
    if (!(await withinLimit(admin, rollKey, MAX_ATTEMPTS_PER_ROLL))) return json(429, { error: TOO_MANY });

    // Recover the real roll when roll+password were pasted into the roll field.
    let student = roll.length <= MAX_ROLL_LENGTH ? await verifyRollPassword(admin, roll, password) : null;
    const candidate = student ? null : pastedRollCandidate(roll, password, MAX_ROLL_LENGTH);
    if (candidate) {
      student = await verifyRollPassword(admin, candidate, password);
      if (student) roll = candidate;
    }

    if (!student) return json(401, { error: INVALID_LOGIN });

    const { error: releaseError } = await admin.rpc("cbt_login_release", { _roll_key: rollKey, _ip_key: ipKey ?? "" });
    if (releaseError) console.error("cbt-login limiter release failed", releaseError.message);

    // Block login if the student's centre is suspended.
    const { data: suspended } = await admin.rpc("is_centre_suspended_for_user", { _user_id: student.user_id });
    if (suspended) return json(403, { error: "This centre is currently suspended. Contact Vidhigya HQ." });

    const { data: u, error: uErr } = await admin.auth.admin.getUserById(student.user_id);
    if (uErr || !u?.user?.email) return json(500, { error: "Account not provisioned" });

    const userClient = createClient(url, anon);
    const { data: sess, error: sErr } = await userClient.auth.signInWithPassword({
      email: u.user.email,
      password,
    });
    if (sErr || !sess.session) return json(401, { error: INVALID_LOGIN });

    return json(200, {
      success: true,
      session: {
        access_token: sess.session.access_token,
        refresh_token: sess.session.refresh_token,
      },
      student: {
        user_id: student.user_id,
        full_name: student.full_name,
        batch_id: student.batch_id,
        roll_number: roll,
      },
    });
  } catch (e) {
    console.error("cbt-login failed", e);
    return json(500, { error: "Login failed. Please try again." });
  }
});
