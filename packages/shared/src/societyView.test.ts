import { describe, expect, it } from "vitest";
import { NEUTRAL_CURRENTS, societyDay, type Currents } from "./society.js";
import { FACTION_LORE, colourCaption, currentTrends, factionLore, rankFactions, societyHeadline, trendLines } from "./societyView.js";
import { STORY_ENTRY_BY_ID } from "./storyCanon.js";
import { STORY_BANNED } from "./story.js";

const c = (o: Partial<Currents>): Currents => ({ reverence: 0, giving: 0, ambition: 0, appetite: 0, friction: 0, weight: 0, peace: 0, ...o });

describe("ranked standing (spec §3)", () => {
  it("still names a leader when every absolute standing is low (the measured test brain)", () => {
    const s = societyDay(c({ reverence: 0.3, giving: 0.1, ambition: 0.33, appetite: 0.05, friction: 0.05, weight: 0.05, peace: 0.1 }), "2026-12-31");
    const r = rankFactions(s);
    expect(r[0]!.word).toBe("leads");
    expect(r.every((f) => f.standing < 0.35)).toBe(true);
  });
  it("calls a near-tie 'close behind' and a flat world 'evenly felt'", () => {
    const devout = rankFactions(societyDay(c({ reverence: 0.85, giving: 0.6, ambition: 0.3, appetite: 0.1, friction: 0.1, weight: 0.3, peace: 0.6 }), "d"));
    expect(devout[0]!.id).toBe("choir");
    const flat = rankFactions({ ...societyDay(null, "d"), factions: societyDay(null, "d").factions.map((f) => ({ ...f, standing: 0.05 })) });
    expect(flat.every((f) => f.word === "evenly felt")).toBe(true);
  });
  it("headline and colour caption never mention a score or verdict", () => {
    for (const s of [societyDay(null, "d"), societyDay({ ...NEUTRAL_CURRENTS }, "d"), societyDay(c({ weight: 0.9 }), "d")]) {
      for (const t of [societyHeadline(s), colourCaption(s)]) expect(t).not.toMatch(/\d|good|bad|score|sin/i);
    }
  });
});

describe("rising / easing", () => {
  it("needs a week with enough memories and a move past the dead band", () => {
    const season = c({ weight: 0.3, peace: 0.5 });
    expect(currentTrends(c({ weight: 0.6, peace: 0.2 }), season, 3)).toEqual({});
    expect(currentTrends(c({ weight: 0.4, peace: 0.45 }), season, 10)).toEqual({});
    const t = currentTrends(c({ weight: 0.6, peace: 0.2 }), season, 10);
    expect(t).toEqual({ weight: "rising", peace: "easing" });
    expect(trendLines(t).map((l) => l.text)).toEqual(["Weight has been rising this week.", "Peace has been easing this week."]);
  });
});

describe("faction history", () => {
  it("every paragraph opens from a real Book entry and keeps the Book's wording rules", () => {
    for (const paras of Object.values(FACTION_LORE)) {
      for (const p of paras) {
        for (const e of p.entries) expect(STORY_ENTRY_BY_ID.has(e), e).toBe(true);
        expect(p.text).not.toMatch(/\d/);
        for (const re of STORY_BANNED) expect(re.test(p.text), `${re}`).toBe(false);
      }
    }
  });
  it("opens nothing until something is found, and never says how much is held back", () => {
    expect(factionLore("choir", new Set())).toEqual({ open: [], more: true });
    const one = factionLore("choir", new Set(["sight.aldous-at-rest"]));
    expect(one.open).toHaveLength(1);
    expect(one.more).toBe(true);
  });
});
