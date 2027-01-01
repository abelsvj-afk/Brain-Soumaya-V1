import { describe, expect, it } from "vitest";
import { FACTIONS } from "./society.js";
import { FACTION_MARK, NO_GROUND, groundRecapLines, groundWords, timesWords } from "./factionGround.js";
import { recapSectionLines } from "./recap.js";

describe("faction ground words (step 3 §4)", () => {
  it("counts in words, and never says zero in the recap", () => {
    expect([1, 2, 7].map(timesWords)).toEqual(["once", "twice", "7 times"]);
    expect(groundWords({ faction: "open-hand", times: 12 })).toBe("You've stood with the Open Hand 12 times.");
    expect(groundRecapLines([{ faction: "ledger", times: 0 }])).toEqual([]);
    expect(groundRecapLines([{ faction: "ledger", times: 2 }])).toEqual(["You stood with the Ledger twice this week."]);
  });
  it("every faction has a mark and starts with no ground", () => {
    expect(NO_GROUND.map((g) => g.faction)).toEqual(FACTIONS.map((f) => f.id));
    for (const f of FACTIONS) expect(FACTION_MARK[f.id]).toBeTruthy();
  });
  it("the recap keeps 'ground' for what you did: the memory reading only draws a faction nearer", () => {
    const d = { society: { faction: "The Choir", why: "x" }, ground: [{ faction: "choir" as const, times: 1 }] } as unknown as Parameters<typeof recapSectionLines>[0];
    const lines = recapSectionLines({ ...d, kept: { count: 0, standout: null, grewMost: null }, lookingBack: { recalls: 0, links: 0, tended: 0 }, moved: { journeys: [] }, her: { trips: 0, finds: 0, lumen: 0, worlds: [], book: [] } } as never);
    expect(lines.society).toEqual(["The Choir drew nearer: x", "You stood with the Choir once this week."]);
  });
});
