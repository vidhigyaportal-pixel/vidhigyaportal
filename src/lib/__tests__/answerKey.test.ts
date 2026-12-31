import { describe, expect, it } from "vitest";
import { answerKeyState } from "../tests/answerKey";

describe("answerKeyState", () => {
  it("is ready when the database returns the key", () => {
    expect(answerKeyState(null)).toBe("ready");
  });

  it("waits for release when the database says so", () => {
    expect(answerKeyState({ message: "Answers are available once results are released" })).toBe("awaiting-release");
  });

  it("treats any other failure as unavailable", () => {
    expect(answerKeyState({ message: "Failed to fetch" })).toBe("unavailable");
  });
});
