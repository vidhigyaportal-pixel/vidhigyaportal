import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

const signIn = vi.fn();
const toastError = vi.fn();
vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ signIn, session: null, user: null, isStaff: false, isCenterAdmin: false, roleReady: true, loading: false }),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("sonner", () => ({ toast: { error: (...args: unknown[]) => toastError(...args), success: vi.fn() } }));
vi.mock("@/components/GoogleSignInButton", () => ({ default: () => null }));
vi.mock("@/components/Seo", () => ({ default: () => null }));

import LoginPage from "@/pages/LoginPage";

const open = () => {
  render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
  );
  fireEvent.click(screen.getByRole("button", { name: /sign in with email and password/i }));
};

describe("student email sign-in", () => {
  afterEach(() => {
    cleanup();
    signIn.mockReset();
    toastError.mockReset();
  });

  it("signs in with the typed email and password", async () => {
    signIn.mockResolvedValue({ error: null });
    open();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: " student@example.com " } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret-pass" } });
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }));
    await waitFor(() => expect(signIn).toHaveBeenCalledWith("student@example.com", "secret-pass"));
    expect(toastError).not.toHaveBeenCalled();
  });

  it("shows why a sign-in failed", async () => {
    signIn.mockResolvedValue({ error: "Invalid login credentials" });
    open();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "student@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Sign-in failed", { description: "Invalid login credentials" }));
  });

  it("asks for both fields and can go back to mobile OTP", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }));
    expect(signIn).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /sign in with mobile otp/i }));
    expect(screen.getByRole("button", { name: /send otp/i })).toBeInTheDocument();
  });
});
