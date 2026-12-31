import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import RichTextEditor from "@/components/RichTextEditor";

// Every source file as text, keyed like "/src/App.tsx".
const sources = import.meta.glob<string>("/src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });

// Imports that are part of the importing chunk (not `import type`, not `import()`).
const STATIC_IMPORT = /^\s*(?:import|export)\s+(?!type\b)(?:[\w$*{}\s,]*?\s+from\s+)?["']([^"']+)["']/gm;

const resolve = (from: string, spec: string) => {
  let base: string;
  if (spec.startsWith("@/")) base = `/src/${spec.slice(2)}`;
  else if (spec.startsWith(".")) base = new URL(spec, `file://${from}`).pathname;
  else return null;
  return ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((ext) => base + ext).find((p) => p in sources) ?? null;
};

/** Files and packages a visitor downloads before any lazy import runs. */
const initialGraph = () => {
  const files = new Set(["/src/main.tsx"]);
  const packages = new Set<string>();
  for (const file of files) {
    for (const [, spec] of sources[file].matchAll(STATIC_IMPORT)) {
      const target = resolve(file, spec);
      if (target) files.add(target);
      else if (!spec.startsWith(".") && !spec.startsWith("@/")) packages.add(spec);
    }
  }
  return { files, packages };
};

describe("initial download", () => {
  const { files, packages } = initialGraph();

  it("finds the app from the entry point", () => {
    expect(files).toContain("/src/App.tsx");
    expect(files).toContain("/src/pages/LandingPage.tsx");
  });

  it("leaves signed-in and sign-in screens for later", () => {
    for (const later of ["StudentLayout", "AdminLayout", "ProtectedAdminRoute", "LoginPage", "SignupPage"]) {
      expect([...files].filter((f) => f.endsWith(`/${later}.tsx`)), later).toEqual([]);
    }
  });

  it("does not pull in heavy libraries", () => {
    const heavy = /^(xlsx|mammoth|jszip|jspdf|jspdf-autotable|html2canvas|recharts|katex|mathlive|papaparse|zod|@tiptap\/)/;
    // katex's stylesheet is loaded globally on purpose; its JavaScript is not.
    expect([...packages].filter((p) => heavy.test(p) && !p.endsWith(".css"))).toEqual([]);
  });
});

describe("on-demand libraries", () => {
  it("load the .docx parsers only when a file is imported", () => {
    for (const file of ["/src/lib/docxImport/parseDocx.ts", "/src/lib/docxImport/parseCommonDocx.ts"]) {
      const specs = [...sources[file].matchAll(STATIC_IMPORT)].map((m) => m[1]);
      expect(specs, file).not.toContain("mammoth");
      expect(specs, file).not.toContain("jszip");
    }
  });

  it("shows the rich text editor, with its content, once it has loaded", async () => {
    render(<RichTextEditor value="<p>Saved description</p>" onChange={() => {}} />);
    expect(screen.getByRole("status", { name: "Loading editor" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Saved description")).toBeInTheDocument(), { timeout: 15_000 });
  }, 20_000);
});
