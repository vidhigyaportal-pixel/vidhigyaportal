/**
 * The test screen promises to submit by itself when time is up. Supabase and the
 * auth context are mocked; "time up" comes from an attempt started long enough ago.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import TestTakingPage from "@/pages/TestTakingPage";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

const stableUser = { id: "user-1" };
vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ user: stableUser, loading: false }),
}));

let kiosk = false;
vi.mock("@/lib/cbtKiosk", () => ({ isKioskSession: () => kiosk }));

type Row = Record<string, unknown>;

let attempt: Row | null;
let updates: Row[] = [];
let updateError: { message: string } | null = null;
// Server time minus device time: -2h means this PC runs two hours fast.
let serverClockAheadMs = 0;
let serverNowFails = false;
// The real clock, so a test can move the device clock without moving the server's.
const realNow = Date.now.bind(Date);
const serverNow = () => new Date(realNow() + serverClockAheadMs).toISOString();

const testRow = { id: "t1", title: "Timed Mock", duration_minutes: 30, total_questions: 1 };
const questions = [
  {
    id: "q1",
    position: 1,
    subject: "Legal Reasoning",
    question_text: "1 + 1 = ?",
    question_type: "mcq-single",
    options: [{ id: 0, text: "1" }, { id: 1, text: "2" }],
    marks_correct: 1,
    marks_wrong: -0.25,
  },
];

const makeBuilder = (table: string) => {
  const filters: Row = {};
  let inserted: Row | undefined;
  let updated: Row | undefined;
  const resolve = () => {
    if (table === "tests") return { data: testRow, error: null };
    if (table === "test_questions") return { data: questions, error: null };
    if (table !== "test_attempts") return { data: null, error: null };
    if (inserted) {
      return {
        data: { id: "attempt-1", started_at: serverNow() },
        error: null,
      };
    }
    if (updated) {
      updates.push(updated);
      return { data: null, error: updateError };
    }
    if (filters.status === "in_progress") return { data: attempt, error: null };
    if (Array.isArray(filters.status)) return { data: [], error: null };
    return { data: null, error: null };
  };
  const builder: any = {
    select: () => builder,
    order: () => builder,
    eq: (col: string, val: unknown) => { filters[col] = val; return builder; },
    in: (col: string, val: unknown) => { filters[col] = val; return builder; },
    limit: async () => resolve(),
    insert: (payload: Row) => { inserted = payload; return builder; },
    update: (payload: Row) => { updated = payload; return builder; },
    single: async () => resolve(),
    maybeSingle: async () => resolve(),
    then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(resolve()).then(ok, bad),
  };
  return builder;
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => makeBuilder(table),
    rpc: vi.fn(async (fn: string) => {
      if (fn === "can_reattempt_test") return { data: false, error: null };
      if (fn === "server_now") {
        return serverNowFails ? { data: null, error: { message: "no function" } } : { data: serverNow(), error: null };
      }
      return { data: {}, error: null };
    }),
  },
}));

const attemptStartedMsAgo = (ms: number): Row => ({
  id: "attempt-1",
  started_at: new Date(realNow() + serverClockAheadMs - ms).toISOString(),
  answers: { q1: { selected: 1 } },
  question_statuses: { q1: "answered" },
  status: "in_progress",
});

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/tests/timed/take"]}>
      <Routes>
        <Route path="/tests/:slug/take" element={<TestTakingPage />} />
        <Route path="/tests/:slug/result/:attemptId" element={<div>Result Page</div>} />
        <Route path="/cbt/submitted" element={<div>Kiosk Submitted Page</div>} />
      </Routes>
    </MemoryRouter>,
  );

const THIRTY_MIN = 30 * 60_000;

describe("time up", () => {
  beforeEach(() => {
    localStorage.clear();
    updates = [];
    updateError = null;
    kiosk = false;
    serverClockAheadMs = 0;
    serverNowFails = false;
    attempt = null;
    vi.spyOn(Math, "random").mockReturnValue(0); // no spread before a time-up submission
  });

  afterEach(() => { vi.restoreAllMocks(); });

  it("submits by itself when the clock reaches zero, keeping the answers", async () => {
    attempt = attemptStartedMsAgo(THIRTY_MIN - 2000);
    renderPage();
    await screen.findByText("1 + 1 = ?");
    expect(updates).toHaveLength(0);

    await screen.findByText(/has been submitted automatically/i, {}, { timeout: 6000 });
    expect(updates).toHaveLength(1);
    expect(updates[0].status).toBe("auto_submitted");
    expect((updates[0].answers as Record<string, Row>).q1.selected).toBe(1);
    expect(updates[0].metadata).toMatchObject({ auto_submitted_reason: "time_up" });
  }, 15_000);

  it("sends the restored answers of an attempt that expired while the page was closed", async () => {
    attempt = attemptStartedMsAgo(THIRTY_MIN * 2);
    renderPage();

    await screen.findByText(/has been submitted automatically/i);
    expect(updates).toHaveLength(1);
    expect((updates[0].answers as Record<string, Row>).q1.selected).toBe(1);
  });

  it("never shows success for a failed submission, and lets the student retry", async () => {
    updateError = { message: "offline" };
    attempt = attemptStartedMsAgo(THIRTY_MIN * 2);
    renderPage();

    const retry = await screen.findByRole("button", { name: /retry submission/i });
    expect(screen.queryByText(/has been submitted/i)).not.toBeInTheDocument();
    expect(updates).toHaveLength(1);
    expect(localStorage.getItem("attempt:attempt-1:answers")).toContain('"selected":1');

    // Answers are locked once time is up.
    fireEvent.keyDown(window, { key: "1" });
    expect(localStorage.getItem("attempt:attempt-1:answers")).toContain('"selected":1');

    updateError = null;
    fireEvent.click(retry);
    await screen.findByText(/has been submitted automatically/i);
    expect(updates).toHaveLength(2);
    expect((updates[1].answers as Record<string, Row>).q1.selected).toBe(1);
  });

  it("sends a CBT kiosk student to the kiosk submitted screen", async () => {
    kiosk = true;
    attempt = attemptStartedMsAgo(THIRTY_MIN * 2);
    renderPage();

    await screen.findByText(/has been submitted automatically/i);
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(await screen.findByText("Kiosk Submitted Page")).toBeInTheDocument();
  });

  it.each([
    ["server_now() answers", false],
    ["server_now() fails (start time is used)", true],
  ])("does not end a fresh test because the device clock is wrong: %s", async (_name, fails) => {
    serverNowFails = fails;
    serverClockAheadMs = -2 * 60 * 60_000;
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: /start test/i }));
    await screen.findByText("1 + 1 = ?");
    await waitFor(() => expect(screen.getByText(/^(30:00|29:5\d)$/)).toBeInTheDocument());
    expect(updates).toHaveLength(0);
  });

  it("keeps the right time when a test is resumed on a PC with a fast clock", async () => {
    serverClockAheadMs = -2 * 60 * 60_000;
    attempt = attemptStartedMsAgo(10 * 60_000); // nothing stored on this PC
    renderPage();

    await screen.findByText("1 + 1 = ?");
    expect(await screen.findByText(/^(20:00|19:5\d)$/)).toBeInTheDocument();
    expect(screen.queryByText(/time is up|are you sure/i)).not.toBeInTheDocument();
    expect(updates).toHaveLength(0);
  });

  it("only asks, never submits, when the server time is unknown and nothing is stored", async () => {
    serverNowFails = true;
    attempt = attemptStartedMsAgo(THIRTY_MIN * 2);
    renderPage();

    await screen.findByText(/are you sure you want to submit/i);
    await new Promise((r) => setTimeout(r, 1500));
    expect(updates).toHaveLength(0);
    expect(screen.queryByText(/time is up/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /yes, submit/i }));
    await screen.findByText(/has been submitted successfully/i);
    expect(updates[0].status).toBe("submitted");
  });

  it("uses the stored difference when the server time cannot be read", async () => {
    serverNowFails = true;
    serverClockAheadMs = -2 * 60 * 60_000;
    localStorage.setItem("attempt:attempt-1:clockOffset", String(serverClockAheadMs));
    attempt = attemptStartedMsAgo(10 * 60_000);
    renderPage();

    expect(await screen.findByText(/^(20:00|19:5\d)$/)).toBeInTheDocument();
    expect(updates).toHaveLength(0);
  });

  it("is not moved by a device clock that changes during the test", async () => {
    attempt = attemptStartedMsAgo(10 * 60_000);
    renderPage();
    await screen.findByText("1 + 1 = ?");

    vi.spyOn(Date, "now").mockImplementation(() => realNow() + 2 * 60 * 60_000);
    await new Promise((r) => setTimeout(r, 2500));

    expect(screen.getByText(/^(20:00|19:5\d)$/)).toBeInTheDocument();
    expect(updates).toHaveLength(0);
  }, 10_000);

  it("waits a random moment before a time-up submission, with the test already locked", async () => {
    vi.mocked(Math.random).mockReturnValue(0.4); // 2s of the 5s spread
    attempt = attemptStartedMsAgo(THIRTY_MIN * 2);
    renderPage();

    await screen.findByText(/time is up\. submitting/i);
    expect(updates).toHaveLength(0);
    await screen.findByText(/has been submitted automatically/i, {}, { timeout: 6000 });
    expect(updates).toHaveLength(1);
  }, 10_000);
});
