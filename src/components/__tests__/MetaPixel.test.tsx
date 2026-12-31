import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import MetaPixel from "../MetaPixel";

vi.mock("@/lib/metaPixel", () => ({ META_PIXEL_ID: "123456" }));

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <MetaPixel />
    </MemoryRouter>,
  );

afterEach(() => {
  delete window.fbq;
  delete window._fbq;
  document.getElementById("meta-pixel-script")?.remove();
});

describe("MetaPixel", () => {
  it("stays off on staff pages, so their addresses are never reported", () => {
    open("/admin/staff-0123456789ab");
    expect(window.fbq).toBeUndefined();
    expect(document.getElementById("meta-pixel-script")).toBeNull();
  });

  it("loads on public pages", () => {
    open("/courses");
    expect(window.fbq).toBeDefined();
    expect(document.getElementById("meta-pixel-script")).not.toBeNull();
  });
});
