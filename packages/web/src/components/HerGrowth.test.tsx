/** Her stat screen — docs/specs/lumen-and-her-stats-2026-12-31.md §6/§8. */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { SOUMAYA_SKILLS, SOUMAYA_STATS, STAT_RAISABLE, statCost, statEffect, nextRankLine, type GrowthView } from "@brain/shared";

const getGrowth = vi.fn();
const raiseStat = vi.fn();
const undoStat = vi.fn();
vi.mock("../api/growth.js", () => ({
  getGrowth: (...a: unknown[]) => getGrowth(...a),
  raiseStat: (...a: unknown[]) => raiseStat(...a),
  undoStat: (...a: unknown[]) => undoStat(...a),
}));

import { HerGrowth } from "./HerGrowth.js";

function view(lumen: number, swift = 0, used = swift): GrowthView {
  return {
    lumen,
    stats: SOUMAYA_STATS.map((stat) => {
      const level = stat === "swift" ? swift : 0;
      return { stat, level, raisable: STAT_RAISABLE[stat], nextCost: STAT_RAISABLE[stat] ? statCost(level) : null, effect: statEffect(stat, level) };
    }),
    skills: SOUMAYA_SKILLS.map((skill) => ({ skill, days: 4, rank: 1, next: nextRankLine(skill, 4) })),
    undo: null,
    budget: { used, total: 20 },
  };
}

beforeEach(() => vi.resetAllMocks());
afterEach(() => cleanup());

describe("HerGrowth", () => {
  it("says every level and rank in words, not only marks", async () => {
    getGrowth.mockResolvedValue({ view: view(12), refused: null });
    render(<HerGrowth />);
    expect(await screen.findByText("12")).toBeTruthy();
    expect(screen.getAllByText(/Level 0 of 10/)).toHaveLength(5);
    expect(screen.getAllByText(/Rank I/)).toHaveLength(3);
    expect(screen.getByText("Link memories yourself on 3 more days.")).toBeTruthy();
  });

  it("disables Raise with its reason in words", async () => {
    getGrowth.mockResolvedValue({ view: view(2), refused: null });
    render(<HerGrowth />);
    await screen.findByText("2");
    const swift = screen.getAllByRole("button", { name: "Raise · 5 Lumen" })[0] as HTMLButtonElement;
    expect(swift.disabled).toBe(true);
    expect(screen.getAllByText("Needs 3 more Lumen").length).toBeGreaterThan(0);
    expect(screen.getByText("Opens with expeditions")).toBeTruthy();
  });

  it("raises with one tap from the level shown, then offers Undo", async () => {
    getGrowth.mockResolvedValue({ view: view(5), refused: null });
    raiseStat.mockResolvedValue({ view: view(0, 1), refused: null });
    undoStat.mockResolvedValue({ view: view(5), refused: null });
    render(<HerGrowth />);
    await screen.findByText("5");
    fireEvent.click(screen.getAllByRole("button", { name: "Raise · 5 Lumen" })[0]!);
    await waitFor(() => expect(raiseStat).toHaveBeenCalledWith("swift", 0));
    fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
    await waitFor(() => expect(undoStat).toHaveBeenCalledWith("swift"));
    expect(await screen.findByText("Swift is back where it was.")).toBeTruthy();
  });

  it("shows how many levels her build has placed, and stops raises when all 20 are", async () => {
    getGrowth.mockResolvedValue({ view: view(500, 10, 20), refused: null });
    render(<HerGrowth />);
    expect(await screen.findByText("20 of 20")).toBeTruthy();
    expect(screen.getAllByText("All 20 levels are placed").length).toBe(4);
    const hold = screen.getAllByRole("button", { name: /^Raise/ })[1] as HTMLButtonElement;
    expect(hold.disabled).toBe(true);
  });

  it("says so when it can't load", async () => {
    getGrowth.mockResolvedValue({ view: null, refused: "x" });
    render(<HerGrowth />);
    expect(await screen.findByText(/couldn't be loaded/)).toBeTruthy();
  });
});
