import DOMPurify from "dompurify";

/**
 * Sanitise HTML that comes from the database or an import (question text, options,
 * explanations, CMS pages, course/book/blog descriptions) before it is injected with
 * `dangerouslySetInnerHTML`. Centre staff can author questions that HQ admins view, so
 * this content must never be able to run script in another user's session.
 *
 * Allowed: normal formatting, lists, tables, links (http/https/mailto/tel/relative),
 * images (http/https/blob/data:image), MathML. Removed: script/style/iframe/object/embed,
 * forms, every on* handler, javascript:/vbscript:/data: (non-image) URLs, and inline
 * styles that could overlay the page (position) or load resources (url()/expression()).
 */

const FORBID_TAGS = [
  "script", "style", "iframe", "frame", "frameset", "object", "embed", "applet",
  "base", "link", "meta", "form", "input", "button", "textarea", "select", "option",
  "noscript", "template", "portal",
];

const SAFE_IMG_SRC = /^(?:https?:|blob:|data:image\/(?:png|jpe?g|gif|webp|bmp|svg\+xml);|\/(?!\/)|\.{0,2}\/?[^:]*$)/i;
const SAFE_HREF = /^(?:https?:|mailto:|tel:|#|\/(?!\/)|\.{0,2}\/?[^:]*$)/i;
const UNSAFE_STYLE = /(position\s*:|url\s*\(|expression\s*\(|behavior\s*:|-moz-binding|@import)/i;

let hooksInstalled = false;

const installHooks = () => {
  if (hooksInstalled) return;
  hooksInstalled = true;
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    const el = node as Element;
    if (typeof el.getAttribute !== "function") return;

    const tag = el.tagName?.toLowerCase();
    if (tag === "img" || tag === "source") {
      const src = (el.getAttribute("src") ?? "").trim();
      if (src && !SAFE_IMG_SRC.test(src)) el.removeAttribute("src");
      el.removeAttribute("srcset");
    }

    if (el.hasAttribute("href")) {
      const href = (el.getAttribute("href") ?? "").trim();
      if (!SAFE_HREF.test(href)) el.removeAttribute("href");
    }
    // MathML / SVG xlink:href
    if (el.hasAttribute("xlink:href")) el.removeAttribute("xlink:href");

    if (tag === "a" && el.getAttribute("target") === "_blank") {
      el.setAttribute("rel", "noopener noreferrer");
    }

    const style = el.getAttribute("style");
    if (style && UNSAFE_STYLE.test(style)) el.removeAttribute("style");
  });
};

export const sanitizeHtml = (html: string | null | undefined): string => {
  if (!html) return "";
  // SSR / non-DOM environments: fall back to escaping everything.
  if (!DOMPurify.isSupported) {
    return String(html).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  installHooks();
  return DOMPurify.sanitize(String(html), {
    USE_PROFILES: { html: true, mathMl: true },
    FORBID_TAGS,
    FORBID_ATTR: ["srcset", "formaction", "action", "background", "ping"],
    ADD_ATTR: ["target"],
    ALLOW_DATA_ATTR: false,
  });
};

export default sanitizeHtml;
