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
    expect(screen.getByText(/since (2 March|March 2)/)).toBeTruthy();
    expect(screen.getByText("Looking back pays 2 more.")).toBeTruthy();
    expect(screen.getByText(/The Ledger, fading · 13 days left/)).toBeTruthy();
  });

  it("unaligned and reflection-off read as plain words, never a verdict", async () => {
    getSoumayaFaction.mockResolvedValue({ reflect: true, faction: null, gifts: [] });
    render(<HerFaction />);
    expect(await screen.findByText(/stands with no faction yet/)).toBeTruthy();
    cleanup();
    getSoumayaFaction.mockResolvedValue({ reflect: false, faction: null, gifts: [] });
    render(<HerFaction />);
    expect(await screen.findByText(/reflection is off/)).toBeTruthy();
  });
});
