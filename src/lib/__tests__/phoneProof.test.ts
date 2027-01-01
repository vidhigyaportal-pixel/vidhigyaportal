import { beforeEach, describe, expect, it, vi } from "vitest";
import { claimPendingPhone, phoneProofFor, savePhoneProof } from "../phoneProof";

describe("phone proof", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.useRealTimers();
  });

  it("is handed out only for the number it was issued for", () => {
    savePhoneProof("9876543210", "token");
    expect(phoneProofFor("9876543210")).toBe("token");
    expect(phoneProofFor("+919876543210")).toBe("token");
    expect(phoneProofFor("9000000000")).toBeUndefined();
  });

  it("expires after fifteen minutes", () => {
    vi.useFakeTimers();
    savePhoneProof("9876543210", "token");
    vi.advanceTimersByTime(16 * 60_000);
    expect(phoneProofFor("9876543210")).toBeUndefined();
  });

  it("is claimed once after sign-in", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    savePhoneProof("9876543210", "token");
    await expect(claimPendingPhone({ rpc })).resolves.toBe(true);
    await expect(claimPendingPhone({ rpc })).resolves.toBe(false);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("claim_verified_phone", { _proof: "token" });
  });

  it("is kept when the call fails", async () => {
    savePhoneProof("9876543210", "token");
    await claimPendingPhone({ rpc: vi.fn().mockResolvedValue({ data: null, error: new Error("offline") }) });
    expect(phoneProofFor("9876543210")).toBe("token");
  });

  it("does nothing without a token", async () => {
    const rpc = vi.fn();
    savePhoneProof("9876543210", undefined);
    await expect(claimPendingPhone({ rpc })).resolves.toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});
