import { describe, it, expect } from "vitest";
import { optionLabel, resolveOptionStyle } from "./optionLabel";

describe("resolveOptionStyle", () => {
  it("honours an explicit override", () => {
    expect(resolveOptionStyle({ option_label_style: "numeric", exam_pattern: "clat" })).toBe("numeric");
    expect(resolveOptionStyle({ option_label_style: "alpha", exam_pattern: "ipmat-indore" })).toBe("alpha");
  });
  it("follows the exam pattern's optionStyle on Auto", () => {
    expect(resolveOptionStyle({ option_label_style: null, exam_pattern: "clat" })).toBe("alpha");
    expect(resolveOptionStyle({ option_label_style: "auto", exam_pattern: "ipmat-indore" })).toBe("alpha");
  });
  it("falls back to alpha for unknown/legacy patterns", () => {
    expect(resolveOptionStyle({ exam_pattern: "boost" })).toBe("alpha");
    expect(resolveOptionStyle(null)).toBe("alpha");
  });
});

describe("optionLabel", () => {
  it("renders both styles", () => {
    expect(optionLabel(0, "alpha")).toBe("A");
    expect(optionLabel(3, "numeric")).toBe("4");
  });
});
