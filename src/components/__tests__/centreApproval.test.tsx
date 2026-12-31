import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CentreRequestsPanel from "@/components/admin/CentreRequestsPanel";

const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: (...args: unknown[]) => rpc(...args) } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const request = {
  id: "r1", centre_id: "c1", full_name: "Test Student", phone: "+919000000001", email: "s@example.com",
  class_level: "Class 11", target_exam: "Law UG", city: "Indore", created_at: "2026-12-31T10:00:00Z",
};

describe("CentreRequestsPanel", () => {
  beforeEach(() => rpc.mockReset());
  afterEach(cleanup);

  it("renders nothing when there is nothing to decide", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const { container } = render(<CentreRequestsPanel centreNames={new Map()} onApproved={vi.fn()} />);
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("list_centre_join_requests"));
    expect(container).toBeEmptyDOMElement();
  });

  it("approves a request and reloads the list", async () => {
    rpc.mockImplementation((name: string) =>
      Promise.resolve({ data: name === "list_centre_join_requests" ? [request] : null, error: null }));
    const onApproved = vi.fn();
    render(<CentreRequestsPanel centreNames={new Map([["c1", "Indore"]])} onApproved={onApproved} />);
    fireEvent.click(await screen.findByRole("button", { name: /approve/i }));
    await waitFor(() => expect(onApproved).toHaveBeenCalled());
    expect(rpc).toHaveBeenCalledWith("decide_centre_join_request", { _request_id: "r1", _approve: true });
    expect(rpc.mock.calls.filter(([n]) => n === "list_centre_join_requests")).toHaveLength(2);
  });

  it("does not report a student as added when rejecting", async () => {
    rpc.mockImplementation((name: string) =>
      Promise.resolve({ data: name === "list_centre_join_requests" ? [request] : null, error: null }));
    const onApproved = vi.fn();
    render(<CentreRequestsPanel centreNames={new Map()} onApproved={onApproved} />);
    fireEvent.click(await screen.findByRole("button", { name: /reject/i }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("decide_centre_join_request", { _request_id: "r1", _approve: false }));
    expect(onApproved).not.toHaveBeenCalled();
  });

  it("says so when the list cannot be loaded", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    render(<CentreRequestsPanel centreNames={new Map()} onApproved={vi.fn()} />);
    expect(await screen.findByText(/could not load centre requests/i)).toBeInTheDocument();
  });
});
