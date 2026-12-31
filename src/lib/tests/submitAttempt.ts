type Failure = { message: string } | null;

/**
 * Marks an attempt submitted, then scores it. The test is only submitted if both succeed:
 * scoring alone leaves the attempt "in_progress". Both steps are safe to repeat, because
 * the database ignores writes to a finished attempt.
 */
export async function submitAttempt(
  markSubmitted: () => PromiseLike<{ error: Failure }>,
  score: () => PromiseLike<{ error: Failure }>,
): Promise<Failure> {
  const saved = await markSubmitted();
  if (saved.error) return saved.error;
  return (await score()).error;
}
