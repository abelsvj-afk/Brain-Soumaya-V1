/** Who she stands with — docs/specs/step-3-visitors-factions-hold-2026-12-31.md §2, §2b. */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

const getSoumayaFaction = vi.fn();
vi.mock("../api/faction.js", () => ({ getSoumayaFaction: (...a: unknown[]) => getSoumayaFaction(...a) }));

import { HerFaction } from "./HerFaction.js";

beforeEach(() => vi.resetAllMocks());
afterEach(() => cleanup());

describe("HerFaction", () => {
  it("names her faction and the date in words, the full gift, and a fading one with its days left", async () => {
    getSoumayaFaction.mockResolvedValue({
      reflect: true,
      faction: { id: "choir", name: "The Choir", since: "2027-03-02" },
      gifts: [
        { faction: "choir", name: "The Choir", words: "Looking back pays 2 more", fadingDaysLeft: null },
        { faction: "ledger", name: "The Ledger", words: "Your tank holds 25 more and fills a little faster", fadingDaysLeft: 13 },
      ],
    });
    render(<HerFaction />);
    expect(await screen.findByText("The Choir")).toBeTruthy();
    expect(screen.getByText(/Since (2 March|March 2)/)).toBeTruthy();
    expect(screen.getByText(/Looking back pays 2 more\./)).toBeTruthy();
    // Shapes, not colour alone: her crest and the fading one's, each drawn.
    expect(document.querySelector(".crest-choir")).toBeTruthy();
    expect(document.querySelector(".faction-ember .crest-ledger")).toBeTruthy();
    expect(screen.getByText(/The Ledger, fading · 13 days left/)).toBeTruthy();
  });

  it("unaligned and reflection-off read as plain words, never a verdict", async () => {
    getSoumayaFaction.mockResolvedValue({ reflect: true, faction: null, gifts: [] });
    render(<HerFaction />);
    expect(await screen.findByText(/stands with no faction yet/)).toBeTruthy();
    expect(screen.getByText("The five are listening")).toBeTruthy();
    cleanup();
    getSoumayaFaction.mockResolvedValue({ reflect: false, faction: null, gifts: [] });
    render(<HerFaction />);
    expect(await screen.findByText(/reflection is off/)).toBeTruthy();
  });
});

describe("taking a place", () => {
  it("the crest draws itself in once per device for a new faction, and not again", async () => {
    localStorage.clear();
    const v = { reflect: true, faction: { id: "wardens", name: "The Wardens", since: "2027-03-02" }, gifts: [{ faction: "wardens", name: "The Wardens", words: "Clearing a task pays 3 more, a drift 1 more", fadingDaysLeft: null }] };
    getSoumayaFaction.mockResolvedValue(v);
    render(<HerFaction />);
    await screen.findByText("The Wardens");
    expect(document.querySelector(".crest-draw-in")).toBeTruthy();
    cleanup();
    render(<HerFaction />);
    await screen.findByText("The Wardens");
    expect(document.querySelector(".crest-draw-in")).toBeNull();
  });
});
