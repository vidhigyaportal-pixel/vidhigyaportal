import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MouseEvent } from "react";

const createSignedUrl = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: () => ({ createSignedUrl }) } } }));
vi.mock("@/lib/supabaseEnv", () => ({ getSupabaseUrl: () => "https://proj.supabase.co" }));

import { courseFileLink, courseFilePath } from "../courseFiles";

const stored = "https://proj.supabase.co/storage/v1/object/public/course-resources/c1/t1/My%20notes.pdf";
const click = (button = 0) => ({ button, preventDefault: vi.fn() });

describe("courseFilePath", () => {
  it("takes the object path from a stored public or signed URL", () => {
    expect(courseFilePath(stored)).toBe("c1/t1/My notes.pdf");
    expect(courseFilePath("https://proj.supabase.co/storage/v1/object/sign/course-resources/c1/a.pdf?token=x")).toBe("c1/a.pdf");
  });

  it("leaves other links alone", () => {
    expect(courseFilePath("https://drive.google.com/storage/v1/object/public/course-resources/a.pdf")).toBeNull();
    expect(courseFilePath("https://proj.supabase.co/storage/v1/object/public/educator-uploads/a.pdf")).toBeNull();
    expect(courseFilePath("not a url")).toBeNull();
  });
});

describe("courseFileLink", () => {
  const tab = { opener: {}, location: { href: "" }, close: vi.fn() };
  beforeEach(() => {
    createSignedUrl.mockReset();
    tab.location.href = "";
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
  });

  it("opens a signed URL for a bucket file", async () => {
    createSignedUrl.mockResolvedValue({ data: { signedUrl: "https://signed.example/a" }, error: null });
    const e = click();
    courseFileLink(stored).onClick(e as unknown as MouseEvent);
    expect(e.preventDefault).toHaveBeenCalled();
    await vi.waitFor(() => expect(tab.location.href).toBe("https://signed.example/a"));
    expect(createSignedUrl).toHaveBeenCalledWith("c1/t1/My notes.pdf", 300);
    expect(tab.opener).toBeNull();
  });

  it("closes the tab when the file cannot be signed", async () => {
    createSignedUrl.mockResolvedValue({ data: null, error: { message: "denied" } });
    courseFileLink(stored).onClick(click() as unknown as MouseEvent);
    await vi.waitFor(() => expect(tab.close).toHaveBeenCalled());
  });

  it("does not intercept external links or right-clicks", () => {
    const external = click();
    courseFileLink("https://example.com/a.pdf").onClick(external as unknown as MouseEvent);
    const right = click(2);
    courseFileLink(stored).onAuxClick(right as unknown as MouseEvent);
    expect(external.preventDefault).not.toHaveBeenCalled();
    expect(right.preventDefault).not.toHaveBeenCalled();
    expect(createSignedUrl).not.toHaveBeenCalled();
  });
});
