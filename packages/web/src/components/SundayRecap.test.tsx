/** The Sunday recap on screen — docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §4, §5, §7. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { RecapLatest, WeeklyRecap, WeeklyRecapData } from "@brain/shared";

const getLatestRecap = vi.fn<() => Promise<RecapLatest | null>>();
const markRecapSeen = vi.fn<(w: string) => Promise<void>>();
vi.mock("../api/recap.js", () => ({
  getLatestRecap: () => getLatestRecap(),
  getRecapWeek: async () => null,
  listRecapWeeks: async () => [],
  markRecapSeen: (w: string) => markRecapSeen(w),
}));

import { SundayRecapRow, weekRange } from "./SundayRecap.js";

const empty: WeeklyRecapData = {
  weekStart: "2027-01-11",
  weekEnd: "2027-01-17",
  feel: { days: Array.from({ length: 7 }, (_, i) => ({ day: `2027-01-${11 + i}`, mood: null, chosen: false })), phrase: null },
  kept: { count: 0, standout: null, grewMost: null },
  lookingBack: { recalls: 0, links: 0, tended: 0 },
  moved: { journeys: [] },
  her: { trips: 0, finds: 0, lumen: 0, worlds: [], book: [] },
  society: null,
  question: { text: "What is one thing you'd like this week to hold?", nodeId: null },
};
const recap = (data: Partial<WeeklyRecapData> = {}, over: Partial<WeeklyRecap> = {}): WeeklyRecap => ({
  weekStart: "2027-01-11",
  builtAt: new Date().toISOString(),
  seen: false,
  opening: "Here is your week.",
  data: { ...empty, ...data },
  ...over,
});

beforeEach(() => {
  vi.resetAllMocks();
  markRecapSeen.mockResolvedValue();
});
afterEach(() => cleanup());

describe("Sunday recap", () => {
  it("names the week's days", () => {
    expect(weekRange("2027-01-11")).toMatch(/^11–17 Jan/);
    expect(weekRange("2027-01-29")).toMatch(/29 Jan – 4 Feb/);
  });

  it("shows nothing before it is ready", async () => {
    getLatestRecap.mockResolvedValue({ ready: false, readyAt: "2027-01-17T22:00:00.000Z", recap: null });
    const { container } = render(<SundayRecapRow onFocus={() => {}} onAnswer={() => {}} />);
    await waitFor(() => expect(getLatestRecap).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });

  it("opens the week, marks it read, leaves empty sections out, and never prints a zero", async () => {
    getLatestRecap.mockResolvedValue({
      ready: true,
      recap: recap({
        kept: { count: 3, standout: { id: 9, label: "Got the job" }, grewMost: null },
        feel: {
          phrase: "mostly bright",
          days: empty.feel.days.map((d, i) => (i === 0 ? { ...d, mood: "bright", chosen: true } : i === 1 ? { ...d, mood: "low" } : d)),
        },
      }),
    });
    const onFocus = vi.fn();
    render(<SundayRecapRow onFocus={onFocus} onAnswer={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: /Your week · new/ }));
    const dialog = screen.getByRole("dialog", { name: /Your week/ });
    expect(markRecapSeen).toHaveBeenCalledWith("2027-01-11");
    expect(screen.getByText(/3 new memories/)).toBeTruthy();
    // A chosen day and a read day differ in words, not only in look.
    expect(screen.getByLabelText(/Mon: bright \(you chose\)/i)).toBeTruthy();
    expect(screen.getByLabelText(/Tue: low \(read from your memories\)/i)).toBeTruthy();
    expect(screen.getByLabelText(/Wed: no feeling recorded/)).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Looking back" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Her week" })).toBeNull();
    expect(dialog.textContent).not.toMatch(/\b0\b/);
    fireEvent.click(screen.getByRole("button", { name: /Fly to “Got the job”/ }));
    expect(onFocus).toHaveBeenCalledWith(9);
  });

  it("answers the question in Add, and closes with Escape or ✕", async () => {
    getLatestRecap.mockResolvedValue({ ready: true, recap: recap() });
    const onAnswer = vi.fn();
    render(<SundayRecapRow onFocus={() => {}} onAnswer={onAnswer} />);
    fireEvent.click(await screen.findByRole("button", { name: /Your week/ }));
    fireEvent.click(screen.getByRole("button", { name: "Answer it" }));
    expect(onAnswer).toHaveBeenCalledWith("What is one thing you'd like this week to hold?");
    fireEvent.click(screen.getByRole("button", { name: /Your week/ }));
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: /Your week/ }));
    fireEvent.click(screen.getByRole("button", { name: "Close your week" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("goes away once read and more than a day and a half old", async () => {
    getLatestRecap.mockResolvedValue({ ready: true, recap: recap({}, { seen: true, builtAt: new Date(Date.now() - 40 * 3_600_000).toISOString() }) });
    const { container } = render(<SundayRecapRow onFocus={() => {}} onAnswer={() => {}} />);
    await waitFor(() => expect(getLatestRecap).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });
});
