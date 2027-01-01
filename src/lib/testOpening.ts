// The database releases a test's questions to students this long before
// `starts_at`, the same lead the Start button allows.
export const OPENING_LEAD_MS = 60_000;

// After this long, a test that still has no questions is taken to have none.
const GIVE_UP_MS = 10 * 60_000;

const openingMs = (startsAt: string | null | undefined): number | null => {
  const ms = startsAt ? new Date(startsAt).getTime() : NaN;
  return Number.isNaN(ms) ? null : ms - OPENING_LEAD_MS;
};

/** True while an empty question list may only mean the test has not opened yet. */
export function awaitingQuestions(startsAt: string | null | undefined, now = Date.now()): boolean {
  const opens = openingMs(startsAt);
  return opens !== null && now < opens + GIVE_UP_MS;
}

/**
 * How long to wait before asking for the questions again. Capped so that a device
 * with a slow clock is not left waiting, and spread out so a whole hall does not
 * ask at the same instant.
 */
export function nextQuestionCheckMs(startsAt: string | null | undefined, now = Date.now(), random = Math.random()): number {
  const opens = openingMs(startsAt) ?? now;
  return Math.min(Math.max(opens - now, 3_000), 30_000) + Math.round(random * 3_000);
}
