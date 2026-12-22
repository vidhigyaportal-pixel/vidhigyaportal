import { describe, it, expect } from "vitest";
import { parseDocxQuestionsFromHtml } from "./parseDocx";

const p = (t: string) => `<p>${t}</p>`;

describe("parseDocxQuestionsFromHtml — Vidhigya papers", () => {
  it("tags questions with the nearest subject header", () => {
    const html = [
      p("SECTION A: English Language"),
      p("1. Choose the synonym of 'candid'."),
      p("(A) Frank"), p("(B) Secretive"), p("(C) Hostile"), p("(D) Careless"),
      p("Ans. (A)"),
      p("Quantitative Techniques"),
      p("2. What is 2 + 2?"),
      p("(A) 3"), p("(B) 4"), p("(C) 5"), p("(D) 6"),
      p("Ans. (B)"),
    ].join("");
    const { questions } = parseDocxQuestionsFromHtml(html);
    expect(questions).toHaveLength(2);
    expect(questions[0].subject).toBe("English Language");
    expect(questions[1].subject).toBe("Quantitative Techniques");
    expect(questions[1].correctAnswer).toBe(1);
  });

  it("does not treat a Logical Reasoning section as the assertion/reasoning type", () => {
    const html = [
      p("SECTION D: Logical Reasoning"),
      p("1. Which conclusion follows?"),
      p("(A) Only I"), p("(B) Only II"), p("(C) Both"), p("(D) Neither"),
      p("Ans. (C)"),
    ].join("");
    const { questions } = parseDocxQuestionsFromHtml(html);
    expect(questions).toHaveLength(1);
    expect(questions[0].subject).toBe("Logical Reasoning");
    expect(questions[0].type).toBe("mcq-single");
    expect(questions[0].options.map((o) => o.text)).toEqual(["Only I", "Only II", "Both", "Neither"]);
  });

  it("attaches a CLAT-style passage to every question in its group, including later passages", () => {
    const html = [
      p("Legal Reasoning"),
      p("Passage 1"),
      p("The principle of negligence requires a duty of care."),
      p("1. Who owes a duty?"),
      p("(A) A"), p("(B) B"), p("(C) Both"), p("(D) None"),
      p("Ans. (A)"),
      p("2. Is A liable?"),
      p("(A) Yes"), p("(B) No"), p("(C) Maybe"), p("(D) Cannot say"),
      p("Ans. (A)"),
      p("Passage 2"),
      p("Consideration is essential to a contract."),
      p("3. Is the promise enforceable?"),
      p("(A) Yes"), p("(B) No"), p("(C) Maybe"), p("(D) Cannot say"),
      p("Ans. (B)"),
    ].join("");
    const { questions } = parseDocxQuestionsFromHtml(html);
    expect(questions).toHaveLength(3);
    expect(questions[0].stemHtml).toContain("duty of care");
    expect(questions[1].stemHtml).toContain("duty of care");
    expect(questions[2].stemHtml).toContain("Consideration is essential");
    expect(questions[2].stemHtml).not.toContain("duty of care");
    // Passage 2 text must not leak into Q2's solution.
    expect(questions[1].solutionHtml ?? "").not.toContain("Consideration");
    expect(questions.every((q) => q.subject === "Legal Reasoning")).toBe(true);
  });

  it("keeps numerical answers (IPMAT short-answer QA)", () => {
    const html = [
      p("Quantitative Aptitude"),
      p("1. Find x if 3x = 36."),
      p("Ans. 12"),
    ].join("");
    const { questions } = parseDocxQuestionsFromHtml(html);
    expect(questions[0].type).toBe("integer");
    expect(questions[0].correctAnswer).toEqual({ value: 12 });
    expect(questions[0].subject).toBe("Quantitative Aptitude");
  });
});
