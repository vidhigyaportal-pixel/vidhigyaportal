import { describe, expect, it } from "vitest";
import { normaliseGoal, useAppStore } from "@/store/useAppStore";

describe("normaliseGoal", () => {
  it("keeps Vidhigya streams", () => {
    expect(normaliseGoal("Law UG")).toBe("Law UG");
    expect(normaliseGoal("Management")).toBe("Management");
  });

  it("treats legacy JEE/NEET goals and empty values as unset", () => {
    expect(normaliseGoal("IIT JEE")).toBe("");
    expect(normaliseGoal("NEET")).toBe("");
    expect(normaliseGoal("JEE + NEET")).toBe("");
    expect(normaliseGoal(null)).toBe("");
    expect(normaliseGoal(undefined)).toBe("");
  });

  it("setCurrentGoal stores only known streams", () => {
    useAppStore.getState().setCurrentGoal("IIT JEE");
    expect(useAppStore.getState().currentGoal).toBe("");
    useAppStore.getState().setCurrentGoal("CUET");
    expect(useAppStore.getState().currentGoal).toBe("CUET");
  });
});
