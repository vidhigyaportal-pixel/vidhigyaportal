// Generates public/sitemap.xml from static routes + published DB content
// (courses, centres, test series, blog posts, leadership profiles).
// Run automatically as part of `npm run build`; can also be run standalone
// via `npm run generate:sitemap`.
import { createClient } from "@supabase/supabase-js";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

// Minimal .env loader — avoids adding a dotenv dependency just for this script.
// Variables already set win, then .env.local, then .env (the same order Vite uses).
function loadEnv(file) {
  const envPath = resolve(root, file);
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!(key in process.env)) process.env[key] = value;
  }
}
loadEnv(".env.local");
loadEnv(".env");

function readEnv(value) {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

// On Vercel, fall back to the project's production domain (a system variable, without the protocol).
const vercelDomain = readEnv(process.env.VERCEL_PROJECT_PRODUCTION_URL);
const SITE_URL = readEnv(process.env.VITE_PUBLIC_SITE_URL) || (vercelDomain ? `https://${vercelDomain}` : undefined);
const SUPABASE_URL = readEnv(process.env.VITE_SUPABASE_URL);
const SUPABASE_KEY =
  readEnv(process.env.VITE_SUPABASE_PUBLISHABLE_KEY) ||
  readEnv(process.env.VITE_SUPABASE_ANON_KEY);

const STATIC_ROUTES = [
  { path: "/", priority: 1.0, changefreq: "daily" },
  { path: "/courses", priority: 0.9, changefreq: "daily" },
  { path: "/tests", priority: 0.7, changefreq: "weekly" },
  { path: "/test-series", priority: 0.9, changefreq: "daily" },
  { path: "/live-classes", priority: 0.6, changefreq: "weekly" },
  { path: "/pricing", priority: 0.6, changefreq: "monthly" },
  { path: "/admissions", priority: 0.7, changefreq: "weekly" },
  { path: "/association", priority: 0.4, changefreq: "monthly" },
  { path: "/about", priority: 0.8, changefreq: "monthly" },
  { path: "/career", priority: 0.4, changefreq: "monthly" },
  { path: "/contact", priority: 0.6, changefreq: "monthly" },
  { path: "/centres", priority: 0.8, changefreq: "weekly" },
  { path: "/achievements", priority: 0.7, changefreq: "weekly" },
  { path: "/gallery/images", priority: 0.3, changefreq: "monthly" },
  { path: "/gallery/videos", priority: 0.3, changefreq: "monthly" },
  { path: "/gallery/achievements", priority: 0.3, changefreq: "monthly" },
  { path: "/alumni", priority: 0.4, changefreq: "monthly" },
  { path: "/e-store", priority: 0.5, changefreq: "weekly" },
  { path: "/blog", priority: 0.6, changefreq: "daily" },
  { path: "/privacy", priority: 0.2, changefreq: "yearly" },
  { path: "/terms", priority: 0.2, changefreq: "yearly" },
  { path: "/delete-account", priority: 0.2, changefreq: "yearly" },
  { path: "/refund-policy", priority: 0.2, changefreq: "yearly" },
  { path: "/disclaimer", priority: 0.2, changefreq: "yearly" },
];

// Centre pages fall back to the list in src/data/centres.ts when the database has
// none, so list those too. Same slug rule as make() in that file.
function staticCentreSlugs() {
  const source = readFileSync(resolve(root, "src/data/centres.ts"), "utf8");
  return [...source.matchAll(/^\s*make\("([^"]+)"/gm)].map((m) =>
    m[1].toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
  );
}

function urlEntry(path, lastmod, priority = 0.5, changefreq = "weekly") {
  const loc = new URL(path, SITE_URL).href;
  return [
    "  <url>",
    `    <loc>${loc.replace(/&/g, "&amp;")}</loc>`,
    lastmod ? `    <lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : null,
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority.toFixed(1)}</priority>`,
    "  </url>",
  ]
    .filter(Boolean)
    .join("\n");
}

async function main() {
  if (!SITE_URL) {
    console.warn("[sitemap] No sitemap written: set VITE_PUBLIC_SITE_URL to generate the sitemap for this deployment.");
    return;
  }

  const entries = STATIC_ROUTES.map((r) => urlEntry(r.path, null, r.priority, r.changefreq));

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.warn(
      "[sitemap] VITE_SUPABASE_URL and a Supabase key (VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_ANON_KEY) not set — writing static-only sitemap.",
    );
  } else {
    const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

    // A failed query leaves those pages out; say so in the build log instead of staying silent.
    const logged = (table, query) =>
      query.then((result) => {
        if (result.error) console.warn(`[sitemap] ${table} skipped: ${result.error.message}`);
        return result;
      });

    const [
      { data: courses }, { data: centres }, { data: series }, { data: posts }, { data: leaders }, { data: campaign },
      { data: books }, { data: packs },
    ] =
      await Promise.all([
        logged("courses", supabase.from("courses").select("slug, updated_at").eq("is_published", true)),
        logged("centres", supabase.from("centres").select("slug, updated_at").eq("is_suspended", false)),
        logged("test_series", supabase.from("test_series").select("slug, updated_at").eq("is_published", true)),
        logged("blog_posts", supabase.from("blog_posts").select("slug, updated_at").eq("status", "published")),
        logged("leadership_profiles", supabase.from("leadership_profiles").select("slug, updated_at").eq("is_active", true)),
        logged("landing_page_config", supabase.from("landing_page_config").select("updated_at").eq("id", "default").eq("is_published", true).maybeSingle()),
        logged("books", supabase.from("books").select("slug, updated_at").eq("is_published", true)),
        logged("module_packs", supabase.from("module_packs").select("slug, updated_at").eq("is_published", true)),
      ]);

    (courses ?? []).forEach((c) => entries.push(urlEntry(`/courses/${c.slug}`, c.updated_at, 0.7, "weekly")));
    (centres ?? []).forEach((c) => entries.push(urlEntry(`/centres/${c.slug}`, c.updated_at, 0.7, "weekly")));
    if (!centres?.length) staticCentreSlugs().forEach((slug) => entries.push(urlEntry(`/centres/${slug}`, null, 0.7, "monthly")));
    (series ?? []).forEach((s) => entries.push(urlEntry(`/test-series/${s.slug}`, s.updated_at, 0.7, "weekly")));
    (posts ?? []).forEach((p) => entries.push(urlEntry(`/blog/${p.slug}`, p.updated_at, 0.5, "monthly")));
    (leaders ?? []).forEach((l) => entries.push(urlEntry(`/about/${l.slug}`, l.updated_at, 0.5, "monthly")));
    (books ?? []).forEach((b) => entries.push(urlEntry(`/e-store/${b.slug}`, b.updated_at, 0.5, "monthly")));
    (packs ?? []).forEach((p) => entries.push(urlEntry(`/e-store/pack/${p.slug}`, p.updated_at, 0.5, "monthly")));
    if (campaign) entries.push(urlEntry("/new", campaign.updated_at, 0.8, "weekly"));

    console.log(
      `[sitemap] ${courses?.length ?? 0} courses, ${centres?.length ?? 0} centres, ${series?.length ?? 0} test series, ${posts?.length ?? 0} blog posts, ${leaders?.length ?? 0} leadership profiles, ${books?.length ?? 0} books, ${packs?.length ?? 0} packs.`,
    );
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;
  const outPath = resolve(root, "public", "sitemap.xml");
  writeFileSync(outPath, xml, "utf8");
  console.log(`[sitemap] Wrote ${entries.length} URLs to ${outPath}`);
}

main().catch((err) => {
  console.error("[sitemap] Failed:", err);
  process.exit(1);
});
