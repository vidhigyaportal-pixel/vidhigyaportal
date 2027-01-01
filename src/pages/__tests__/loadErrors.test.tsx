/** A failed request must say so, with a retry, and never look like an empty list. */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import BlogsListPage from "@/pages/BlogsListPage";
import StorePage from "@/pages/StorePage";
import CbtLiveTestsPage from "@/pages/CbtLiveTestsPage";

let failing = false;
let rpcFailing = false;
const signOut = vi.fn();

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => {
  const builder = (table: string) => {
    const result = () =>
      failing
        ? { data: null, error: { message: "offline" } }
        : { data: table === "user_roles" ? { role: "student" } : [], error: null };
    const b: any = {};
    for (const method of ["select", "eq", "in", "is", "or", "order", "limit"]) b[method] = () => b;
    b.maybeSingle = async () => result();
    b.then = (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(result()).then(ok, bad);
    return b;
  };
  return {
    supabase: {
      from: (table: string) => builder(table),
      rpc: async () => (rpcFailing ? { data: null, error: { message: "offline" } } : { data: [], error: null }),
      auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }), signOut: () => signOut() },
    },
  };
});

const renderPage = (page: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  );

const retry = () => fireEvent.click(screen.getByRole("button", { name: /retry/i }));

describe("list screens when loading fails", () => {
  beforeEach(() => {
    failing = false;
    rpcFailing = false;
    signOut.mockClear();
  });

  it("blog: shows the failure, then the list after a retry", async () => {
    failing = true;
    renderPage(<BlogsListPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("We could not load the blog posts.");
    expect(screen.queryByText(/no posts yet/i)).not.toBeInTheDocument();

    failing = false;
    retry();
    expect(await screen.findByText(/no posts yet/i)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("course store: the same for a screen using a query hook", async () => {
    failing = true;
    renderPage(<StorePage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("We could not load the courses.");
    expect(screen.queryByText(/no courses found/i)).not.toBeInTheDocument();

    failing = false;
    retry();
    expect(await screen.findByText(/no courses found/i)).toBeInTheDocument();
  });

  it("CBT kiosk: does not say there are no tests when the request failed", async () => {
    rpcFailing = true;
    renderPage(<CbtLiveTestsPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("We could not load your tests.");
    expect(screen.queryByText(/no tests scheduled/i)).not.toBeInTheDocument();

    rpcFailing = false;
    retry();
    expect(await screen.findByText(/no tests scheduled/i)).toBeInTheDocument();
  });

  it("CBT kiosk: a failed role check keeps the student signed in", async () => {
    failing = true;
    renderPage(<CbtLiveTestsPage />);

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    await waitFor(() => expect(signOut).not.toHaveBeenCalled());
  });
});
