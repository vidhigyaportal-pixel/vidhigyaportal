import { render } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import robots from "../../../public/robots.txt?raw";
import sitemapScript from "../../../scripts/generate-sitemap.mjs?raw";
import vercel from "../../../vercel.json";

const meta = (selector: string) => document.querySelector(selector)?.getAttribute("content") ?? null;
const canonical = () => document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null;

describe("<Seo>", () => {
  let Seo: typeof import("@/components/Seo").default;

  beforeAll(async () => {
    // Stand in for index.html's site-wide tags, which the component reads when first loaded.
    document.head.innerHTML = `
      <meta name="description" content="Site description">
      <meta property="og:image" content="https://site.test/og-image.png">`;
    Seo = (await import("@/components/Seo")).default;
  });

  it("sets the page's own tags and keeps the default preview image", () => {
    const { unmount } = render(<Seo title="Admissions" description="How to join." path="/admissions" />);
    expect(document.title).toBe("Admissions | Vidhigya");
    expect(meta('meta[name="description"]')).toBe("How to join.");
    expect(canonical()).toMatch(/\/admissions$/);
    expect(meta('meta[property="og:image"]')).toBe("https://site.test/og-image.png");
    expect(meta('meta[name="robots"]')).toBeNull();
    unmount();
  });

  it("leaves nothing of the previous page behind", () => {
    const { unmount } = render(<Seo title="Login" description="Sign in." path="/login" image="/a.png" noindex />);
    expect(meta('meta[name="robots"]')).toBe("noindex, nofollow");
    expect(meta('meta[property="og:image"]')).toMatch(/^https?:\/\/.+\/a\.png$/);
    unmount();
    expect(meta('meta[name="robots"]')).toBeNull();
    expect(canonical()).toBeNull();
    expect(meta('meta[property="og:url"]')).toBeNull();
    expect(meta('meta[name="description"]')).toBe("Site description");
    expect(meta('meta[property="og:image"]')).toBe("https://site.test/og-image.png");
  });
});

// The subset of Vercel's path syntax that vercel.json uses.
const toRegExp = (source: string) =>
  new RegExp(
    `^${source
      .replace(/:\w+\(([^)]*)\)/g, "($1)")
      .replace(/\/:\w+\*/g, "(?:/.*)?")
      .replace(/\/:\w+\+/g, "/.+")
      .replace(/:\w+/g, "[^/]+")}$`,
  );

const headersFor = (path: string) =>
  Object.fromEntries(
    vercel.headers.filter((h) => toRegExp(h.source).test(path)).flatMap((h) => h.headers.map((x) => [x.key, x.value])),
  );

const sitemapPaths = [...sitemapScript.matchAll(/\{ path: "([^"]+)"/g)].map((m) => m[1]);

describe("search engine rules", () => {
  it("lists the public pages in the sitemap and lets all of them be indexed", () => {
    expect(sitemapPaths.length).toBeGreaterThan(15);
    const pages = [...sitemapPaths, "/courses/x", "/centres/indore", "/centres/indore/updates/1", "/blog/x",
      "/test-series/x", "/e-store/x", "/e-store/pack/x", "/about/x", "/new"];
    for (const path of pages) expect(headersFor(path)["X-Robots-Tag"], path).toBeUndefined();
  });

  it("marks private pages noindex", () => {
    for (const path of ["/admin", "/admin/dashboard", "/admin/tests/x/result", "/dashboard", "/login", "/signup",
      "/cbt", "/cbt/tests", "/orders", "/e-store/checkout", "/payments/return", "/thank-you/course",
      "/tests/x/take", "/tests/x/result/1", "/courses/x/learn", "/live-classes/x", "/my-courses/x", "/profile"]) {
      expect(headersFor(path)["X-Robots-Tag"], path).toBe("noindex, nofollow");
    }
  });

  it("does not reveal where staff sign in", () => {
    // robots.txt and the sitemap are public.
    expect(robots).not.toMatch(/admin|VITE_ADMIN/i);
    expect(sitemapScript).not.toMatch(/admin|ADMIN_LOGIN/i);
    expect(robots).toContain("Sitemap: https://www.vidhigya.com/sitemap.xml");
  });

  it("caches only content-hashed files for good", () => {
    expect(headersFor("/assets/index-abc.js")["Cache-Control"]).toContain("immutable");
    expect(headersFor("/assets/photo-abc.jpg")["Cache-Control"]).toContain("immutable");
    expect(headersFor("/logo.png")["Cache-Control"]).not.toContain("immutable");
    expect(headersFor("/gallery/images")["Cache-Control"]).toBeUndefined();
    expect(headersFor("/")["Cache-Control"]).toBeUndefined();
  });

  it("sets safe security headers without breaking payment return", () => {
    expect(headersFor("/")).toMatchObject({ "X-Content-Type-Options": "nosniff", "X-Frame-Options": "SAMEORIGIN" });
    expect(headersFor("/payments/return")["X-Frame-Options"]).toBeUndefined();
    expect(JSON.stringify(vercel.headers)).not.toContain("Content-Security-Policy");
  });
});
