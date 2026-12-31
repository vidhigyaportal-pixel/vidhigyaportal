export type AnswerKeyState = "ready" | "awaiting-release" | "unavailable";

/**
 * How to treat the result of get_test_question_answers. Without the answer key nothing may
 * be marked right or wrong; the database refuses students until results are released.
 */
export function answerKeyState(error: { message: string } | null | undefined): AnswerKeyState {
  if (!error) return "ready";
  return /results are released/i.test(error.message) ? "awaiting-release" : "unavailable";
}
