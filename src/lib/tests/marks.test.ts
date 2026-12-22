import { describe, it, expect } from "vitest";
import { normaliseWrongMarks, remapQuestionMarks } from "./marks";

describe("normaliseWrongMarks", () => {
  it("makes positive penalties negative", () => {
    expect(normaliseWrongMarks(0.25)).toBe(-0.25);
    expect(normaliseWrongMarks("1")).toBe(-1);
  });
  it("keeps negative values and zero", () => {
    expect(normaliseWrongMarks(-1)).toBe(-1);
    expect(Object.is(normaliseWrongMarks(0), 0)).toBe(true);
    expect(Object.is(normaliseWrongMarks("-0"), 0)).toBe(true);
  });
  it("treats junk as 0", () => {
    expect(normaliseWrongMarks("")).toBe(0);
    expect(normaliseWrongMarks("abc")).toBe(0);
    expect(normaliseWrongMarks(undefined)).toBe(0);
    expect(normaliseWrongMarks(null)).toBe(0);
  });
});

describe("remapQuestionMarks", () => {
  const q = (c: number, w: number) => ({ marksCorrect: c, marksWrong: w });

  it("moves questions on the old defaults to the new scheme, leaving custom ones", () => {
    const { questions, updated } = remapQuestionMarks(
      [q(1, -0.25), q(2, -0.5), q(1, -0.25)],
      { correct: 1, wrong: -0.25 },
      { correct: 4, wrong: -1 },
    );
    expect(updated).toBe(2);
    expect(questions).toEqual([q(4, -1), q(2, -0.5), q(4, -1)]);
  });

  it("keeps the current half when the new pattern value is null", () => {
    const { questions, updated } = remapQuestionMarks([q(1, -0.25)], { correct: 1, wrong: -0.25 }, { correct: 3, wrong: null });
    expect(updated).toBe(1);
    expect(questions[0]).toEqual(q(3, -0.25));
  });

  it("normalises a positive new wrong value", () => {
    const { questions } = remapQuestionMarks([q(1, 0)], { correct: 1, wrong: 0 }, { correct: 1, wrong: 0.5 });
    expect(questions[0]).toEqual(q(1, -0.5));
  });

  it("is a no-op when the scheme does not change", () => {
    const input = [q(1, -0.25)];
    const { questions, updated } = remapQuestionMarks(input, { correct: 1, wrong: -0.25 }, { correct: 1, wrong: -0.25 });
    expect(updated).toBe(0);
    expect(questions).toEqual(input);
  });
});
