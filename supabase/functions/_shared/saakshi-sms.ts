// SMS shared module: template registry + sender + balance fetcher.
// Server-side only. Never import this from client code.
//
// Provider: Saakshi Software bulk SMS (bulksms.saakshisoftware.com), Vidhigya's
// own account. The edge functions that use it still carry the old "prpsms-" prefix
// (prpsms-send-otp, prpsms-broadcast, ...): they are deployed endpoints called by the
// web app and possibly the mobile app (mobile-prpsms-verify-otp), so renaming them is
// a separate, coordinated change.
//
// Secrets (supabase secrets set ...):
//   SAAKSHI_USER, SAAKSHI_PASSWORD  panel login; needed for the balance check
//   SAAKSHI_API_KEY                 optional; used for sending instead of the password
//   SAAKSHI_SENDER_ID               6-letter DLT-approved sender ID (required)
//   SAAKSHI_ROUTE                   route id from the panel (required)
//   SAAKSHI_CHANNEL                 "Trans" (default) or "Promo"
//
// The API only answers over plain HTTP (HTTPS does not respond, checked 2026-12-24),
// so credentials travel unencrypted. Prefer SAAKSHI_API_KEY for sending: it can be
// rotated without changing the panel password.

const SAAKSHI_BASE = "http://bulksms.saakshisoftware.com/api/mt";

export type TemplateName =
  | "OTP"
  | "PaymentGateway_OTP"
  | "CodeRed"
  | "Payment Confirmation-1"
  | "Result"
  | "Registration1"
  | "Login_URL"
  | "Login Credential-1"
  | "Roll_pwd"
  | "Reminder Message 1"
  | "Reminder Message 2"
  | "Test Submission"
  | "Absent_prnt"
  | "Information New"
  | "BFTP Updated"
  | "Application No."
  | "Bday_Wish"
  | "Recruitment"
  | "Result without Scholarship"
  | "ignore";

// Each template lists the ordered variable keys it expects. The renderer
// substitutes the {#var#} placeholders left-to-right with vars[key].
interface TemplateDef {
  body: string; // DLT-approved wording with {#var#} placeholders
  vars: string[]; // ordered variable keys
  description: string;
}

// DLT status (Saakshi panel, checked 2026-12-24): only "OTP" below is approved for a
// transactional sender (VDHGYA). Every other template is old wording that still has
// to be registered and approved on DLT; until then the provider blocks those messages.
export const TEMPLATES: Record<TemplateName, TemplateDef> = {
  "OTP": {
    body: "Hello, {#var#} is your One Time Password(OTP) for {#var#} This OTP is valid till {#var#}. -Vidhigya",
    vars: ["otp", "purpose", "valid_till"],
    description: "OTP (DLT-approved, sender VDHGYA, DLT template id 1407167575463315311)",
  },
  "PaymentGateway_OTP": {
    body: "Dear Applicant, {#var#} is your verification code for Online Application at Vidhigya. Team Vidhigya",
    vars: ["otp"],
    description: "OTP for signup / login / password reset / sensitive actions",
  },
  "CodeRed": {
    body: "Dear Applicant, {#var#} is your verification code for Online Application at Vidhigya. Team Vidhigya",
    vars: ["otp"],
    description: "Alternate OTP template",
  },
  "Payment Confirmation-1": {
    body: "Dear {#var#}, Thankyou for enrolling in BOOST Exam. We have received your payment. Your test date is {#var#} and time slot is {#var#}. Team VIDHIGYA",
    vars: ["name", "test_date", "time_slot"],
    description: "Sent after successful payment",
  },
  "Result": {
    body: "Dear {#var#}, Result of Test {#var#} dated {#var#} {#var#} Team Vidhigya",
    vars: ["name", "test_name", "date", "result"],
    description: "Result + rank declaration",
  },
  "Registration1": {
    body: "{#var#} VIDHIGYA, India's {#var#} Institute. {#var#} Coaching for CLAT, AILET, IPMAT & CUET. Visit {#var#} or CALL {#var#}.",
    vars: ["intro", "institute", "course", "visit_url", "call_no"],
    description: "Welcome / registration",
  },
  "Login_URL": {
    body: "Dear Student, Login at {#var#}{#var#}{#var#}. your {#var#} No. {#var#} and password is {#var#}. Team Vidhigya",
    vars: ["url1", "url2", "url3", "id_type", "id_no", "password"],
    description: "Login credentials with URL",
  },
  "Login Credential-1": {
    body: "Dear {#var#}, Download the Vidhigya app from Playstore to appear in BOOST. Your registered number is {#var#}. You can login via OTP. Team VIDHIGYA",
    vars: ["name", "phone"],
    description: "App login credentials",
  },
  "Roll_pwd": {
    body: "Dear {#var#}, your {#var#} No. {#var#} and password is {#var#}, date {#var#} and timing {#var#}. Team Vidhigya",
    vars: ["name", "id_type", "roll", "password", "date", "timing"],
    description: "Roll number + password",
  },
  "Reminder Message 1": {
    body: "Dear {#var#} Hope you are prepared. Your BOOST exam will start on {#var#} at {#var#}. Download the Vidhigya app to appear in test. Team VIDHIGYA",
    vars: ["name", "date", "time"],
    description: "Pre-test reminder (day before)",
  },
  "Reminder Message 2": {
    body: "Dear {#var#} Wishing you good luck. Your BOOST Exam will start today at {#var#} on the Vidhigya mobile app. Team VIDHIGYA",
    vars: ["name", "time"],
    description: "Pre-test reminder (day of)",
  },
  "Test Submission": {
    body: "Dear {#var#} We have received your test submission. Results will appear on our mobile app on {#var#} by {#var#}. Team VIDHIGYA",
    vars: ["name", "result_date", "by_time"],
    description: "Test submission acknowledgement",
  },
  "Absent_prnt": {
    body: "Dear Parent, your ward found absent on dated {#var#}. Please talk to your ward. Team Vidhigya",
    vars: ["date"],
    description: "Parent — absent notice",
  },
  "Information New": {
    body: "Dear Parent, Your ward punched at Hostel Main Gate for {#var#} on {#var#} at {#var#}. This is for your Information. Team Vidhigya",
    vars: ["name", "date", "time"],
    description: "Parent — gate punch info",
  },
  "BFTP Updated": {
    body: "Dear Candidate, Your have cleared the BFTP Online test conducted on {#var#}.Kindly send your Resume and Video Lecture YouTube link of approx. duration 10 minutes to info@vidhigya.in latest by {#var#}. For more details check your E-mail or call {#var#}. Team -BFTP",
    vars: ["test_date", "deadline", "contact"],
    description: "BFTP test cleared",
  },
  "Application No.": {
    body: "Dear {#var#}, Your Application No. {#var#} received on {#var#} Team Vidhigya",
    vars: ["name", "app_no", "date"],
    description: "Application number receipt",
  },
  "Bday_Wish": {
    body: "Dear {#var#}{#var#}, Today is a great day to get started on another 365-day journey. It's a fresh start to new beginnings, new hopes, and great endeavors. Besides, be sure to have adventures along the way. Wishing you the best of today and every day in the future! Happy Birthday from Team Vidhigya !!",
    vars: ["salutation", "name"],
    description: "Birthday wish",
  },
  "Recruitment": {
    body: "Dear Candidate, Based on your registration with us for {#var#}, you are short listed for recruitment process to be held for Vidhigya PAN India {#var#}.You are required to submit your {#var#} at {#var#} before {#var#} . Contact :{#var#}{#var#} Team-HR, Vidhigya.",
    vars: ["role", "process_no", "doc", "venue", "deadline", "contact1", "contact2"],
    description: "Recruitment shortlist",
  },
  "Result without Scholarship": {
    body: "Dear {#var#} Congratulations. You have secured {#var#}. For details please call at {#var#}. Team VIDHIGYA",
    vars: ["name", "rank_or_score", "contact"],
    description: "Result without scholarship",
  },
  "ignore": {
    body: "Dear {#var#}, Please ignore previous message. Inconvenience is deeply regretted. Vidhigya",
    vars: ["name"],
    description: "Ignore previous message",
  },
};

export function listTemplates() {
  return Object.entries(TEMPLATES).map(([name, def]) => ({
    name,
    body: def.body,
    vars: def.vars,
    description: def.description,
  }));
}

export function renderTemplate(name: TemplateName, vars: Record<string, string | number>): string {
  const def = TEMPLATES[name];
  if (!def) throw new Error(`Unknown template: ${name}`);
  let out = def.body;
  for (const key of def.vars) {
    const v = vars[key];
    if (v === undefined || v === null || String(v).length === 0) {
      throw new Error(`Missing variable "${key}" for template "${name}"`);
    }
    out = out.replace("{#var#}", String(v));
  }
  if (out.includes("{#var#}")) {
    throw new Error(`Template "${name}" has unfilled placeholders`);
  }
  return out;
}

// Normalize an Indian phone to 10-digit local form for PRPSMS `dest`.
export function toDestNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  if (digits.length === 13 && digits.startsWith("091")) return digits.slice(3);
  throw new Error(`Invalid Indian phone: ${phone}`);
}

// Normalize to E.164 (+91…) for internal storage.
export function toE164(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `+91${digits.slice(1)}`;
  throw new Error(`Invalid Indian phone: ${phone}`);
}

export interface SmsSendResult {
  ok: boolean;
  msg_id?: string;
  raw: string;
  error?: string;
}

// Builds a query string with %20 (not "+") for spaces; the provider is an
// ASP.NET Web API endpoint and the docs show raw spaces in `text`.
function qs(params: Record<string, string>): string {
  return Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
}

// The request URL carries the password / API key. Deno puts the URL in network
// error messages, so strip every secret before the text is logged or stored.
function redact(text: string): string {
  let out = text;
  for (const name of ["SAAKSHI_PASSWORD", "SAAKSHI_API_KEY", "SAAKSHI_USER"]) {
    const v = Deno.env.get(name);
    if (v) {
      out = out.split(v).join("***").split(encodeURIComponent(v)).join("***");
    }
  }
  return out.replace(/(password|apikey|user)=[^&\s)]*/gi, "$1=***");
}

// "yyyy-MM-dd HH:mm" (what our callers pass) -> provider format. The docs give
// "2014/10/06 20:30:00 PM" (24-hour clock plus an AM/PM suffix), so copy that.
// UNVERIFIED against a live scheduled send.
export function toSaakshiSchedule(schtm: string): string {
  const m = schtm.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) throw new Error(`Invalid schedule time "${schtm}", expected yyyy-MM-dd HH:mm`);
  const [, y, mo, d, h, mi, s] = m;
  const suffix = Number(h) >= 12 ? "PM" : "AM";
  return `${y}/${mo}/${d} ${h}:${mi}:${s ?? "00"} ${suffix}`;
}

interface SaakshiSendResponse {
  ErrorCode?: string;
  ErrorMessage?: string;
  JobId?: string | null;
  MessageData?: { Number?: string; MessageId?: string }[] | null;
}

// Parses a SendSMS response. Success is ErrorCode "000" (docs) or "0".
export function parseSaakshiSend(raw: string): SmsSendResult {
  let j: SaakshiSendResponse;
  try {
    j = JSON.parse(raw);
  } catch {
    return { ok: false, raw, error: raw || "Empty response from SMS provider" };
  }
  const code = String(j.ErrorCode ?? "").trim();
  if (code === "000" || code === "0") {
    // Stored as "<JobId>:<MessageId>". GetDelivery only accepts the numeric JobId.
    const job = j.JobId ? String(j.JobId) : "";
    const msg = j.MessageData?.[0]?.MessageId ?? "";
    const id = job && msg ? `${job}:${msg}` : job || msg || undefined;
    return { ok: true, msg_id: id, raw };
  }
  return { ok: false, raw, error: `${code || "?"}: ${j.ErrorMessage ?? "Unknown error"}` };
}

export async function sendSms(opts: {
  to: string; // 10-digit
  body: string;
  schtm?: string; // optional schedule "yyyy-MM-dd HH:mm"
}): Promise<SmsSendResult> {
  const user = Deno.env.get("SAAKSHI_USER");
  const password = Deno.env.get("SAAKSHI_PASSWORD");
  const apiKey = Deno.env.get("SAAKSHI_API_KEY");
  const senderid = Deno.env.get("SAAKSHI_SENDER_ID");
  const route = Deno.env.get("SAAKSHI_ROUTE");
  const channel = Deno.env.get("SAAKSHI_CHANNEL") || "Trans";
  if (!apiKey && (!user || !password)) {
    return { ok: false, raw: "", error: "SMS credentials not configured (SAAKSHI_API_KEY or SAAKSHI_USER + SAAKSHI_PASSWORD)" };
  }
  if (!senderid || !route) {
    return { ok: false, raw: "", error: "SMS sender not configured (SAAKSHI_SENDER_ID, SAAKSHI_ROUTE)" };
  }
  if (!/^\d{10}$/.test(opts.to)) {
    return { ok: false, raw: "", error: `Invalid destination "${opts.to}", expected 10 digits` };
  }

  const params: Record<string, string> = apiKey ? { APIKey: apiKey } : { user: user!, password: password! };
  Object.assign(params, {
    senderid,
    channel,
    DCS: "0",
    flashsms: "0",
    number: `91${opts.to}`,
    text: opts.body,
    route,
  });
  if (opts.schtm) {
    try {
      params.schedtime = toSaakshiSchedule(opts.schtm);
    } catch (e) {
      return { ok: false, raw: "", error: (e as Error).message };
    }
  }

  try {
    const res = await fetch(`${SAAKSHI_BASE}/SendSMS?${qs(params)}`, { method: "GET" });
    const raw = (await res.text()).trim();
    if (!res.ok) return { ok: false, raw: redact(raw), error: `HTTP ${res.status}` };
    const out = parseSaakshiSend(raw);
    return { ...out, raw: redact(out.raw), error: out.error ? redact(out.error) : undefined };
  } catch (e) {
    return { ok: false, raw: "", error: redact((e as Error).message) };
  }
}

// Parses a GetBalance response, e.g. {"ErrorCode":"0","Balance":"Promo:9988|Trans:0"}.
// Returns the balance of the channel we send on.
export function parseSaakshiBalance(raw: string, channel: string): { ok: boolean; balance?: number; raw: string; error?: string } {
  let j: { ErrorCode?: string; ErrorMessage?: string; Balance?: string };
  try {
    j = JSON.parse(raw);
  } catch {
    return { ok: false, raw, error: raw || "Empty response from SMS provider" };
  }
  const code = String(j.ErrorCode ?? "").trim();
  if (code !== "0" && code !== "000") {
    return { ok: false, raw, error: `${code || "?"}: ${j.ErrorMessage ?? "Unknown error"}` };
  }
  const parts = String(j.Balance ?? "").split("|");
  const want = channel.toLowerCase();
  const hit = parts.find((p) => p.split(":")[0].trim().toLowerCase() === want);
  const num = (hit ?? (parts.length === 1 ? parts[0] : "")).split(":").pop();
  const balance = num !== undefined ? parseFloat(num) : NaN;
  if (Number.isNaN(balance)) return { ok: false, raw, error: `No ${channel} balance in "${j.Balance}"` };
  return { ok: true, balance, raw };
}

export async function getSmsBalance(): Promise<{ ok: boolean; balance?: number; raw: string; error?: string }> {
  const user = Deno.env.get("SAAKSHI_USER");
  const password = Deno.env.get("SAAKSHI_PASSWORD");
  const channel = Deno.env.get("SAAKSHI_CHANNEL") || "Trans";
  if (!user || !password) {
    return { ok: false, raw: "", error: "SMS credentials not configured (SAAKSHI_USER, SAAKSHI_PASSWORD)" };
  }
  try {
    const res = await fetch(`${SAAKSHI_BASE}/GetBalance?${qs({ User: user, Password: password })}`, { method: "GET" });
    const raw = (await res.text()).trim();
    if (!res.ok) return { ok: false, raw: redact(raw), error: `HTTP ${res.status}` };
    const out = parseSaakshiBalance(raw, channel);
    return { ...out, raw: redact(out.raw) };
  } catch (e) {
    return { ok: false, raw: "", error: redact((e as Error).message) };
  }
}

export async function sha256Hex(input: string): Promise<string> {
  const buf = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
