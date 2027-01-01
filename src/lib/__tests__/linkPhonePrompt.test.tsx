import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const { rpc, profile } = vi.hoisted(() => ({
  rpc: vi.fn(),
  profile: { data: null as null | { phone_e164: string; phone_verified: boolean } },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => profile }) }) }),
  },
}));

import { LinkPhonePrompt } from "@/components/LinkPhonePrompt";
import { pendingPhone, savePhoneProof } from "@/lib/phoneProof";

describe("LinkPhonePrompt", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    rpc.mockReset().mockResolvedValue({ data: true, error: null });
    profile.data = null;
    savePhoneProof("9876543210", "token");
  });

  it("links only after the user agrees", async () => {
    render(<LinkPhonePrompt userId="u1" role="student" kiosk={false} />);
    await screen.findByText("Link +91 9876543210 to this account?");
    expect(rpc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Link number" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("claim_verified_phone", { _proof: "token" }));
  });

  it("forgets the token when the user declines", async () => {
    render(<LinkPhonePrompt userId="u1" role="student" kiosk={false} />);
    fireEvent.click(await screen.findByRole("button", { name: "Do not link" }));
    expect(pendingPhone()).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("never asks staff or a kiosk session", () => {
    for (const props of [{ role: "admin", kiosk: false }, { role: "center_admin", kiosk: false }, { role: "student", kiosk: true }]) {
      savePhoneProof("9876543210", "token");
      const view = render(<LinkPhonePrompt userId="u1" {...props} />);
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(pendingPhone()).toBeNull();
      view.unmount();
    }
  });

  it("waits for the role before doing anything", () => {
    render(<LinkPhonePrompt userId="u1" role={null} kiosk={false} />);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(pendingPhone()).toBe("9876543210");
  });

  it("does not ask when the number is already linked", async () => {
    profile.data = { phone_e164: "+919876543210", phone_verified: true };
    render(<LinkPhonePrompt userId="u1" role="student" kiosk={false} />);
    await waitFor(() => expect(pendingPhone()).toBeNull());
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});
