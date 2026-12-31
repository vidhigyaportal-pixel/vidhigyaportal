import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const signInWithOAuth = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signInWithOAuth: (...args: unknown[]) => signInWithOAuth(...args) } },
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/lib/supabaseEnv", () => ({ getSupabaseUrl: () => "https://x.supabase.co", getSupabaseAnonKey: () => "anon" }));

const settings = (google: boolean) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify({ external: { google } }), { status: 200 }));

// The provider check is cached per page load, so each test loads the module afresh.
const loadButton = async () => (await import("@/components/GoogleSignInButton")).default;

describe("Google sign-in", () => {
  beforeEach(() => {
    vi.resetModules();
    signInWithOAuth.mockReset().mockResolvedValue({ error: null });
    sessionStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows no button while the provider is off", async () => {
    const fetchImpl = settings(false);
    vi.stubGlobal("fetch", fetchImpl);
    const Button = await loadButton();
    const { container } = render(<Button divider="above" label="or" />);
    await waitFor(() => expect(fetchImpl).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it("starts Google sign-in and remembers where to return", async () => {
    vi.stubGlobal("fetch", settings(true));
    const Button = await loadButton();
    render(<Button divider="above" label="or" returnTo="/courses/abc" />);
    fireEvent.click(await screen.findByRole("button", { name: /continue with google/i }));
    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalled());
    expect(signInWithOAuth.mock.calls[0][0].options.redirectTo).toBe(`${window.location.origin}/auth/callback`);
    const { takeReturnPath } = await import("@/lib/googleSignIn");
    expect(takeReturnPath()).toBe("/courses/abc");
    expect(takeReturnPath()).toBeNull();
  });

  it("ignores a saved address that leaves the site", async () => {
    sessionStorage.setItem("vidhigya:oauth_return", "//evil.example");
    const { takeReturnPath } = await import("@/lib/googleSignIn");
    expect(takeReturnPath()).toBeNull();
  });
});
