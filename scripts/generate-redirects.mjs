// Writes vercel.json from the same data the app uses, so old-site addresses get real
// 301s and every other address loads the app. Also sets the response headers.
// Run after editing src/data/legacyRedirects.json: node scripts/generate-redirects.mjs
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const rules = JSON.parse(readFileSync(new URL("src/data/legacyRedirects.json", root), "utf8"));

// Vercel keeps the visitor's query string (ad tracking) on redirects by itself.
const redirect = (source, destination) => ({ source, destination, statusCode: 301 });
const header = (source, headers) => ({
  source,
  headers: Object.entries(headers).map(([key, value]) => ({ key, value })),
});

// Signed-in, payment and utility pages: kept out of search results. Public pages that
// share a prefix (/tests, /live-classes, /courses/:slug, /centres) must not match.
// /admin covers the staff sign-in page without naming its address here.
const NOINDEX = [
  "/:section(admin|dashboard|my-tests|learn|my-live-classes|leaderboard|analytics|my-courses|explore-courses|profile|notifications|settings|login|signup|verify-email|auth|access-denied|unsubscribe|cbt|orders|payments|thank-you|store|center|centre)/:path*",
  "/tests/:slug/:path+",
  "/courses/:slug/learn",
  "/live-classes/:slug",
  "/e-store/checkout",
  "/boost/payment-return",
];

// No Content-Security-Policy: it would have to list Supabase, Cashfree, Jitsi, YouTube,
// Google and Meta, and a missed one breaks the page.
const headers = [
  header("/(.*)", {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  }),
  // Payment return pages are left out in case the payment window loads them in a frame.
  header("/((?!payments/return|boost/payment-return).*)", { "X-Frame-Options": "SAMEORIGIN" }),
  // Public images have fixed names, so cache them for a day; built assets are content-hashed.
  // The two rules must not overlap: they set the same header.
  header("/((?!assets/).*)\\.(png|jpg|jpeg|webp|gif|svg|ico)", {
    "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
  }),
  header("/assets/(.*)", { "Cache-Control": "public, max-age=31536000, immutable" }),
  ...NOINDEX.map((source) => header(source, { "X-Robots-Tag": "noindex, nofollow" })),
];

const config = {
  trailingSlash: false,
  redirects: [
    ...Object.entries(rules.exact).map(([from, to]) => redirect(from, to)),
    ...rules.prefixes.map(([from, to]) => redirect(`${from}:path+`, to)),
  ],
  // A missing /assets file must be a 404: the app page served (and cached) under a
  // script's address would break visitors who still have an older build open.
  rewrites: [{ source: "/((?!assets/).*)", destination: "/index.html" }],
  headers,
};

writeFileSync(new URL("vercel.json", root), JSON.stringify(config, null, 2) + "\n");
console.log(`[redirects] ${config.redirects.length} rules written to vercel.json`);
