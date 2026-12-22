/**
 * Single source of truth for Vidhigya's academic taxonomy and shared option lists.
 * Question Bank, tests, batches, signup/profile, enquiry forms and reports all read from here,
 * so they stay aligned. Exam facts (sections, marking) follow the Vidhigya brochure knowledge base
 * (`../vidhigya-lp/knowledge/Vidhigya_Brochures_Agent_Knowledge_Prompt.md` §4); they are the
 * institute's printed patterns, not official notifications.
 *
 * Exam-level detail (sections, marks, duration per exam) lives in `src/lib/examPattern.ts`.
 */

// ── Streams (Vidhigya's verticals) ─────────────────────────────────────────
// Stored in `question_bank.stream`, `course_batches.stream`. A stream groups several exams:
// "Law UG" = CLAT, AILET, SLAT, MHCET Law; "Law PG" = CLAT PG, AILET PG, CUET PG (LLM);
// "Management" = IPMAT Indore/Rohtak, JIPMAT, NPAT, SET; "CUET" = CUET (UG); "Judiciary" = civil judge exams.
export const STREAMS = ["Law UG", "Law PG", "Management", "CUET", "Judiciary"] as const;
export type Stream = (typeof STREAMS)[number];
export const STREAMS_WITH_ALL = ["All", ...STREAMS] as const;

export const STREAM_LABELS: Record<Stream, string> = {
  "Law UG": "Law (UG) — CLAT, AILET",
  "Law PG": "Law (PG) — CLAT PG, AILET PG",
  Management: "Management — IPMAT, JIPMAT, NPAT, SET",
  CUET: "CUET (UG)",
  Judiciary: "Judiciary",
};

// ── Subjects / sections ────────────────────────────────────────────────────
// Section names per stream. Stored in `question_bank.subject`, `test_questions.subject`,
// `tests.subjects[]`, `chapters.subject`. Law UG sections follow the CLAT pattern (brochure §4.1);
// Management follows the IPMAT pattern (§4.7); CUET uses its three sections (§4.8); Law PG uses the
// CLAT PG syllabus (§4.6). Judiciary has no brochure syllabus — owner to confirm (PROGRESS.md).
export const SUBJECTS_BY_STREAM: Record<Stream, readonly string[]> = {
  "Law UG": [
    "English Language",
    "Current Affairs & GK",
    "Legal Reasoning",
    "Logical Reasoning",
    "Quantitative Techniques",
  ],
  "Law PG": [
    "Constitutional Law",
    "Jurisprudence",
    "Administrative Law",
    "Law of Contract",
    "Torts",
    "Criminal Law",
    "Family Law",
    "Property Law",
    "Company Law",
    "Tax Law",
    "Environmental Law",
    "Labour & Industrial Law",
    "Public International Law",
  ],
  Management: ["Quantitative Aptitude", "Logical Reasoning & DI", "Verbal Ability", "General Awareness"],
  CUET: ["Language", "Domain Subject", "General Test"],
  Judiciary: ["General Knowledge", "English Language", "Law"],
};

// Flat, de-duplicated list of every subject, in stream order. Use for filters that span streams.
export const SUBJECTS: readonly string[] = Array.from(new Set(STREAMS.flatMap((s) => SUBJECTS_BY_STREAM[s])));
export const SUBJECTS_WITH_ALL: readonly string[] = ["All", ...SUBJECTS];
export type Subject = string;

/** Subjects for one stream; falls back to every subject when the stream is unknown/"All". */
export const subjectsForStream = (stream: string | null | undefined): readonly string[] =>
  stream && stream in SUBJECTS_BY_STREAM ? SUBJECTS_BY_STREAM[stream as Stream] : SUBJECTS;

/** Case/spacing-insensitive match of free text (e.g. an imported column) to a canonical subject. */
export const normaliseSubject = (raw: string | null | undefined): string | null => {
  const key = (raw ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (!key) return null;
  const aliases: Record<string, string> = {
    english: "English Language",
    gk: "Current Affairs & GK",
    currentaffairs: "Current Affairs & GK",
    currentaffairsgk: "Current Affairs & GK",
    currentaffairsincludinggk: "Current Affairs & GK",
    legal: "Legal Reasoning",
    logical: "Logical Reasoning",
    quant: "Quantitative Techniques",
    quantitativetechniques: "Quantitative Techniques",
    qa: "Quantitative Aptitude",
    quantitativeaptitude: "Quantitative Aptitude",
    lrdi: "Logical Reasoning & DI",
    va: "Verbal Ability",
    verbal: "Verbal Ability",
    gt: "General Test",
    generaltest: "General Test",
  };
  if (aliases[key]) return aliases[key];
  return SUBJECTS.find((s) => s.toLowerCase().replace(/[^a-z]/g, "") === key) ?? null;
};

// ── Student class levels (admission / enquiry / profile forms) ─────────────
// Stored in `profiles.class_level`, `enquiries.class_level`, `course_batches.class_level`, etc.
// Brochure programmes target Class 11, Class 12, after Class 12 (retakers), and LL.B. students/graduates
// for CLAT PG. Owner to confirm (PROGRESS.md → Decisions needed).
export const CLASS_LEVELS = [
  "Class 11",
  "Class 12",
  "Class 12 Passed",
  "Graduate / LL.B. Final Year",
  "LL.B. Graduate",
  "Working Professional",
] as const;
export type ClassLevel = (typeof CLASS_LEVELS)[number];
export const CLASS_LEVELS_WITH_ALL = ["All", ...CLASS_LEVELS] as const;

// ── Question Bank / batch class codes ──────────────────────────────────────
// Short codes used as a segment of `course_batches.code` (e.g. "CLAT-XI", "IPM-XIII", "CLATPG-PG")
// and in `question_bank.class_level`. XIII = Class 12 passed (retaker / repeater batch).
export const QUESTION_BANK_CLASSES = ["XI", "XII", "XIII", "PG"] as const;
export type QuestionBankClass = (typeof QUESTION_BANK_CLASSES)[number];
export const QUESTION_BANK_CLASSES_WITH_ALL = ["All", ...QUESTION_BANK_CLASSES] as const;
export const QUESTION_BANK_CLASS_LABELS: Record<QuestionBankClass, string> = {
  XI: "Class 11",
  XII: "Class 12",
  XIII: "Class 12 Passed (Retaker)",
  PG: "Post-graduate (LL.M.)",
};
export const questionBankClassLabel = (c: string | null | undefined): string =>
  (c && QUESTION_BANK_CLASS_LABELS[c as QuestionBankClass]) || c || "—";

/** Maps an admission class level to the batch/question-bank class code. */
export const CLASS_LEVEL_TO_CODE: Record<ClassLevel, QuestionBankClass> = {
  "Class 11": "XI",
  "Class 12": "XII",
  "Class 12 Passed": "XIII",
  "Graduate / LL.B. Final Year": "PG",
  "LL.B. Graduate": "PG",
  "Working Professional": "PG",
};

// ── PAN-India batch codes ──────────────────────────────────────────────────
// Global batches (`course_batches.centre_id IS NULL`) are coded `<prefix>-<class>`, e.g. "CLAT-XII".
export const STREAM_BATCH_PREFIX: Record<Stream, string> = {
  "Law UG": "CLAT",
  "Law PG": "CLATPG",
  Management: "IPM",
  CUET: "CUET",
  Judiciary: "JUD",
};
/** Which classes each stream runs PAN-India batches for. */
export const STREAM_CLASSES: Record<Stream, readonly QuestionBankClass[]> = {
  "Law UG": ["XI", "XII", "XIII"],
  "Law PG": ["PG"],
  Management: ["XI", "XII", "XIII"],
  CUET: ["XII", "XIII"],
  Judiciary: ["PG"],
};
export const panIndiaBatchCode = (stream: Stream, cls: QuestionBankClass): string =>
  `${STREAM_BATCH_PREFIX[stream]}-${cls}`;

// ── Test types ─────────────────────────────────────────────────────────────
// `tests.test_type` values. Names follow Vidhigya's test system (brochure §3.4, §3.6).
export const TEST_TYPES = [
  { value: "mock", label: "Full-Length Mock" },
  { value: "sectional", label: "Sectional Test" },
  { value: "chapter", label: "Topic Test" },
  { value: "pyq", label: "Previous Year Paper" },
  { value: "practice", label: "Practice" },
  { value: "current_affairs", label: "Current Affairs Test" },
  { value: "quiz", label: "Weekly Quiz" },
  { value: "review", label: "Review Test" },
  { value: "class", label: "Class Test" },
  { value: "special", label: "Special Test" },
] as const;
export type TestType = (typeof TEST_TYPES)[number]["value"];
export const testTypeLabel = (v: string | null | undefined): string =>
  TEST_TYPES.find((t) => t.value === v)?.label ?? v ?? "—";
