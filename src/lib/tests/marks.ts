/**
 * Marking helpers shared by the test editor, question editors and import dialogs.
 */

/**
 * Wrong-answer marks are always stored as a penalty (<= 0). Users and CSV/DOCX
 * imports often write the penalty as a positive number ("0.25"), which would
 * otherwise *reward* wrong answers. Non-numeric input becomes 0.
 */
export const normaliseWrongMarks = (value: unknown): number => {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n === 0) return 0;
  return -Math.abs(n);
};

export interface MarkScheme {
  correct: number;
  wrong: number;
}

/**
 * When the exam pattern (and so the default marking scheme) changes, move every
 * question that still carries the *previous* default marks over to the new
 * scheme. Questions whose marks were customised are left untouched.
 * `next.correct` / `next.wrong` may be null ("set per test") — that half is kept.
 */
export const remapQuestionMarks = <Q extends { marksCorrect: number; marksWrong: number }>(
  questions: readonly Q[],
  prev: MarkScheme,
  next: { correct: number | null | undefined; wrong: number | null | undefined },
): { questions: Q[]; updated: number } => {
  const newCorrect = next.correct ?? prev.correct;
  const newWrong = next.wrong != null ? normaliseWrongMarks(next.wrong) : prev.wrong;
  if (newCorrect === prev.correct && newWrong === prev.wrong) {
    return { questions: [...questions], updated: 0 };
  }
  let updated = 0;
  const out = questions.map((q) => {
    const matchesDefaults =
      Number(q.marksCorrect) === prev.correct && normaliseWrongMarks(q.marksWrong) === normaliseWrongMarks(prev.wrong);
    if (!matchesDefaults) return q;
    updated += 1;
    return { ...q, marksCorrect: newCorrect, marksWrong: newWrong };
  });
  return { questions: out, updated };
};
