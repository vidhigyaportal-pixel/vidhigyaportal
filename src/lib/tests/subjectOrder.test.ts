import { describe, it, expect } from "vitest";
import { sortSubjects } from "./subjectOrder";

describe("sortSubjects", () => {
  it("follows the exam pattern's section order", () => {
    expect(
      sortSubjects(["Quantitative Techniques", "Legal Reasoning", "English Language"], "clat"),
    ).toEqual(["English Language", "Legal Reasoning", "Quantitative Techniques"]);
    expect(
      sortSubjects(["Verbal Ability", "Logical Reasoning & DI", "Quantitative Aptitude"], "ipmat-rohtak"),
    ).toEqual(["Quantitative Aptitude", "Logical Reasoning & DI", "Verbal Ability"]);
  });
  it("puts known subjects before unknown ones, unknown alphabetically", () => {
    expect(sortSubjects(["Zeta", "Alpha", "Legal Reasoning"], null)).toEqual(["Legal Reasoning", "Alpha", "Zeta"]);
  });
  it("de-duplicates", () => {
    expect(sortSubjects(new Set(["Torts", "Torts"]), "clat-pg")).toEqual(["Torts"]);
  });
});
