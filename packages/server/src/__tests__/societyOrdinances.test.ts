import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createDb, type DbHandle } from "../db/client.js";
import { warpArrivalBonus, warpCost } from "@brain/shared";
import { EconomyRepo } from "../economy.js";
import { TravelRepo } from "../repositories/travel.repo.js";
import { resetSocietyCache, setOrdinancesForTests, worldOrdinances } from "../society/society.js";
import { answerQuestion, type HarborPerception } from "../npcs/harbor.js";

/**
 * Society Slice B (docs/specs/society-upgrade-2026-12-31.md §4): an ordinance does what it says. Fares are charged with the
 * same `warpFare` the board shows; Market Day gives one more fuel back; a warp home stays free whatever the decree.
 */
const T0 = Date.parse("2026-12-31T12:00:00.000Z");
let handle: DbHandle;
beforeEach(() => {
  handle = createDb(":memory:");
  new EconomyRepo(handle, "spaceA").get();
});
afterEach(() => {
  setOrdinancesForTests({});
  handle.sqlite.close();
});

function warp(t: TravelRepo, key: string, destination: string, at: number) {
  const j = t.depart({ clientKey: key, kind: "warp", destination }, at);
  const settled = t.settle(j.id, Date.parse(j.cancelDeadline) + 1000)!;
  const arrived = t.arrive(j.id, Date.parse(settled.departedAt!) + 20_000)!;
  return { settled, outcome: t.bonusOutcome(arrived.id)! };
}

describe("ordinances keep their word", () => {
  const base = warpCost("home", "great-station");

  it("Open Hands Day: a warp into that world costs 1 less", () => {
    setOrdinancesForTests({ "great-station": "open-hands" });
    const { settled } = warp(new TravelRepo(handle, "spaceA"), "a", "great-station", T0);
    expect(settled.fuelCharged).toBe(base - 1);
  });

  it("Tightened Lanes: a warp into that world costs 1 more", () => {
    setOrdinancesForTests({ "great-station": "tightened-lanes" });
    const { settled } = warp(new TravelRepo(handle, "spaceA"), "a", "great-station", T0);
    expect(settled.fuelCharged).toBe(base + 1);
  });

  it("Market Day: a warp arrival there gives back one more fuel, and still never more than it cost", () => {
    setOrdinancesForTests({ "great-station": "market-day" });
    const { settled, outcome } = warp(new TravelRepo(handle, "spaceA"), "a", "great-station", T0);
    expect(settled.fuelCharged).toBe(base);
    expect(outcome.amount).toBe(warpArrivalBonus(base) + 1);
    expect(outcome.amount).toBeLessThan(base);
  });

  it("a warp home is free on any day", () => {
    const t = new TravelRepo(handle, "spaceA");
    setOrdinancesForTests({ "great-station": "tightened-lanes", home: "tightened-lanes" });
    warp(t, "out", "great-station", T0);
    const { settled, outcome } = warp(t, "back", "home", T0 + 120_000);
    expect(settled.fuelCharged).toBe(0);
    expect(outcome.amount).toBe(0);
  });

  it("the travel state carries today's ordinances, and the harbor controller quotes the same price", () => {
    setOrdinancesForTests({ "great-station": "open-hands" });
    const state = new TravelRepo(handle, "spaceA").getState(T0);
    expect(state.ordinances["great-station"]).toBe("open-hands");
    const p = { currentWorld: "home", peopleGateOpen: false, ordinances: state.ordinances } as unknown as HarborPerception;
    expect(answerQuestion("routes", p)).toContain(`a warp costs ${base - 1} fuel`);
  });
});

describe("the server fixes a brain's ordinances for its day", () => {
  it("covers every governed world, and stays the same all day", () => {
    setOrdinancesForTests(null);
    resetSocietyCache();
    const morning = worldOrdinances(handle, "spaceA", T0);
    expect(Object.keys(morning)).toContain("great-station");
    // A memory added at noon cannot move a fare between the board showing it and the server charging it.
    handle.sqlite
      .prepare(`INSERT INTO nodes (space_id, label, type, content, emotional_weight, created_at) VALUES ('spaceA', 'fight', 'thought', 'a fight, a quarrel, angry, conflict, they argued and fought', 0.9, ?)`)
      .run(new Date(T0).toISOString());
    // Three hours on, past the society's own 10-minute cache, so only the day-fix can be holding them.
    expect(worldOrdinances(handle, "spaceA", T0 + 3 * 3_600_000)).toEqual(morning);
  });
});
