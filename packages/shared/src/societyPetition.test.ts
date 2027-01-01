import { describe, expect, it } from "vitest";
import {
  NEUTRAL_CURRENTS,
  ORDINANCES,
  PETITION_NEVER,
  WORLD_GOVERNORS,
  nextDayKey,
  ordinanceFor,
  ordinancesToday,
  petitionAsks,
  previousDayKey,
  type Currents,
  type FactionId,
} from "./society.js";

const FACTIONS: FactionId[] = ["choir", "open-hand", "ledger", "undertow", "wardens"];
const BRAINS: Currents[] = [
  { ...NEUTRAL_CURRENTS },
  { ...NEUTRAL_CURRENTS, friction: 0.9, appetite: 0.6 },
  { ...NEUTRAL_CURRENTS, appetite: 0.9, reverence: 0.5 },
];
const days = (n: number) => Array.from({ length: n }, (_, d) => new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10));

describe("petitions (Slice C)", () => {
  it("each faction asks for exactly one kind decree", () => {
    for (const f of FACTIONS) {
      const o = petitionAsks(f);
      expect(o?.faction).toBe(f);
      expect(PETITION_NEVER.has(o!.id)).toBe(false);
      expect(o!.effect.warpFuelDelta ?? 0).toBeLessThanOrEqual(0);
      expect(o!.effect.stallsShut).toBeFalsy();
    }
  });

  it("a petition never makes a toll, a fast or a common day win where it would not have", () => {
    for (const c of BRAINS)
      for (const day of days(90))
        for (const w of Object.keys(WORLD_GOVERNORS))
          for (const f of FACTIONS) {
            const asked = ordinanceFor(w, c, day, f);
            if (PETITION_NEVER.has(asked.id)) expect(asked.id).toBe(ordinanceFor(w, c, day).id);
          }
  });

  it("a petition usually lands (measured floor)", () => {
    let won = 0;
    let n = 0;
    for (const c of BRAINS)
      for (const day of days(90))
        for (const w of Object.keys(WORLD_GOVERNORS))
          for (const f of FACTIONS) {
            n++;
            if (ordinanceFor(w, c, day, f).id === petitionAsks(f)!.id) won++;
          }
    expect(won / n).toBeGreaterThan(0.8);
    expect(won / n).toBeLessThan(0.95); // "likely", never a promise
  });

  it("only the backed world changes", () => {
    const day = "2026-03-04";
    const plain = ordinancesToday({ currents: NEUTRAL_CURRENTS, dayKey: day });
    const backed = ordinancesToday({ currents: NEUTRAL_CURRENTS, dayKey: day }, { "great-station": "ledger" });
    for (const w of Object.keys(plain)) if (w !== "great-station") expect(backed[w]).toBe(plain[w]);
    expect(ORDINANCES.some((o) => o.id === backed["great-station"])).toBe(true);
  });

  it("day keys step across months and years", () => {
    expect(nextDayKey("2026-12-31")).toBe("2027-01-01");
    expect(previousDayKey("2026-03-01")).toBe("2026-02-28");
  });
});
