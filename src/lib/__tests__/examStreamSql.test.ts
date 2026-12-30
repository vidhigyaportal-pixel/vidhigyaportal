import { describe, expect, it } from "vitest";
import { EXAM_PATTERNS } from "@/lib/examPattern";
import sql from "../../../supabase/migrations/20261230110000_protect_self_service_writes.sql?raw";

// Notifications match streams in SQL, so exam_stream() must know every exam the app knows.
describe("exam_stream() SQL mapping", () => {
  const map = new Map<string, string>();
  for (const [, list, stream] of sql.matchAll(/WHEN e IN \((.*)\) THEN '([^']+)'/g)) {
    for (const [, name] of list.matchAll(/'([^']+)'/g)) map.set(name, stream);
  }

  it("maps every exam code, label and stream", () => {
    for (const exam of EXAM_PATTERNS) {
      for (const key of [exam.code, exam.label, exam.stream]) {
        expect(map.get(key.toLowerCase()), key).toBe(exam.stream);
      }
    }
  });
});
