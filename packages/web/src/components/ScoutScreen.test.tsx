import { describe, it, expect, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ScoutView } from "@brain/shared";
import ScoutScreen from "./ScoutScreen.js";

afterEach(cleanup);

const view: ScoutView = {
  stopped: false,
  hasSomewhereToGo: true,
  worlds: [{ key: "great-station", name: "the Great Station", travelMs: 3_600_000 }],
  out: null,
  teleportCost: null,
  trips: [],
  together: [],
  lastCheck: null,
  finds: [],
  reading: 0,
  errands: [],
};

describe("what she brings back", () => {
  it("shows each find with why, and lets one be waved off", () => {
    const finds = [{ tripId: "t1", kind: "memory" as const, line: "Gym on Monday mornings", why: "This was a good one.", foundAt: "2026-12-01T12:00:00Z" }];
    render(<ScoutScreen view={{ ...view, finds, reading: 2 }} onView={() => {}} onClose={() => {}} onFuelSpent={() => {}} />);
    expect(screen.getByText("Gym on Monday mornings")).toBeTruthy();
    expect(screen.getByText("Something of yours")).toBeTruthy();
    expect(screen.getByText("She reads deeper now.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Not this one" })).toBeTruthy();
  });
});

describe("scout map zoom", () => {
  it("zooms in, spreading the worlds, and fits again", () => {
    render(<ScoutScreen view={view} onView={() => {}} onClose={() => {}} onFuelSpent={() => {}} />);
    const chart = screen.getByRole("img");
    const width = () => Number(chart.getAttribute("viewBox")!.split(" ")[2]);
    const whole = width();
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(width()).toBeCloseTo(whole / 1.6, 3);
    for (let i = 0; i < 9; i++) fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(width()).toBeCloseTo(whole / 6, 3); // stops at the limit
    fireEvent.click(screen.getByRole("button", { name: "Fit" }));
    expect(width()).toBe(whole);
  });
});

describe("the return report", () => {
  it("sums up a trip that ended today", () => {
    const now = new Date().toISOString();
    const trip = { id: "t1", destination: "quiet-archive", destinationName: "Quiet", reason: "r", departedAt: now, arrivesAt: now, leavesAt: now, homeAt: now, turnedBack: false, endedAt: now, reached: true, progress: 1, saw: ["Hesk was reading."] };
    const finds = [{ tripId: "t1", kind: "note" as const, line: "A · B", why: "w", foundAt: now }];
    render(<ScoutScreen view={{ ...view, trips: [trip], finds }} onView={() => {}} onClose={() => {}} onFuelSpent={() => {}} />);
    expect(screen.getByText("Back from Quiet")).toBeTruthy();
    expect(screen.getByText("She recorded 1 thing there.")).toBeTruthy();
  });
});
