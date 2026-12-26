import { describe, expect, it } from "vitest";
import { courseStream, matchesStream, streamForExam } from "@/lib/examStream";

describe("examStream", () => {
  it("resolves exam labels, codes and stream names exactly", () => {
    expect(streamForExam("CLAT")).toBe("Law UG");
    expect(streamForExam("CUET (UG)")).toBe("CUET");
    expect(streamForExam("cuet-ug")).toBe("CUET");
    expect(streamForExam("CLAT PG")).toBe("Law PG");
    expect(streamForExam("NPAT (NMIMS)")).toBe("Management");
    expect(streamForExam("Law UG")).toBe("Law UG");
    expect(streamForExam("JEE Main")).toBeNull();
    expect(streamForExam(null)).toBeNull();
  });

  it("falls back to text hints for courses, PG before UG", () => {
    expect(courseStream({ target_exam: null, name: "CLAT PG Crash Course" })).toBe("Law PG");
    expect(courseStream({ target_exam: "IPMAT", name: "x" })).toBe("Management");
    expect(courseStream({ target_exam: "AILET", name: "x" })).toBe("Law UG");
    expect(courseStream({ target_exam: "Mixed", name: "General" })).toBeNull();
  });

  it("filters catalogue items by stream", () => {
    expect(matchesStream("IPMAT Indore", "Management")).toBe(true);
    expect(matchesStream("IPMAT Indore", "Law UG")).toBe(false);
    expect(matchesStream(null, "All")).toBe(true);
    expect(matchesStream(null, "CUET")).toBe(false);
    expect(matchesStream("Mixed", "CUET")).toBe(false);
  });
});
