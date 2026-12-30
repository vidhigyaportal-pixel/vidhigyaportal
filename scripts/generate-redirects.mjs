// Writes vercel.json from the same data the app uses, so old-site addresses get real
// 301s and every other address loads the app.
// Run after editing src/data/legacyRedirects.json: node scripts/generate-redirects.mjs
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const rules = JSON.parse(readFileSync(new URL("src/data/legacyRedirects.json", root), "utf8"));

// Vercel keeps the visitor's query string (ad tracking) on redirects by itself.
const redirect = (source, destination) => ({ source, destination, statusCode: 301 });
const config = {
  trailingSlash: false,
  redirects: [
    ...Object.entries(rules.exact).map(([from, to]) => redirect(from, to)),
    ...rules.prefixes.map(([from, to]) => redirect(`${from}:path+`, to)),
  ],
  rewrites: [{ source: "/(.*)", destination: "/index.html" }],
};

writeFileSync(new URL("vercel.json", root), JSON.stringify(config, null, 2) + "\n");
console.log(`[redirects] ${config.redirects.length} rules written to vercel.json`);
