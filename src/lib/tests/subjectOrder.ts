import { SUBJECTS } from "@/lib/constants";
import { examPatternByCode } from "@/lib/examPattern";

/**
 * Sorts subject names for result tables / reports. Subjects always come from the
 * test's own data; this only orders them: the exam pattern's section order first
 * (e.g. CLAT: English, CA & GK, Legal, Logical, Quant), then the portal's subject
 * order (stream by stream), then anything else (legacy / custom) alphabetically.
 */
export const sortSubjects = (
  subjects: Iterable<string>,
  examPattern?: string | null,
): string[] => {
  const sectionOrder = examPatternByCode(examPattern)?.sections.map((s) => s.name) ?? [];
  const rank = (s: string) => {
    const i = sectionOrder.indexOf(s);
    if (i !== -1) return i;
    const j = SUBJECTS.indexOf(s);
    return j !== -1 ? sectionOrder.length + j : Number.POSITIVE_INFINITY;
  };
  return Array.from(new Set(subjects)).sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra < rb ? -1 : 1;
    return a.localeCompare(b);
  });
};
