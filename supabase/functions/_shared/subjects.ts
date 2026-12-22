// Vidhigya subject (section) order and short codes for result SMS.
// Deno can't import from src/: SUBJECT_ORDER duplicates SUBJECTS_BY_STREAM in
// src/lib/constants.ts (stream order: Law UG, Law PG, Management, CUET, Judiciary) — keep in sync.

export const SUBJECT_ORDER: readonly string[] = [
  // Law UG (CLAT pattern)
  "English Language",
  "Current Affairs & GK",
  "Legal Reasoning",
  "Logical Reasoning",
  "Quantitative Techniques",
  // Law PG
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
  // Management
  "Quantitative Aptitude",
  "Logical Reasoning & DI",
  "Verbal Ability",
  "General Awareness",
  // CUET
  "Language",
  "Domain Subject",
  "General Test",
  // Judiciary
  "General Knowledge",
  "Law",
];

// Short labels (≤ 3 chars) for the SMS result field. Unlisted subjects fall back to
// their word initials (at most 3).
const SUBJECT_SHORT: Record<string, string> = {
  // Law UG (CLAT pattern)
  "English Language": "En",
  "Current Affairs & GK": "GK",
  "Legal Reasoning": "LR",
  "Logical Reasoning": "LgR",
  "Quantitative Techniques": "QT",
  // Law PG
  "Constitutional Law": "Con",
  "Jurisprudence": "Jur",
  "Administrative Law": "Adm",
  "Law of Contract": "Ctr",
  "Torts": "Tor",
  "Criminal Law": "Crm",
  "Family Law": "Fam",
  "Property Law": "Prp",
  "Company Law": "Cmp",
  "Tax Law": "Tax",
  "Environmental Law": "Env",
  "Labour & Industrial Law": "Lab",
  "Public International Law": "PIL",
  // Management
  "Quantitative Aptitude": "QA",
  "Logical Reasoning & DI": "DI",
  "Verbal Ability": "VA",
  "General Awareness": "GA",
  // CUET
  "Language": "Lng",
  "Domain Subject": "Dom",
  "General Test": "GT",
  // Judiciary
  "General Knowledge": "GK",
  "Law": "Law",
};

const initials = (subject: string): string =>
  subject
    .split(/[^A-Za-z]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase())
    .join("")
    .slice(0, 3) || "S";

/** Sorts subjects by SUBJECT_ORDER; unknown subjects go last, alphabetically. */
export const compareSubjects = (a: string, b: string): number => {
  const ia = SUBJECT_ORDER.indexOf(a);
  const ib = SUBJECT_ORDER.indexOf(b);
  if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  return a.localeCompare(b);
};

/**
 * Short code per subject for one message. Codes are unique within the given list:
 * when two subjects would share a code, they get a numeric suffix (e.g. "CL1", "CL2").
 */
export const subjectCodes = (subjects: readonly string[]): Map<string, string> => {
  const candidate = new Map(subjects.map((s) => [s, SUBJECT_SHORT[s.trim()] ?? initials(s)]));
  const counts = new Map<string, number>();
  candidate.forEach((c) => counts.set(c, (counts.get(c) ?? 0) + 1));
  const seen = new Map<string, number>();
  const out = new Map<string, string>();
  candidate.forEach((c, s) => {
    if ((counts.get(c) ?? 0) <= 1) return out.set(s, c);
    const n = (seen.get(c) ?? 0) + 1;
    seen.set(c, n);
    out.set(s, `${c}${n}`);
  });
  return out;
};

// DLT caps each {#var#} of the approved "Result" template at 30 characters.
export const SMS_RESULT_VAR_MAX = 30;

const fmtMarks = (n: number): string => String(Math.round((Number.isFinite(n) ? n : 0) * 100) / 100);

/**
 * The {#var#} "result" field of the Result SMS ("... dated <date> <result> Team Vidhigya"),
 * never longer than SMS_RESULT_VAR_MAX. Tries, in order:
 *   "En 20/22, GK 25/28, Rank 3"  (per-subject, when it fits)
 *   "Score 45/50, Rank 3"
 *   "Score 45/50"
 */
export const buildSmsResultField = (opts: {
  subjects: { code: string; score: number; max: number }[];
  total: number;
  max: number;
  rank?: string | number | null;
}): string => {
  const rank = opts.rank === null || opts.rank === undefined || String(opts.rank).trim() === "" || opts.rank === "—"
    ? null
    : String(opts.rank).trim();
  const rankPart = rank ? `, Rank ${rank}` : "";
  const score = `Score ${fmtMarks(opts.total)}/${fmtMarks(opts.max)}`;
  const candidates: string[] = [];
  if (opts.subjects.length) {
    candidates.push(opts.subjects.map((p) => `${p.code} ${fmtMarks(p.score)}/${fmtMarks(p.max)}`).join(", ") + rankPart);
  }
  candidates.push(score + rankPart, score);
  return candidates.find((c) => c.length <= SMS_RESULT_VAR_MAX) ?? score.slice(0, SMS_RESULT_VAR_MAX);
};
