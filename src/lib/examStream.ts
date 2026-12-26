import { STREAMS, type Stream } from "@/lib/constants";
import { EXAM_PATTERNS } from "@/lib/examPattern";

// One place that maps the free-text `target_exam` stored on courses, test series, books and packs to a
// Vidhigya stream. Admin forms save an EXAM_PATTERNS label (= exams.name, e.g. "CLAT", "CUET (UG)"),
// but older/hand-typed rows may hold a stream name, an exam code or loose text.

const norm = (v: string | null | undefined) => (v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Exact match: a stream name, or the label/code of a known exam. Never guesses. */
export const streamForExam = (exam: string | null | undefined): Stream | null => {
  const e = norm(exam);
  if (!e) return null;
  const direct = STREAMS.find((s) => norm(s) === e);
  if (direct) return direct;
  return EXAM_PATTERNS.find((p) => norm(p.label) === e || norm(p.code) === e)?.stream ?? null;
};

// Text hints, used only when the stored value doesn't resolve exactly. Order matters (PG before UG).
const STREAM_HINTS: [Stream, RegExp][] = [
  ["Law PG", /clat[- ]?pg|ailet[- ]?pg|cuet[- ]?pg|\bll\.?m\b|aftercollege/],
  ["Judiciary", /judiciar|civil judge|\bmpcj\b|\bcgcj\b|\brjs\b/],
  ["Management", /ipmat|jipmat|\bnpat\b|management|\bbba\b|\bbms\b/],
  ["CUET", /\bcuet\b/],
  ["Law UG", /\bclat\b|\bailet\b|\bslat\b|mhcet|\blaw\b/],
];

export const streamFromText = (text: string | null | undefined): Stream | null => {
  const h = (text ?? "").toLowerCase();
  return h ? STREAM_HINTS.find(([, re]) => re.test(h))?.[0] ?? null : null;
};

/** A course's stream: trust `target_exam` first, then fall back to hints in its own text. */
export const courseStream = (c: {
  target_exam: string | null;
  name: string;
  badge?: string | null;
  description?: string | null;
}): Stream | null =>
  streamForExam(c.target_exam) ??
  streamFromText(`${c.target_exam ?? ""} ${c.name} ${c.badge ?? ""} ${c.description ?? ""}`);

/** Catalogue filter: "All" matches everything; otherwise the item's target_exam must resolve to `stream`. */
export const matchesStream = (targetExam: string | null | undefined, stream: string): boolean =>
  stream === "All" || (streamForExam(targetExam) ?? streamFromText(targetExam)) === stream;
