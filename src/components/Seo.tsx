import { useEffect } from "react";

export const SITE_URL = import.meta.env.VITE_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") || window.location.origin;

type JsonLd = Record<string, unknown>;

export type SeoProps = {
  /** Page title, WITHOUT the "| Vidhigya" suffix — added automatically unless raw=true. */
  title: string;
  description: string;
  /** Path (starting with /) this page should canonicalize to. Defaults to the current location. */
  path?: string;
  /** Absolute image URL for social previews. Falls back to the site default in index.html if omitted. */
  image?: string;
  /** Set true to keep this page out of Google's index (private/app/utility pages). */
  noindex?: boolean;
  og?: "website" | "article" | "product" | "profile";
  /** One or more JSON-LD structured data objects to inject as <script type="application/ld+json">. */
  jsonLd?: JsonLd | JsonLd[];
  /** Skip appending " | Vidhigya" to the title (use for pages that already build a full title). */
  raw?: boolean;
};

// Truncates at the nearest word boundary instead of cutting mid-word.
function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd();
}

function setMetaTag(attr: "name" | "property", key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
  return el;
}

function removeMetaTag(attr: "name" | "property", key: string) {
  document.querySelector(`meta[${attr}="${key}"]`)?.remove();
}

// The site-wide tags from index.html, read before any page changes them.
const defaultOf = (selector: string) => document.querySelector(selector)?.getAttribute("content") ?? "";
const DEFAULTS: [attr: "name" | "property", key: string, content: string][] = (
  [
    ["name", "description"],
    ["property", "og:type"],
    ["property", "og:title"],
    ["property", "og:description"],
    ["name", "twitter:title"],
    ["name", "twitter:description"],
    ["property", "og:image"],
    ["name", "twitter:image"],
  ] as const
).map(([attr, key]) => [attr, key, defaultOf(`meta[${attr}="${key}"]`)]);
const DEFAULT_IMAGE = defaultOf('meta[property="og:image"]');

/**
 * Per-page <head> manager for this SPA. There is no SSR/prerendering here, so
 * index.html's static tags are the only thing crawlers that don't execute JS
 * (social-preview bots) will ever see — but Googlebot does execute JS, and
 * this is what makes each route's title/description/canonical/OG actually
 * distinct in the index instead of every page sharing index.html's tags.
 */
export default function Seo({ title, description, path, image, noindex, og = "website", jsonLd, raw }: SeoProps) {
  useEffect(() => {
    const alreadyBranded = /\bvidhigya\b/i.test(title);
    const untruncated = raw || alreadyBranded ? title : `${title} | Vidhigya`;
    const fullTitle = truncate(untruncated, 60);
    const prevTitle = document.title;
    document.title = fullTitle;

    const trimmedDesc = truncate(description, 160);
    setMetaTag("name", "description", trimmedDesc);
    setMetaTag("property", "og:type", og);
    setMetaTag("property", "og:title", fullTitle);
    setMetaTag("property", "og:description", trimmedDesc);
    setMetaTag("name", "twitter:title", fullTitle);
    setMetaTag("name", "twitter:description", trimmedDesc);

    const url = `${SITE_URL}${path ?? window.location.pathname}`;
    setMetaTag("property", "og:url", url);

    // Social previews need an absolute address; uploaded images already are one.
    const preview = image ? new URL(image, `${SITE_URL}/`).href : DEFAULT_IMAGE;
    if (preview) {
      setMetaTag("property", "og:image", preview);
      setMetaTag("name", "twitter:image", preview);
    } else {
      removeMetaTag("property", "og:image");
      removeMetaTag("name", "twitter:image");
    }

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = url;

    if (noindex) {
      setMetaTag("name", "robots", "noindex, nofollow");
    } else {
      removeMetaTag("name", "robots");
    }

    const ldEntries = jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : [];
    const scripts = ldEntries.map((entry) => {
      const script = document.createElement("script");
      script.type = "application/ld+json";
      script.textContent = JSON.stringify(entry);
      document.head.appendChild(script);
      return script;
    });

    return () => {
      document.title = prevTitle;
      removeMetaTag("name", "robots");
      scripts.forEach((s) => s.remove());
      // The next page may have no <Seo>: don't leave it this page's address and summary.
      document.querySelector('link[rel="canonical"]')?.remove();
      removeMetaTag("property", "og:url");
      DEFAULTS.forEach(([attr, key, content]) => {
        if (content) setMetaTag(attr, key, content);
        else removeMetaTag(attr, key);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, description, path, image, noindex, og, JSON.stringify(jsonLd), raw]);

  return null;
}
