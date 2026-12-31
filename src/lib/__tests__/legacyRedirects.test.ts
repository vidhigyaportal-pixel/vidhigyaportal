import { describe, expect, it } from "vitest";
import { matchPath } from "react-router-dom";
import { legacyRedirect } from "@/lib/legacyRedirects";
import rules from "@/data/legacyRedirects.json";
import oldPaths from "./fixtures/oldSitePaths.json";
import appSource from "@/App.tsx?raw";
import vercel from "../../../vercel.json";

// Routes declared in App.tsx, minus the catch-all.
const routes = [...appSource.matchAll(/path="(\/[^"*]*)"/g)].map((m) => m[1]);
const isRoute = (path: string) => routes.some((r) => matchPath(r, path));

// How Vercel applies vercel.json: trailing slash removed first, then the first match wins.
const server = (path: string) => {
  const clean = path.replace(/(.)\/$/, "$1");
  const hit = vercel.redirects.find((r) =>
    r.source.endsWith(":path+")
      ? clean.startsWith(r.source.slice(0, -":path+".length))
      : r.source === clean,
  );
  return hit ?? null;
};

describe("legacyRedirect", () => {
  it("sends every crawled old address to a page that exists", () => {
    const lost = oldPaths.filter((p) => !legacyRedirect(p) && !isRoute(p.replace(/(.)\/$/, "$1")));
    expect(lost).toEqual([]);
  });

  it("only redirects to real routes, never to another redirect", () => {
    const targets = [...Object.values(rules.exact), ...rules.prefixes.map((p) => p[1])];
    for (const target of targets) {
      const path = target.split("?")[0];
      expect(isRoute(path), target).toBe(true);
      expect(legacyRedirect(path), target).toBeNull();
    }
  });

  it("ignores case, trailing and doubled slashes", () => {
    expect(legacyRedirect("/CLAT/Programs/Vidhigya-Aspire/")).toBe("/courses?exam=clat");
    expect(legacyRedirect("//indore//")).toBe("/centres/indore");
  });

  it("keeps ad tracking parameters without overriding the target's own", () => {
    expect(legacyRedirect("/new-landing-page/", "?gclid=abc")).toBe("/?gclid=abc");
    expect(legacyRedirect("/clat/", "?exam=x&utm_source=g")).toBe("/courses?exam=clat&utm_source=g");
  });

  it("leaves current pages and blog posts alone", () => {
    for (const p of ["/", "/courses", "/blog/some-post/", "/test-series", "/nonsense", "/constructor"]) {
      expect(legacyRedirect(p), p).toBeNull();
    }
  });

  it("gives the same answers from the server rules, as 301s", () => {
    for (const p of oldPaths) {
      const hit = server(p);
      expect(hit?.destination ?? null, p).toBe(legacyRedirect(p));
      if (hit) expect(hit.statusCode).toBe(301);
    }
  });

  it("loads the app for every other address, but not for missing build files", () => {
    expect(vercel.rewrites).toEqual([{ source: "/((?!assets/).*)", destination: "/index.html" }]);
  });
});
