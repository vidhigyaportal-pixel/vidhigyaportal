import { describe, expect, it } from "vitest";
import { awaitingQuestions, nextQuestionCheckMs } from "../testOpening";

const now = Date.parse("2027-01-10T10:00:00Z");
const at = (mins: number) => new Date(now + mins * 60_000).toISOString();

describe("awaitingQuestions", () => {
  it("waits before and just after the opening time", () => {
    expect(awaitingQuestions(at(60), now)).toBe(true);
    expect(awaitingQuestions(at(-5), now)).toBe(true);
  });
  it("does not wait for a test without a start time, or long after it", () => {
    expect(awaitingQuestions(null, now)).toBe(false);
    expect(awaitingQuestions("not a date", now)).toBe(false);
    expect(awaitingQuestions(at(-30), now)).toBe(false);
  });
});

describe("nextQuestionCheckMs", () => {
  it("never waits longer than half a minute, nor asks in a tight loop", () => {
    expect(nextQuestionCheckMs(at(600), now, 0)).toBe(30_000);
    expect(nextQuestionCheckMs(at(-2), now, 0)).toBe(3_000);
  });
  it("aims for the release time, spread by a random delay", () => {
    expect(nextQuestionCheckMs(at(1.25), now, 0)).toBe(15_000);
    expect(nextQuestionCheckMs(at(1.25), now, 1)).toBe(18_000);
  });
});
