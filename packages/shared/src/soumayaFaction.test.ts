import { describe, expect, it } from "vitest";
import { FACTION_GIFTS, combinedGift, dayDiff, decideFaction, fadeStrength, type FactionWatch, type Standing } from "./index.js";

const st = (lead: string, top = 0.6, rest = 0.3): Standing[] =>
  (["choir", "open-hand", "ledger", "undertow", "wardens"] as const).map((id) => ({ id, standing: id === lead ? top : rest }));
const day = (d: number) => new Date(Date.UTC(2027, 0, 1) + d * 86_400_000).toISOString().slice(0, 10);
const watches = (from: number, to: number, challenger: FactionWatch["challenger"], lead = 0.3): FactionWatch[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ day: day(from + i), challenger, lead }));

describe("joining", () => {
  it("joins the leading faction only once the reading is sure enough", () => {
    expect(decideFaction({ current: null, sinceDay: null, today: day(0), standings: st("ledger"), confidence: 0.49, recent: [] })).toEqual({ kind: "none" });
    expect(decideFaction({ current: null, sinceDay: null, today: day(0), standings: st("ledger"), confidence: 0.5, recent: [] })).toEqual({ kind: "join", faction: "ledger" });
  });
});

describe("switching (21-day stay, a 0.10 lead on 7 observed days in a row)", () => {
  const base = { current: "choir" as const, sinceDay: day(0), confidence: 0.9 };
  it("never switches inside the 21-day stay, however strong the lead", () => {
    const d = decideFaction({ ...base, today: day(20), standings: st("ledger"), recent: watches(10, 19, "ledger") });
    expect(d.kind).toBe("stay");
  });
  it("switches on the 7th day in a row once the stay is over", () => {
    expect(decideFaction({ ...base, today: day(30), standings: st("ledger"), recent: watches(24, 29, "ledger") })).toEqual({ kind: "switch", faction: "ledger" });
    expect(decideFaction({ ...base, today: day(30), standings: st("ledger"), recent: watches(25, 29, "ledger") }).kind).toBe("stay");
  });
  it("a gap in the days, a different leader or a thin lead restarts the count", () => {
    const gap = watches(24, 29, "ledger").filter((w) => w.day !== day(27));
    expect(decideFaction({ ...base, today: day(30), standings: st("ledger"), recent: gap }).kind).toBe("stay");
    const mixed = watches(24, 29, "ledger").map((w) => (w.day === day(26) ? { ...w, challenger: "wardens" as const } : w));
    expect(decideFaction({ ...base, today: day(30), standings: st("ledger"), recent: mixed }).kind).toBe("stay");
    expect(decideFaction({ ...base, today: day(30), standings: st("ledger", 0.38, 0.3), recent: watches(24, 29, "ledger") }).kind).toBe("stay");
  });
  it("an unsure day never counts toward a switch, and never unaligns her", () => {
    const d = decideFaction({ ...base, today: day(30), standings: st("ledger"), confidence: 0.1, recent: watches(24, 29, "ledger") });
    expect(d).toEqual({ kind: "stay", watch: { day: day(30), challenger: null, lead: 0 } });
  });
});

describe("the gift and its fade", () => {
  it("follows the plan's table: 2/3, 1/3, 1/6, then gone at 21 days", () => {
    expect([0, 6, 7, 13, 14, 20, 21].map(fadeStrength)).toEqual([2 / 3, 2 / 3, 1 / 3, 1 / 3, 1 / 6, 1 / 6, 0]);
    expect(dayDiff("2027-01-01", "2027-01-22")).toBe(21);
  });
  it("the new faction is full at once; the old one fades, rounded to whole fuel", () => {
    const g = combinedGift("choir", "ledger", 8);
    expect(g.reviewDelta).toBe(2);
    expect(g.fuelCapDelta).toBe(Math.round(25 / 3));
    expect(combinedGift("choir", "ledger", 21).fuelCapDelta).toBe(0);
  });
  it("one faction is never counted twice", () => {
    const g = combinedGift("undertow", "undertow", 0);
    expect(g.discoveryDelta).toBe(FACTION_GIFTS.undertow.gift.discoveryDelta);
  });
  it("unaligned: no gift at all", () => {
    expect(Object.values(combinedGift(null, null, 0)).every((v) => v === 0)).toBe(true);
  });
});
