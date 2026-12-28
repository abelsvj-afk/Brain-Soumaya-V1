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
};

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
