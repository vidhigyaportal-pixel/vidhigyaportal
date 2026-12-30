// One-off migration: exports the old WordPress blog (read-only, public API) to
// posts.json and import-blog.sql, keeping every slug so /blog/<slug>/ still works.
// Usage: node scripts/export-wp-blog.mjs <output folder>
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const API = "https://vidhigya.com/blog/wp-json/wp/v2/posts";
const out = process.argv[2];
if (!out) throw new Error("Usage: node scripts/export-wp-blog.mjs <output folder>");
mkdirSync(out, { recursive: true });

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…" };
const decode = (s) =>
  s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, e) => {
    if (e[0] !== "#") return NAMED[e.toLowerCase()] ?? all;
    return String.fromCodePoint(parseInt(e.slice(e[1].toLowerCase() === "x" ? 2 : 1), e[1].toLowerCase() === "x" ? 16 : 10));
  });
const text = (html) => decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

// The app's sanitiser removes iframes, so keep embedded videos and documents as links.
const embedsToLinks = (html) =>
  html.replace(/<iframe\b[^>]*?\ssrc=(["'])(.*?)\1[^>]*>[\s\S]*?<\/iframe>/gi, (all, quote, src) => {
    const url = src.startsWith("//") ? `https:${src}` : src;
    if (!/^https?:\/\//i.test(url)) return "";
    const video = url.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})/);
    const href = video ? `https://www.youtube.com/watch?v=${video[1]}` : url;
    return `<p><a href="${href.replace(/"/g, "%22")}" target="_blank" rel="noopener noreferrer">${video ? "Watch the video" : "Open the embedded content"}</a></p>`;
  });

const posts = [];
for (let page = 1, pages = 1; page <= pages; page++) {
  const res = await fetch(`${API}?per_page=50&page=${page}&_embed=wp:featuredmedia,wp:term`, {
    headers: { "User-Agent": "site-migration-check" },
    signal: AbortSignal.timeout(120000),
  });
  if (!res.ok) throw new Error(`Page ${page}: HTTP ${res.status}`);
  pages = Number(res.headers.get("x-wp-totalpages") || 1);
  for (const p of await res.json()) {
    const excerpt = text(p.excerpt?.rendered ?? "").replace(/\s*\[(…|\.\.\.)\]$/, "…");
    posts.push({
      slug: decodeURIComponent(p.slug),
      title: text(p.title.rendered),
      excerpt: excerpt.slice(0, 300),
      content_html: embedsToLinks(p.content.rendered),
      cover_image_url: p._embedded?.["wp:featuredmedia"]?.[0]?.source_url ?? null,
      tags: (p._embedded?.["wp:term"] ?? []).flat().filter((t) => t.taxonomy === "post_tag").map((t) => decode(t.name)),
      published_at: `${p.date_gmt}Z`,
    });
  }
  console.log(`page ${page}/${pages}: ${posts.length} posts`);
}

const q = (v) => (v === null ? "NULL" : `'${String(v).replace(/\u0000/g, "").replace(/'/g, "''")}'`);
const rows = posts.map(
  (p) =>
    `INSERT INTO public.blog_posts (slug, title, excerpt, content_html, cover_image_url, tags, status, published_at, author_name, created_at) VALUES (` +
    `${q(p.slug)}, ${q(p.title)}, ${q(p.excerpt)}, ${q(p.content_html)}, ${q(p.cover_image_url)}, ` +
    `ARRAY[${p.tags.map(q).join(",")}]::text[], 'published', ${q(p.published_at)}, 'Vidhigya', ${q(p.published_at)}) ` +
    `ON CONFLICT (slug) DO NOTHING;`,
);
const media = new Set();
for (const p of posts) {
  for (const m of `${p.cover_image_url ?? ""} ${p.content_html}`.matchAll(/https?:\/\/(?:www\.)?vidhigya\.com\/[^"'\s)<>,]*wp-content\/uploads\/[^"'\s)<>,]+/g)) {
    media.add(m[0]);
  }
}
writeFileSync(join(out, "posts.json"), JSON.stringify(posts));
writeFileSync(join(out, "import-blog.sql"), `BEGIN;\n${rows.join("\n")}\nCOMMIT;\n`);
writeFileSync(join(out, "media-urls.txt"), [...media].sort().join("\n") + "\n");
console.log(`posts ${posts.length}, unique slugs ${new Set(posts.map((p) => p.slug)).size}, media files referenced ${media.size}`);
