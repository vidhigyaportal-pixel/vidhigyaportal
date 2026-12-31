// What a caller who is not staff may send through send-transactional-email: only
// the enquiry thank-you, with no links, so the endpoint cannot be used to mail
// arbitrary content from our domain. No Deno APIs, so it is unit testable.

export const PUBLIC_EMAIL_TEMPLATE = "enquiry-confirmation";
export const MAX_PUBLIC_EMAILS_PER_RECIPIENT = 3;
export const MAX_PUBLIC_EMAILS_PER_IP = 20;
export const PUBLIC_EMAIL_WINDOW_SECONDS = 60 * 60;

export function isEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(value);
}

const URLS = /(?:https?:\/\/|www\.)\S+/gi;
// Bare domains, which mail clients turn into links: anything with a path, or with two
// or more characters before the ending, so "B.Com" survives.
const DOMAINS = /(?:[a-z0-9-]+\.)+[a-z]{2,}\/\S*|[a-z0-9-]{2,}\.[a-z]{2,}\b\S*/gi;

export function stripLinks(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const clean = value.replace(URLS, "[link removed]").replace(DOMAINS, "[link removed]").trim().slice(0, maxLength);
  return clean || undefined;
}

export function publicTemplateData(data: Record<string, unknown>): { name?: string; source?: string; message?: string } {
  return {
    name: stripLinks(data.name, 60),
    source: data.source === "landing" || data.source === "contact" ? data.source : undefined,
    message: stripLinks(data.message, 240),
  };
}
