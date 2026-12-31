import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

// Link previews don't run JavaScript, so the default preview image has to be in index.html,
// with a full address. Without a known site address no tag is written.
function socialImage(mode: string): Plugin {
  return {
    name: "vidhigya-social-image",
    transformIndexHtml() {
      const env = loadEnv(mode, import.meta.dirname, "");
      const vercel = env.VERCEL_PROJECT_PRODUCTION_URL;
      const site = (env.VITE_PUBLIC_SITE_URL || (vercel ? `https://${vercel}` : "")).trim().replace(/\/+$/, "");
      if (!site) return [];
      const content = `${site}/og-image.png`;
      return [
        { tag: "meta", attrs: { property: "og:image", content }, injectTo: "head" },
        { tag: "meta", attrs: { name: "twitter:image", content }, injectTo: "head" },
      ];
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), socialImage(mode)],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
}));
