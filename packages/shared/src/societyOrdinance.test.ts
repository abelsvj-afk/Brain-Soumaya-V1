import { describe, it, expect } from "vitest";
import { FREE_BERTH_DRIFT_MS, NEUTRAL_CURRENTS, ORDINANCES, WORLD_GOVERNORS, ordinanceOf, ordinancesToday, societyDay, warpCost, warpFare } from "./index.js";

/** Society Slice B (docs/specs/society-upgrade-2026-12-31.md §4): each ordinance's words promise only its real effect. */
describe("ordinances", () => {
  it("every decree but the common day has an effect and says it in words without numbers it does not keep", () => {
    for (const o of ORDINANCES) {
      const has = Object.keys(o.effect).length > 0;
      expect(has).toBe(o.id !== "common-day");
      expect(!!o.effectWords).toBe(has);
      // The old texts promised things nothing did: waived fees, fuel changing hands.
      expect(o.text).not.toMatch(/fees waived|fuel and goods change hands/);
    }
  });

  it("a fare follows the destination's decree, never below 1, and a free leg stays free", () => {
    const base = warpCost("home", "great-station");
    expect(warpFare("home", "great-station", { "great-station": "open-hands" })).toBe(base - 1);
    expect(warpFare("home", "great-station", { "great-station": "tightened-lanes" })).toBe(base + 1);
    expect(warpFare("home", "great-station", { "great-station": "festival" })).toBe(base);
    expect(warpFare("home", "great-station", null)).toBe(base);
    expect(warpFare("great-station", "home", { home: "tightened-lanes" })).toBe(0);
    expect(warpFare("scale", "scale", { scale: "tightened-lanes" })).toBe(0);
    for (const from of Object.keys(WORLD_GOVERNORS))
      for (const to of Object.keys(WORLD_GOVERNORS)) if (from !== to) expect(warpFare(from, to, { [to]: "open-hands" })).toBeGreaterThanOrEqual(1);
  });

  it("the Free Berth drift stays past the drift bonus's half-minute floor", () => {
    expect(FREE_BERTH_DRIFT_MS).toBeGreaterThanOrEqual(30_000);
  });

  it("the server's fixed ordinances win over the pure ones when the society carries them", () => {
    const s = societyDay({ ...NEUTRAL_CURRENTS }, "2027-01-05");
    const pure = ordinancesToday(s);
    expect(ordinanceOf(s, "scale").id).toBe(pure.scale);
    const other = ORDINANCES.find((o) => o.id !== pure.scale)!.id;
    expect(ordinanceOf({ ...s, ordinances: { scale: other } }, "scale").id).toBe(other);
  });
});
