import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createDb, type DbHandle } from "../db/client.js";
import { NEUTRAL_CURRENTS, NPC_CAST, nextDayKey, ordinanceFor, type FactionId } from "@brain/shared";
import { resetSocietyCache, setOrdinancesForTests, setReflect, worldOrdinances } from "../society/society.js";
import { PetitionError, backingsFor, metFactions, petition, petitionsNow } from "../society/petitions.js";

/**
 * Society Slice C (docs/specs/society-upgrade-2026-12-31.md §5): back one faction in one reached world, once a day, only after
 * meeting one of its people; the next day that world's ordinance is drawn with the faction favoured. An empty brain reads as the
 * neutral society, so the expected ordinance is the pure `ordinanceFor` over NEUTRAL_CURRENTS.
 */
const WORLD = "great-station"; // governed by the Wardens: backing the Ledger there is a real ask
const memberOf = (f: FactionId) => NPC_CAST.find((m) => m.faction === f)!.id;
const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** A noon (UTC) whose next day the Ledger's petition actually changes in WORLD, so the test sees the effect, not luck. */
function dayWherePetitionMatters(): number {
  for (let d = 0; d < 60; d++) {
    const t = Date.parse("2026-12-01T12:00:00.000Z") + d * 86_400_000;
    const tomorrow = nextDayKey(dayOf(t));
    if (ordinanceFor(WORLD, NEUTRAL_CURRENTS, tomorrow, "ledger").id !== ordinanceFor(WORLD, NEUTRAL_CURRENTS, tomorrow).id) return t;
  }
  throw new Error("no such day in 60: the weight is too low");
}

let h: DbHandle;
const meet = (space: string, npc: string) =>
  h.sqlite.prepare(`INSERT INTO npc_knows_you (space_id, npc_id, kind, fact_key, created_at) VALUES (?, ?, 'met', '2026-12-01', '2026-12-01T00:00:00Z')`).run(space, npc);

beforeEach(() => {
  h = createDb(":memory:");
  setOrdinancesForTests(null); // these tests are about the real draw
  resetSocietyCache();
});
afterEach(() => {
  setOrdinancesForTests({});
  resetSocietyCache();
  h.sqlite.close();
});

describe("petitions", () => {
  it("only a met faction, in a reached, governed world, once a day", () => {
    const t = dayWherePetitionMatters();
    const code = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return (e as PetitionError).code;
      }
      return "ok";
    };
    expect(code(() => petition(h, "A", WORLD, "nobody", [WORLD], t))).toBe("UNKNOWN_FACTION");
    expect(code(() => petition(h, "A", "home", "ledger", ["home"], t))).toBe("NOT_GOVERNED");
    expect(code(() => petition(h, "A", WORLD, "ledger", [], t))).toBe("NOT_REACHED");
    expect(code(() => petition(h, "A", WORLD, "ledger", [WORLD], t))).toBe("NOT_MET");
    meet("A", memberOf("ledger"));
    expect([...metFactions(h, "A")]).toEqual(["ledger"]);
    expect(code(() => petition(h, "A", WORLD, "ledger", [WORLD], t))).toBe("ok");
    expect(code(() => petition(h, "A", WORLD, "ledger", [WORLD], t + 3_600_000))).toBe("ALREADY_PETITIONED");
    // the next day is a new day
    expect(code(() => petition(h, "A", WORLD, "ledger", [WORLD], t + 86_400_000))).toBe("ok");
  });

  it("takes effect the next day in that world only, and never in another brain", () => {
    const t = dayWherePetitionMatters();
    meet("A", memberOf("ledger"));
    const todayBefore = worldOrdinances(h, "A", t);
    petition(h, "A", WORLD, "ledger", [WORLD], t);
    resetSocietyCache();
    expect(worldOrdinances(h, "A", t)).toEqual(todayBefore); // today stays as it was fixed
    const tomorrow = t + 86_400_000;
    const backed = worldOrdinances(h, "A", tomorrow);
    expect(backed[WORLD]).toBe(ordinanceFor(WORLD, NEUTRAL_CURRENTS, dayOf(tomorrow), "ledger").id);
    expect(backed[WORLD]).not.toBe(ordinanceFor(WORLD, NEUTRAL_CURRENTS, dayOf(tomorrow)).id);
    const other = worldOrdinances(h, "B", tomorrow);
    expect(other[WORLD]).toBe(ordinanceFor(WORLD, NEUTRAL_CURRENTS, dayOf(tomorrow)).id);
    for (const w of Object.keys(backed)) if (w !== WORLD) expect(backed[w]).toBe(other[w]);
    // the panel sees it in force tomorrow, and as today's ask today
    expect(petitionsNow(h, "A", t).today?.faction).toBe("ledger");
    expect(petitionsNow(h, "A", tomorrow).inForce?.world).toBe(WORLD);
    expect(backingsFor(h, "A", dayOf(tomorrow + 86_400_000))).toEqual({}); // one day only
  });

  it("works with reflection off (it reads nothing of yours)", () => {
    const t = dayWherePetitionMatters();
    setReflect(h, "A", false);
    meet("A", memberOf("ledger"));
    petition(h, "A", WORLD, "ledger", [WORLD], t);
    expect(worldOrdinances(h, "A", t + 86_400_000)[WORLD]).toBe(ordinanceFor(WORLD, NEUTRAL_CURRENTS, dayOf(t + 86_400_000), "ledger").id);
  });
});
