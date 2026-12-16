import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import AdminEnquiriesPage from "@/pages/AdminEnquiriesPage";
import AdminLandingPage from "@/pages/AdminLandingPage";
import LandingNewPage from "@/pages/LandingNewPage";
import { SITE_URL } from "@/components/Seo";
import type { LandingConfig } from "@/lib/landingSchemas";

const database = vi.hoisted(() => ({
  campaign: null as LandingConfig | null,
  enquiries: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ isSuperAdmin: true }) }));
vi.mock("@/lib/metaPixel", () => ({ trackMetaEvent: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from(table: string) {
      let publishedOnly = false;
      const query = {
        select: () => query,
        eq: (field: string) => {
          if (field === "is_published") publishedOnly = true;
          return query;
        },
        order: () => table === "centres" ? Promise.resolve({ data: [] }) : query,
        neq: () => Promise.resolve({ data: database.enquiries }),
        maybeSingle: async () => ({
          data: publishedOnly && !database.campaign?.is_published ? null : database.campaign,
        }),
        upsert: async (config: LandingConfig) => {
          database.campaign = config;
          return { error: null };
        },
        insert: async (lead: Record<string, unknown>) => {
          database.enquiries.push({
            ...lead, id: "lead-1", status: "new", created_at: "2026-12-12T09:00:00Z", centre: null,
          });
          return { error: null };
        },
      };
      return query;
    },
  },
}));

const renderPage = (page: React.ReactNode) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{page}</MemoryRouter>
  </QueryClientProvider>,
);

afterEach(() => {
  database.campaign = null;
  database.enquiries = [];
  window.history.replaceState({}, "", "/");
});

it("publishes a campaign, sets its canonical URL, and shows tagged submissions in Enquiry Management", async () => {
  let page = renderPage(<AdminLandingPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Save" }));
  await screen.findByRole("button", { name: "Save" });
  expect(database.campaign?.is_published).toBe(false);
  page.unmount();

  page = renderPage(<LandingNewPage />);
  await screen.findByRole("heading", { name: "Coming soon" });
  expect(document.querySelector('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  page.unmount();

  page = renderPage(<AdminLandingPage />);
  fireEvent.click(await screen.findByRole("switch", { name: "Publish campaign on save" }));
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("link", { name: "View live page" })).toHaveAttribute("href", "/new");
  page.unmount();

  window.history.replaceState({}, "", "/new?utm_source=search&utm_medium=cpc&utm_campaign=law-admissions");
  page = renderPage(<LandingNewPage />);
  await screen.findByRole("heading", { name: "Study with Vidhigya" });
  expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute("href", `${SITE_URL}/new`);
  fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: "Campaign Test" } });
  fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: "9876543210" } });
  fireEvent.change(screen.getByLabelText("Target exam or programme"), { target: { value: "CLAT" } });
  fireEvent.click(screen.getByRole("button", { name: "Register Now" }));
  await screen.findByRole("heading", { name: "You're in!" });
  page.unmount();

  renderPage(<AdminEnquiriesPage />);
  fireEvent.click(await screen.findByText("Campaign Test"));
  expect(screen.getByText("UTM campaign")).toBeInTheDocument();
  expect(screen.getAllByText("law-admissions")).toHaveLength(2);
  expect(screen.getByText("search", { exact: true })).toBeInTheDocument();
  expect(screen.getByText("cpc")).toBeInTheDocument();
  expect(screen.getAllByText("CLAT")).toHaveLength(2);
});
