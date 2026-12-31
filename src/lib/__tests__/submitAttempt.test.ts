import { describe, expect, it, vi } from "vitest";
import { submitAttempt } from "../tests/submitAttempt";

const ok = () => Promise.resolve({ error: null });
const fail = (message: string) => () => Promise.resolve({ error: { message } });

describe("submitAttempt", () => {
  it("returns null when the attempt is saved and scored", async () => {
    expect(await submitAttempt(ok, ok)).toBeNull();
  });

  it("does not score when saving the submission fails", async () => {
    const score = vi.fn(ok);
    expect(await submitAttempt(fail("offline"), score)).toEqual({ message: "offline" });
    expect(score).not.toHaveBeenCalled();
  });

  it("reports a scoring failure", async () => {
    expect(await submitAttempt(ok, fail("boom"))).toEqual({ message: "boom" });
  });
});
