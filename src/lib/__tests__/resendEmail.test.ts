import { describe, expect, it, vi } from "vitest";
import { buildResendBody, ResendError, sendWithResend, type OutgoingEmail } from "../../../supabase/functions/_shared/resend";
import { signWebhook, suppressionFrom, verifyWebhook } from "../../../supabase/functions/_shared/resend-webhook";

const mail: OutgoingEmail = {
  to: "student@example.com",
  from: "Vidhigya <noreply@vidhigya.com>",
  subject: "Hello",
  html: "<html><body><p>Hi</p></body></html>",
  text: "Hi",
  message_id: "m-1",
  unsubscribe_token: "tok",
};
const config = { apiKey: "re_test", functionsUrl: "https://x.supabase.co/functions/v1", siteUrl: "https://portal.example/" };

const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status, headers }));

const failure = async (status: number, name: string, headers: Record<string, string> = {}) => {
  const error = await sendWithResend(mail, config, reply(status, { name, message: "why" }, headers)).catch((e) => e);
  expect(error).toBeInstanceOf(ResendError);
  return error as ResendError;
};

describe("sendWithResend", () => {
  it("posts the message with the key and an idempotency key", async () => {
    const fetchImpl = reply(200, { id: "abc" });
    await sendWithResend(mail, config, fetchImpl);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers).toMatchObject({ Authorization: "Bearer re_test", "Idempotency-Key": "m-1" });
    expect(JSON.parse(init.body)).toMatchObject({ from: mail.from, to: [mail.to], subject: "Hello" });
  });

  it("adds one-click headers and an unsubscribe link", () => {
    const body = buildResendBody(mail, config) as { html: string; text: string; headers: Record<string, string> };
    expect(body.headers["List-Unsubscribe"]).toBe("<https://x.supabase.co/functions/v1/handle-email-unsubscribe?token=tok>");
    expect(body.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(body.html).toContain('href="https://portal.example/unsubscribe?token=tok"');
    expect(body.html.indexOf("Unsubscribe from")).toBeLessThan(body.html.indexOf("</body>"));
    expect(body.text).toContain("Unsubscribe: https://portal.example/unsubscribe?token=tok");
  });

  it("adds no body link when the portal address is unknown", () => {
    const body = buildResendBody(mail, { ...config, siteUrl: undefined }) as { html: string; headers: object };
    expect(body.html).toBe(mail.html);
    expect(body.headers).toHaveProperty("List-Unsubscribe");
  });

  it("sorts failures by what the queue should do", async () => {
    expect((await failure(429, "rate_limit_exceeded", { "retry-after": "2" })).retryAfterSeconds).toBe(2);
    expect((await failure(429, "daily_quota_exceeded")).retryAfterSeconds).toBe(3600);
    expect((await failure(401, "missing_api_key")).kind).toBe("not_configured");
    expect((await failure(403, "validation_error")).kind).toBe("not_configured");
    expect((await failure(422, "missing_required_field")).kind).toBe("rejected");
    expect((await failure(409, "invalid_idempotent_request")).kind).toBe("rejected");
    expect((await failure(409, "concurrent_idempotent_requests")).kind).toBe("transient");
    expect((await failure(500, "application_error")).kind).toBe("transient");
  });

  it("never puts the API key in the error", async () => {
    expect((await failure(401, "validation_error")).message).not.toContain("re_test");
  });
});

describe("Resend webhooks", () => {
  const secret = `whsec_${btoa("test-secret-bytes")}`;
  const body = JSON.stringify({ type: "email.complained", data: { to: ["A@Example.com"], email_id: "e1" } });
  const headers = async (timestamp: number, signed = body) =>
    new Headers({
      "svix-id": "msg_1",
      "svix-timestamp": String(timestamp),
      "svix-signature": `v1,wrong v1,${await signWebhook(secret, "msg_1", String(timestamp), signed)}`,
    });

  it("accepts a correctly signed, recent delivery", async () => {
    expect(await verifyWebhook(secret, await headers(1000), body, 1100)).toBe(true);
  });

  it("rejects a changed body, an old delivery and missing headers", async () => {
    expect(await verifyWebhook(secret, await headers(1000), `${body} `, 1100)).toBe(false);
    expect(await verifyWebhook(secret, await headers(1000), body, 1000 + 301)).toBe(false);
    expect(await verifyWebhook(secret, new Headers(), body, 1000)).toBe(false);
    expect(await verifyWebhook(`whsec_${btoa("other")}`, await headers(1000), body, 1000)).toBe(false);
  });

  it("suppresses complaints and permanent bounces only", () => {
    expect(suppressionFrom(JSON.parse(body))).toEqual({ emails: ["a@example.com"], reason: "complaint", emailId: "e1" });
    const bounce = (type: string) => suppressionFrom({ type: "email.bounced", data: { to: ["b@x.com"], bounce: { type } } });
    expect(bounce("Permanent")?.reason).toBe("bounce");
    expect(bounce("Temporary")).toBeNull();
    expect(suppressionFrom({ type: "email.delivered", data: { to: ["b@x.com"] } })).toBeNull();
    expect(suppressionFrom(null)).toBeNull();
  });
});
