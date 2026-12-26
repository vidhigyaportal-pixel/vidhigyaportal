import type { Stream } from "@/lib/constants";

/**
 * Vidhigya exam patterns. `tests.exam_pattern` (and `exams.code`) store the lowercase-hyphenated `code`.
 *
 * Numbers are as printed in Vidhigya's brochures (knowledge base §4) — they are defaults for a new
 * test, not rules: the admin can change sections, marks and duration per test, because official
 * patterns change every year. Where brochures disagree (e.g. CUET, conflict #6) or a value is missing,
 * the field is left null and `note` says so; never fill it in by guessing.
 */
export type ExamSection = { name: string; questions: number | null; minutes?: number | null };

export type ExamPattern = {
  code: string;
  label: string;
  stream: Stream;
  level: "UG" | "PG";
  mode: string | null;
  durationMin: number | null;
  totalQuestions: number | null;
  marksCorrect: number | null;
  marksWrong: number | null; // negative number, e.g. -0.25; 0 = no negative marking
  sections: ExamSection[];
  optionStyle: "alpha" | "numeric";
  source: string;
  note?: string;
};

export const EXAM_PATTERNS: readonly ExamPattern[] = [
  {
    code: "clat",
    label: "CLAT",
    stream: "Law UG",
    level: "UG",
    mode: "Offline, MCQ",
    durationMin: 120,
    totalQuestions: 120,
    marksCorrect: 1,
    marksWrong: -0.25,
    // Brochure gives weightage %, not counts: English 20, CA & GK 25, Logical 20, Legal 25, Quant 10.
    sections: [
      { name: "English Language", questions: 24 },
      { name: "Current Affairs & GK", questions: 30 },
      { name: "Legal Reasoning", questions: 30 },
      { name: "Logical Reasoning", questions: 24 },
      { name: "Quantitative Techniques", questions: 12 },
    ],
    optionStyle: "alpha",
    source: "VID p6",
    note: "Section counts derived from the printed weightage (20/25/25/20/10 % of 120).",
  },
  {
    code: "ailet",
    label: "AILET",
    stream: "Law UG",
    level: "UG",
    mode: "Offline, MCQ",
    durationMin: 120,
    totalQuestions: 150,
    marksCorrect: 1,
    marksWrong: -0.25,
    sections: [
      { name: "English Language", questions: 50 },
      { name: "Current Affairs & GK", questions: 70 },
      { name: "Logical Reasoning", questions: 30 },
    ],
    optionStyle: "alpha",
    source: "VID p6",
  },
  {
    code: "slat",
    label: "SLAT",
    stream: "Law UG",
    level: "UG",
    mode: "Online, MCQ",
    durationMin: 60,
    totalQuestions: 60,
    marksCorrect: 1,
    marksWrong: 0,
    sections: [],
    optionStyle: "alpha",
    source: "VID p6",
  },
  {
    code: "mhcet-law",
    label: "MHCET Law",
    stream: "Law UG",
    level: "UG",
    mode: "Online, MCQ",
    durationMin: 120,
    totalQuestions: 120,
    marksCorrect: 1,
    marksWrong: 0,
    sections: [],
    optionStyle: "alpha",
    source: "VID p6",
  },
  {
    code: "clat-pg",
    label: "CLAT PG",
    stream: "Law PG",
    level: "PG",
    mode: "Offline",
    durationMin: 120,
    totalQuestions: 120,
    marksCorrect: 1,
    marksWrong: -0.25,
    sections: [],
    optionStyle: "alpha",
    source: "PG p4–5",
    note: "Brochure prints total marks 120 and negative 0.25; marks per question assumed 1.",
  },
  {
    code: "ailet-pg",
    label: "AILET PG",
    stream: "Law PG",
    level: "PG",
    mode: "Offline",
    durationMin: 120,
    totalQuestions: null,
    marksCorrect: null,
    marksWrong: -0.25,
    sections: [],
    optionStyle: "alpha",
    source: "PG p4–5",
    note: "Brochure: total marks 120, 100 MCQs plus other parts — set per test.",
  },
  {
    code: "cuet-pg",
    label: "CUET PG (LL.M.)",
    stream: "Law PG",
    level: "PG",
    mode: "Computer-Based Test (CBT)",
    durationMin: 90,
    totalQuestions: 75,
    marksCorrect: 4,
    marksWrong: -1,
    sections: [],
    optionStyle: "alpha",
    source: "Confirmed by Vidhigya 2026-12-23 (replaces PG p5)",
    note: "75 questions, 300 marks, 90 min, +4 / -1, CBT (resolves conflict #12).",
  },
  {
    code: "ili",
    label: "ILI LL.M.",
    stream: "Law PG",
    level: "PG",
    mode: "Offline",
    durationMin: 150,
    totalQuestions: 144,
    marksCorrect: null,
    marksWrong: -0.25,
    sections: [],
    optionStyle: "alpha",
    source: "Confirmed by Vidhigya 2026-12-23 (2026-27); mode and negative marking from PG p5",
    note: "Indian Law Institute LL.M.: 140 objective + 4 subjective legal-writing questions; 180 marks before viva, 200 including viva; 53 seats. Marks per question not given — set per test.",
  },
  {
    code: "ipmat-indore",
    label: "IPMAT Indore",
    stream: "Management",
    level: "UG",
    mode: "Computer based",
    durationMin: 120,
    totalQuestions: 90,
    marksCorrect: 4,
    marksWrong: -1,
    // Official sections: QA short answer 15 Qs / 40 min, QA MCQ 30 Qs / 40 min, VA MCQ 45 Qs / 40 min.
    // Both QA sections share the "Quantitative Aptitude" subject so results and the question bank
    // keep one QA subject.
    sections: [
      { name: "Quantitative Aptitude", questions: 45, minutes: 80 },
      { name: "Verbal Ability", questions: 45, minutes: 40 },
    ],
    optionStyle: "alpha",
    source: "Confirmed by Vidhigya 2026-12-23 (IPM p4)",
    note: "QA = 15 short answer (40 min) + 30 MCQ (40 min); VA = 45 MCQ (40 min). Resolves conflict #8.",
  },
  {
    code: "ipmat-rohtak",
    label: "IPMAT Rohtak",
    stream: "Management",
    level: "UG",
    mode: "Online",
    durationMin: 120,
    totalQuestions: 120,
    marksCorrect: 4,
    marksWrong: -1,
    sections: [
      { name: "Quantitative Aptitude", questions: 40, minutes: 40 },
      { name: "Logical Reasoning & DI", questions: 40, minutes: 40 },
      { name: "Verbal Ability", questions: 40, minutes: 40 },
    ],
    optionStyle: "alpha",
    source: "IPM p4, p10",
  },
  {
    code: "jipmat",
    label: "JIPMAT",
    stream: "Management",
    level: "UG",
    mode: null,
    durationMin: 150,
    totalQuestions: 100,
    marksCorrect: 4,
    marksWrong: -1,
    sections: [
      { name: "Quantitative Aptitude", questions: 33 },
      { name: "Logical Reasoning & DI", questions: 34 },
      { name: "Verbal Ability", questions: 33 },
    ],
    optionStyle: "alpha",
    source: "IPM p4, p11",
  },
  {
    code: "npat",
    label: "NPAT (NMIMS)",
    stream: "Management",
    level: "UG",
    mode: "Computer based",
    durationMin: 100,
    totalQuestions: 120,
    marksCorrect: 1,
    marksWrong: 0,
    sections: [
      { name: "Quantitative Aptitude", questions: 40 },
      { name: "Logical Reasoning & DI", questions: 40 },
      { name: "Verbal Ability", questions: 40 },
    ],
    optionStyle: "alpha",
    source: "IPM p4, p11",
  },
  {
    code: "set",
    label: "SET (Symbiosis)",
    stream: "Management",
    level: "UG",
    mode: "Online",
    durationMin: 60,
    totalQuestions: 60,
    marksCorrect: 1,
    marksWrong: 0,
    sections: [
      { name: "Quantitative Aptitude", questions: 16 },
      { name: "Verbal Ability", questions: 16 },
      { name: "Logical Reasoning & DI", questions: 12 },
      { name: "General Awareness", questions: 16 },
    ],
    optionStyle: "alpha",
    source: "IPM p4",
  },
  {
    code: "cuet-ug",
    label: "CUET (UG)",
    stream: "CUET",
    level: "UG",
    mode: "Online CBT",
    durationMin: null,
    totalQuestions: null,
    marksCorrect: 5,
    marksWrong: -1,
    sections: [
      { name: "Language", questions: null },
      { name: "Domain Subject", questions: null },
      { name: "General Test", questions: null },
    ],
    optionStyle: "alpha",
    source: "CUET p3, IPM p5",
    note: "Two brochures print different question counts and timings (conflict #6) — set per test.",
  },
  {
    code: "judiciary",
    label: "Judiciary (Civil Judge)",
    stream: "Judiciary",
    level: "PG",
    mode: null,
    durationMin: null,
    totalQuestions: null,
    marksCorrect: null,
    marksWrong: null,
    sections: [],
    optionStyle: "alpha",
    source: "VID p5",
    note: "Brochure names the vertical (MPCJ, CGCJ, RJS) but prints no pattern.",
  },
];

/** Code used when a new test is created and nothing else is chosen. */
export const DEFAULT_EXAM_PATTERN = "clat";

const BY_CODE = new Map(EXAM_PATTERNS.map((p) => [p.code, p]));

export const examPatternByCode = (code: string | null | undefined): ExamPattern | null =>
  code ? BY_CODE.get(code.toLowerCase()) ?? null : null;

/** Display label for a stored slug. Unknown/legacy slugs are shown as stored. */
export const examPatternLabel = (pattern: string | null | undefined): string => {
  if (!pattern) return "—";
  return examPatternByCode(pattern)?.label ?? pattern;
};

/** Stream for a stored exam slug, or null when unknown (never guesses). */
export const streamFromExamPattern = (pattern: string | null | undefined): Stream | null =>
  examPatternByCode(pattern)?.stream ?? null;

export const examPatternsForStream = (stream: Stream): ExamPattern[] =>
  EXAM_PATTERNS.filter((p) => p.stream === stream);
