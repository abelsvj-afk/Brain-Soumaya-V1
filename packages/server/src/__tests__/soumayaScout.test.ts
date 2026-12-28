/** Soumaya's scout — slice 1 of docs/specs/soumaya-scout-travel-witness-2026-12-28.md. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type DbHandle } from "../db/client.js";
import { ERRANDS, NPC_CAST, STORY_BANNED, STORY_ENTRY_BY_ID, npcLocation, HAPPENING_SLOT_MS, durationWords, happeningFor, scoutPhase, scoutTravelMs } from "@brain/shared";
import { EconomyRepo } from "../economy.js";
import { INCLUDED_TABLES } from "../backup/inventory.js";
import { SpacesRepo } from "../auth/spaces.js";
import {
  AWAY_AFTER_MS,
  RESERVE_MAX,
  purposes,
  scoutView,
  setScoutStopped,
  tickScout,
  userSeen,
  turnScoutBack,
  sendScout,
  teleportScout,
  visitedOpenWorlds,
  STAY_MS,
  checkScout,
  sendErrand,
  searchSightings,
  scoutSnapshotLines,
  witnessTogether,
} from "../soumaya/scout.js";
import { chooseMemory, dismissFind, moodNow, refineMemory } from "../soumaya/knacks.js";

const T0 = Date.parse("2026-12-01T12:00:00Z");
const MIN = 60_000;
const HOUR = 60 * MIN;
let h: DbHandle;

beforeEach(() => {
  h = createDb(":memory:");
});
afterEach(() => h.sqlite.close());

function visit(space: string, world: string, n = 0): void {
  const at = new Date(T0 - 1000 * HOUR + n * MIN).toISOString();
  h.sqlite
    .prepare(
      `INSERT INTO travel_journeys (id, space_id, client_key, kind, origin, destination, state, fuel_charged, created_at, cancel_deadline)
       VALUES (?, ?, ?, 'drift', 'home', ?, 'arrived', 0, ?, ?)`,
    )
    .run(`${space}-${world}`, space, `${space}-${world}`, world, at, at);
}

/** Every backed-up table's contents, except the two she is allowed to write. */
function everythingElse(): string {
  return JSON.stringify(
    [...INCLUDED_TABLES]
      .filter((t) => !t.startsWith("scout_") && !/fts|^vec_/.test(t))
      .map((t) => [t, h.sqlite.prepare(`SELECT COUNT(*) AS n FROM "${t}"`).get(), h.sqlite.prepare(`SELECT * FROM "${t}" LIMIT 50`).all()]),
  );
}

describe("when she goes", () => {
  it("only once the user is away, and only where they have been", () => {
    userSeen(h, "a", T0);
    tickScout(h, "a", T0 + HOUR);
    expect(scoutView(h, "a", T0 + HOUR).out).toBeNull(); // nowhere visited yet
    visit("a", "deep-past");
    tickScout(h, "a", T0 + AWAY_AFTER_MS - MIN);
    expect(scoutView(h, "a").out).toBeNull(); // still here
    tickScout(h, "a", T0 + AWAY_AFTER_MS);
    const out = scoutView(h, "a", T0 + AWAY_AFTER_MS).out!;
    expect(out.destination).toBe("deep-past");
    expect(out.reason.length).toBeGreaterThan(0);
    expect(out.reached).toBe(false);
  });

  it("never passes a closed gate, even to a world in the ledger", () => {
    for (const w of ["people", "faded-ward", "eternity", "scale"]) visit("a", w);
    expect(visitedOpenWorlds(h, "a")).toEqual(["scale"]);
  });

  it("changes nothing of the user's", () => {
    visit("a", "deep-past");
    visit("a", "scale", 1);
    userSeen(h, "a", T0);
    const before = everythingElse();
    for (let t = T0; t < T0 + 72 * HOUR; t += 5 * MIN) tickScout(h, "a", t);
    expect(everythingElse()).toBe(before);
  });
});

describe("coming home", () => {
  beforeEach(() => {
    visit("a", "deep-past");
    userSeen(h, "a", T0);
  });

  it("keeps flying when the app opens, and says where she is, once", () => {
    tickScout(h, "a", T0 + HOUR);
    const seen = userSeen(h, "a", T0 + HOUR + 2 * MIN)!;
    expect(seen.destination).toBe("deep-past");
    expect(seen.endedAt).toBeNull();
    expect(scoutView(h, "a", T0 + HOUR + 2 * MIN).out).not.toBeNull();
    expect(userSeen(h, "a", T0 + HOUR + 5 * MIN)).toBeNull();
  });

  it("finishes on time after downtime", () => {
    tickScout(h, "a", T0 + HOUR);
    tickScout(h, "a", T0 + 50 * HOUR);
    const [trip] = scoutView(h, "a").trips;
    expect(Date.parse(trip!.endedAt!) - Date.parse(trip!.departedAt)).toBe(2 * scoutTravelMs("deep-past") + STAY_MS);
    expect(trip!.reached).toBe(true);
  });

  it("stop turns her round, and she does not leave again", () => {
    tickScout(h, "a", T0 + HOUR);
    setScoutStopped(h, "a", true, T0 + HOUR + MIN);
    tickScout(h, "a", T0 + 40 * HOUR);
    expect(scoutView(h, "a").out).toBeNull();
    expect(scoutView(h, "a").trips).toHaveLength(1);
  });

  it("two ticks cannot send her twice", () => {
    tickScout(h, "a", T0 + HOUR);
    tickScout(h, "a", T0 + HOUR);
    expect(h.sqlite.prepare(`SELECT COUNT(*) AS n FROM scout_trips`).get()).toEqual({ n: 1 });
  });
});

describe("scale", () => {
  it("takes longer the farther it is, hours not seconds, and twice as long when tired", () => {
    expect(scoutTravelMs("the-yard")).toBeLessThan(scoutTravelMs("people"));
    expect(scoutTravelMs("the-yard")).toBeGreaterThan(HOUR);
    expect(scoutTravelMs("quiet-archive")).toBeLessThan(4 * HOUR);
    expect(scoutTravelMs("people", true)).toBeCloseTo(scoutTravelMs("people") * 2, -1);
    expect(durationWords(145 * MIN)).toBe("2 h 25 min");
  });

});

describe("calling her back", () => {
  const travel = scoutTravelMs("deep-past");
  const left = T0 + HOUR;
  const half = left + travel / 2;
  const fuel = () => new EconomyRepo(h, "a").get();

  beforeEach(() => {
    visit("a", "deep-past");
    userSeen(h, "a", T0);
    tickScout(h, "a", left);
  });

  it("flying home takes as long as she had flown, costs nothing and sees nothing", () => {
    const before = fuel();
    turnScoutBack(h, "a", half);
    const out = scoutView(h, "a", half).out!;
    expect(out.turnedBack).toBe(true);
    expect(Date.parse(out.homeAt) - half).toBeCloseTo(travel / 2, -1);
    expect(scoutPhase(out, half + travel / 4).at).toBeCloseTo(0.25, 2);
    turnScoutBack(h, "a", half + MIN); // a second tap changes nothing
    expect(scoutView(h, "a", half).out!.homeAt).toBe(out.homeAt);
    tickScout(h, "a", half + travel / 2);
    const [trip] = scoutView(h, "a").trips;
    expect(trip!.progress).toBeCloseTo(0.5, 2);
    expect(trip!.reached).toBe(false);
    expect(trip!.saw).toEqual([]);
    expect(fuel()).toBe(before);
  });

  it("teleporting spends the shown fuel once and has her aboard", () => {
    const price = scoutView(h, "a", half).teleportCost!;
    const before = fuel();
    expect(teleportScout(h, "a", price, half)).toEqual({ ok: true, cost: price });
    expect(teleportScout(h, "a", price, half)).toEqual({ ok: false, why: "aboard" });
    expect(fuel()).toBeCloseTo(before - price, 0);
    expect(scoutView(h, "a", half).out).toBeNull();
  });

  it("refuses a price that has risen, and an empty tank, leaving her out", () => {
    const early = scoutView(h, "a", left + MIN).teleportCost!;
    const later = scoutView(h, "a", left + travel).teleportCost!;
    expect(later).toBeGreaterThan(early);
    expect(teleportScout(h, "a", early, left + travel)).toEqual({ ok: false, why: "price" });
    new EconomyRepo(h, "a").spend(fuel());
    expect(teleportScout(h, "a", later, left + travel)).toEqual({ ok: false, why: "fuel" });
    expect(scoutView(h, "a", left + travel).out).not.toBeNull();
    expect(fuel()).toBeLessThan(1);
  });
});

describe("reasons and reserve", () => {
  it("prefers an unfinished road, then rests each reason for a week", () => {
    visit("a", "great-station");
    h.sqlite.prepare(`INSERT INTO story_roads (space_id, road_id, state) VALUES ('a', 'road.door-closed', 'taken')`).run();
    userSeen(h, "a", T0);
    expect(purposes(h, "a", T0)[0]!.reason).toContain("A Door Closed");
    tickScout(h, "a", T0 + HOUR);
    expect(purposes(h, "a", T0 + 2 * HOUR).map((p) => p.key)).not.toContain("road:road.door-closed");
  });

  it("over 30 days away: trips stay few, reasons do not repeat within a week, reserve stays in range", () => {
    for (const [i, w] of ["great-station", "growing-place", "deep-past", "quiet-archive", "scale"].entries()) visit("a", w, i);
    userSeen(h, "a", T0);
    for (let t = T0; t < T0 + 30 * 24 * HOUR; t += 5 * MIN) tickScout(h, "a", t);
    const rows = h.sqlite.prepare(`SELECT reason_key AS k, departed_at AS at, kind FROM scout_trips ORDER BY at`).all() as {
      k: string;
      at: string;
      kind: string;
    }[];
    const last = new Map<string, number>();
    for (const r of rows) {
      const at = Date.parse(r.at);
      if (last.has(r.k)) expect(at - last.get(r.k)!).toBeGreaterThanOrEqual(7 * 24 * HOUR);
      last.set(r.k, at);
    }
    console.log(`[scout sim] ${rows.length} trips in 30 days, ${rows.filter((r) => r.kind === "drift").length} drifted`);
    expect(rows.length).toBeGreaterThan(10);
    expect(rows.length).toBeLessThan(60);
    const s = h.sqlite.prepare(`SELECT reserve FROM scout_state`).get() as { reserve: number };
    expect(s.reserve).toBeGreaterThanOrEqual(0);
    expect(s.reserve).toBeLessThanOrEqual(RESERVE_MAX);
  });
});

describe("privacy", () => {
  it("one brain sees only its own trips, and deleting it removes them", () => {
    const spaces = new SpacesRepo(h);
    const a = spaces.authOrCreate("alpha", "pass-1234")!.space.id;
    const b = spaces.authOrCreate("bravo", "pass-1234")!.space.id;
    visit(a, "deep-past");
    userSeen(h, a, T0);
    userSeen(h, b, T0);
    tickScout(h, a, T0 + HOUR);
    tickScout(h, b, T0 + HOUR);
    expect(scoutView(h, b).out).toBeNull();
    expect(scoutView(h, b).trips).toEqual([]);
    expect(spaces.deleteSpace(a, "pass-1234", "alpha")).toBe(true);
    expect(h.sqlite.prepare(`SELECT COUNT(*) AS n FROM scout_trips`).get()).toEqual({ n: 0 });
  });
});

describe("witnessing", () => {
  /** Away from T0, ticking every five minutes. */
  function run(hours: number): void {
    for (let t = T0; t < T0 + hours * HOUR; t += 5 * MIN) tickScout(h, "a", t);
  }

  it("records only once she has arrived, and only what was there", () => {
    visit("a", "great-station");
    userSeen(h, "a", T0);
    run(1);
    expect(scoutView(h, "a").out!.saw).toEqual([]); // still on the way
    run(12);
    const [trip] = scoutView(h, "a").trips;
    expect(trip!.saw.length).toBeGreaterThan(0);
    for (const line of trip!.saw) expect(line).toMatch(/ was .+\.$|No one was there\./);
    const early = h.sqlite
      .prepare(`SELECT COUNT(*) AS n FROM scout_log l JOIN scout_trips t ON t.id = l.trip_id WHERE l.seen_at < t.arrives_at OR l.seen_at >= t.leaves_at`)
      .get();
    expect(early).toEqual({ n: 0 });
  });

  it("leaves a gap for downtime instead of filling it in", () => {
    visit("a", "great-station");
    userSeen(h, "a", T0);
    tickScout(h, "a", T0 + HOUR);
    tickScout(h, "a", T0 + 40 * HOUR);
    expect(scoutView(h, "a").trips[0]!.saw).toEqual([]);
  });

  it("a repeated tick adds nothing, and nothing of the user's changes", () => {
    visit("a", "great-station");
    userSeen(h, "a", T0);
    const before = everythingElse();
    run(8);
    const count = () => (h.sqlite.prepare(`SELECT COUNT(*) AS n FROM scout_log`).get() as { n: number }).n;
    const n = count();
    run(8);
    expect(count()).toBe(n);
    expect(everythingElse()).toBe(before);
  });

  it("together: only for the world the ship is in", () => {
    visit("a", "great-station");
    expect(witnessTogether(h, "a", "deep-past", T0)).toBe(false);
    expect(witnessTogether(h, "a", "home", T0)).toBe(false);
    expect(witnessTogether(h, "a", "great-station", T0)).toBe(true);
    expect(witnessTogether(h, "b", "great-station", T0)).toBe(false);
    expect(scoutView(h, "b").together).toEqual([]);
  });

  it("forgets sightings older than 90 days", () => {
    visit("a", "great-station");
    witnessTogether(h, "a", "great-station", T0);
    witnessTogether(h, "a", "great-station", T0 + 100 * 24 * HOUR);
    const old = h.sqlite.prepare(`SELECT COUNT(*) AS n FROM scout_log WHERE seen_at < ?`).get(new Date(T0 + HOUR).toISOString());
    expect(old).toEqual({ n: 0 });
  });
});

describe("health line", () => {
  it("remembers the last check and a failure", () => {
    expect(scoutView(h, "b").lastCheck).toBeNull();
    checkScout(h, "b", T0);
    expect(scoutView(h, "b").lastCheck).toEqual({ at: new Date(T0).toISOString(), failed: false });
    checkScout({ ...h, sqlite: null as never }, "b", T0 + MIN);
    expect(scoutView(h, "b").lastCheck!.failed).toBe(true);
  });
});

describe("sending her", () => {
  it("goes where you pick, at once, without your fuel, one trip at a time", () => {
    visit("a", "deep-past");
    visit("a", "scale", 1);
    userSeen(h, "a", T0);
    const fuel = new EconomyRepo(h, "a").get();
    expect(sendScout(h, "a", "scale", T0)).toBeNull();
    const out = scoutView(h, "a", T0).out!;
    expect(out.destination).toBe("scale");
    expect(out.reason).toContain("You sent her");
    expect(sendScout(h, "a", "deep-past", T0 + MIN)).toBe("out");
    expect(new EconomyRepo(h, "a").get()).toBeCloseTo(fuel, 0);
  });

  it("refuses a world not visited or shut, and while stopped", () => {
    visit("a", "people");
    visit("a", "deep-past", 1);
    expect(sendScout(h, "a", "scale", T0)).toBe("closed");
    expect(sendScout(h, "a", "people", T0)).toBe("closed");
    setScoutStopped(h, "a", true, T0);
    expect(sendScout(h, "a", "deep-past", T0)).toBe("stopped");
    expect(scoutView(h, "a", T0).out).toBeNull();
  });

  it("lists the time she would really take, tired or not", () => {
    visit("a", "deep-past");
    const listed = () => scoutView(h, "a", T0).worlds[0]!.travelMs;
    expect(listed()).toBe(scoutTravelMs("deep-past"));
    h.sqlite.prepare(`UPDATE scout_state SET reserve = 0, reserve_at = ? WHERE space_id = 'a'`).run(new Date(T0).toISOString());
    expect(listed()).toBe(scoutTravelMs("deep-past", true));
  });
});

describe("reading strata", () => {
  const addMemory = (space: string, label: string, valence: number | null, daysAgo: number) =>
    Number(
      h.sqlite
        .prepare(`INSERT INTO nodes (space_id, label, type, content, emotional_weight, created_at) VALUES (?, ?, 'concept', ?, ?, ?)`)
        .run(space, label, label, valence, new Date(T0 - daysAgo * 24 * HOUR).toISOString()).lastInsertRowid,
    );
  /** One whole trip to the Deep Past, ticked while she is there. */
  const trip = (space: string, at: number): number => {
    expect(sendScout(h, space, "deep-past", at)).toBeNull();
    tickScout(h, space, at + scoutTravelMs("deep-past", false) + MIN);
    tickScout(h, space, at + scoutTravelMs("deep-past", false) + 2 * MIN);
    tickScout(h, space, at + 40 * HOUR);
    return at + 48 * HOUR;
  };

  it("brings one thing per trip, turn and turn about, without touching the brain or Book", () => {
    visit("a", "deep-past");
    addMemory("a", "An old good one", 0.6, 60);
    userSeen(h, "a", T0);
    const before = everythingElse();
    let at = trip("a", T0);
    at = trip("a", at);
    const finds = scoutView(h, "a", at).finds;
    expect(finds.map((f) => f.kind).sort()).toEqual(["memory", "rubbing"]);
    expect(finds.find((f) => f.kind === "memory")!.line).toBe("An old good one");
    expect(finds.find((f) => f.kind === "rubbing")!.line.startsWith("…")).toBe(true);
    expect(everythingElse()).toBe(before);
  });

  it("in a hard stretch brings only something good, and never another brain's", () => {
    addMemory("a", "Painful", -0.8, 60);
    addMemory("a", "Recent low one", -0.6, 2);
    addMemory("a", "Another low one", -0.6, 3);
    addMemory("b", "Someone else's joy", 0.9, 60);
    expect(moodNow(h, "a", T0)).toBe("hard");
    expect(chooseMemory(h, "a", T0)).toBeNull();
    const good = addMemory("a", "We got through it", 0.7, 90);
    expect(chooseMemory(h, "a", T0)!.id).toBe(good);
  });

  it("drops a memory once it is deleted or waved off", () => {
    visit("a", "deep-past");
    const id = addMemory("a", "Kept", 0.6, 60);
    userSeen(h, "a", T0);
    let at = trip("a", T0);
    at = trip("a", at);
    const mine = () => scoutView(h, "a", at).finds.filter((f) => f.kind === "memory");
    expect(mine()).toHaveLength(1);
    h.sqlite.prepare(`UPDATE nodes SET deleted_at = ? WHERE id = ?`).run(new Date(T0).toISOString(), id);
    expect(mine()).toHaveLength(0);
    h.sqlite.prepare(`UPDATE nodes SET deleted_at = NULL WHERE id = ?`).run(id);
    dismissFind(h, "a", mine()[0]!.tripId);
    expect(mine()).toHaveLength(0);
    expect(chooseMemory(h, "a", at + 90 * 24 * HOUR)).toBeNull();
  });
});

describe("tending", () => {
  it("points at one cold plot per trip and tends nothing", () => {
    visit("a", "growing-place");
    const at = new Date(T0 - 60 * 24 * HOUR).toISOString();
    const add = (label: string, when: string) =>
      h.sqlite.prepare(`INSERT INTO nodes (space_id, label, type, content, created_at) VALUES ('a', ?, 'concept', ?, ?)`).run(label, label, when);
    add("Cold one", at);
    add("Fresh one", new Date(T0).toISOString());
    userSeen(h, "a", T0);
    const before = everythingElse();
    expect(sendScout(h, "a", "growing-place", T0)).toBeNull();
    const there = T0 + scoutTravelMs("growing-place", false) + MIN;
    tickScout(h, "a", there);
    tickScout(h, "a", there + MIN);
    const finds = scoutView(h, "a", there + MIN).finds;
    expect(finds.map((f) => [f.kind, f.line])).toEqual([["plot", "Cold one"]]);
    expect(everythingElse()).toBe(before);
    expect(scoutView(h, "a", there + MIN).reading).toBe(0); // tending is not reading
    expect(scoutView(h, "b", there + MIN).finds).toEqual([]);
  });
});

describe("meetings she sees", () => {
  it("records the same meeting the shared world rule gives, once", () => {
    visit("a", "great-station");
    // The first half hour from T0 in which two characters meet there.
    let slot = T0;
    while (!happeningFor("great-station", slot)) slot += HAPPENING_SLOT_MS;
    expect(witnessTogether(h, "a", "great-station", slot + MIN)).toBe(true);
    witnessTogether(h, "a", "great-station", slot + 2 * MIN);
    const met = h.sqlite.prepare(`SELECT line FROM scout_log WHERE space_id = 'a' AND npc_id LIKE 'meeting|%'`).all() as { line: string }[];
    expect(met).toHaveLength(1);
    expect(met[0]!.line).toMatch(/^.+ and .+ (met to trade|stopped to talk)( at .+)?\.$/);
  });
});

describe("the model's part in choosing a memory", () => {
  const setup = () => {
    visit("a", "deep-past");
    const ids = ["First", "Second"].map((label, i) =>
      Number(
        h.sqlite
          .prepare(`INSERT INTO nodes (space_id, label, type, content, emotional_weight, created_at) VALUES ('a', ?, 'concept', 'private words', 0.6, ?)`)
          .run(label, new Date(T0 - (60 - i) * 24 * HOUR).toISOString()).lastInsertRowid,
      ),
    );
    h.sqlite
      .prepare(`INSERT INTO scout_finds (space_id, trip_id, kind, ref, why, found_at) VALUES ('a', 't', 'memory', ?, 'w', ?)`)
      .run(String(ids[0]), new Date(T0).toISOString());
    return ids;
  };
  const ref = () => (h.sqlite.prepare(`SELECT ref FROM scout_finds WHERE trip_id = 't'`).get() as { ref: string }).ref;

  it("takes one from the allowed list, sending titles only", async () => {
    const ids = setup();
    let sent = "";
    await refineMemory(h, "a", "t", async (_b, c) => ((sent = JSON.stringify(c)), [1]), T0);
    expect(ref()).toBe(String(ids[1]));
    expect(sent).not.toContain("private words");
  });

  it("may choose none, and then nothing is shown", async () => {
    setup();
    await refineMemory(h, "a", "t", async () => [], T0);
    expect(scoutView(h, "a", T0).finds).toEqual([]);
  });

  it("keeps the rules' pick on an error or a nonsense answer", async () => {
    const ids = setup();
    for (const bad of [[0, 1], [9], [-1]]) await refineMemory(h, "a", "t", async () => bad, T0);
    await refineMemory(h, "a", "t", async () => Promise.reject(new Error("down")), T0);
    expect(ref()).toBe(String(ids[0]));
  });
});

describe("research", () => {
  const go = (at: number) => {
    expect(sendScout(h, "a", "quiet-archive", at)).toBeNull();
    const there = at + scoutTravelMs("quiet-archive", false) + MIN;
    tickScout(h, "a", there);
    tickScout(h, "a", there + MIN);
    tickScout(h, "a", at + 40 * HOUR);
    return at + 48 * HOUR;
  };

  it("leaves one note with a reason you can check, and none without one", () => {
    visit("a", "quiet-archive");
    const add = (label: string, content: string) =>
      h.sqlite.prepare(`INSERT INTO nodes (space_id, label, type, content, created_at) VALUES ('a', ?, 'concept', ?, ?)`).run(label, content, new Date(T0 - 100 * HOUR).toISOString());
    add("Unrelated", "zzzz qqqq");
    h.sqlite.prepare(`INSERT INTO story_finds (space_id, entry_id, found_at, source) VALUES ('a', 'sight.missing-stratum', ?, 'regard')`).run(new Date(T0).toISOString());
    userSeen(h, "a", T0);
    let at = go(T0);
    const notes = () => scoutView(h, "a", at).finds.filter((f) => f.kind === "note");
    expect(notes()).toEqual([]);
    add("Old stone", "the pages of the atlas");
    at = go(at);
    expect(notes().map((n) => n.line)).toEqual(["The Missing Stratum · Old stone"]);
    expect(notes()[0]!.why).toContain("“pages”");
    add("Second", "another set of pages");
    at = go(at);
    expect(notes()).toHaveLength(1); // the newer replaces the older
    expect(scoutSnapshotLines(h, "a").join("\n")).toContain("You brought back: The Missing Stratum");
  });
});

describe("searching what she has seen", () => {
  it("finds older sightings by word, only for this brain", () => {
    const add = (space: string, world: string, line: string, at: string, n: number) =>
      h.sqlite
        .prepare(`INSERT INTO scout_log (space_id, source, trip_id, world, npc_id, slot, line, seen_at) VALUES (?, 'scout', 't', ?, ?, ?, ?, ?)`)
        .run(space, world, `n${n}`, n, line, at);
    add("a", "great-station", "Hesk was refuelling.", "2026-11-01T00:00:00Z", 1);
    add("a", "deep-past", "Oru was reading.", "2026-11-02T00:00:00Z", 2);
    add("b", "deep-past", "Hesk was asleep.", "2026-11-03T00:00:00Z", 3);
    expect(searchSightings(h, "a", "hesk").map((s) => s.line)).toEqual(["Hesk was refuelling."]);
    expect(searchSightings(h, "a", "deep past").map((s) => s.line)).toEqual(["Oru was reading."]);
    expect(searchSightings(h, "a", "").map((s) => s.line)).toEqual(["Oru was reading.", "Hesk was refuelling."]);
    expect(searchSightings(h, "a", "nobody")).toEqual([]);
  });
});

describe("errands", () => {
  const hesk = NPC_CAST.find((c) => c.id === "hesk")!;
  const setup = () => {
    visit("a", hesk.home);
    userSeen(h, "a", T0);
    h.sqlite
      .prepare(`INSERT INTO scout_log (space_id, source, trip_id, world, npc_id, slot, line, seen_at) VALUES ('a', 'together', '', ?, 'hesk', 1, 'x', ?)`)
      .run(hesk.home, new Date(T0).toISOString());
    h.sqlite.prepare(`INSERT INTO story_finds (space_id, entry_id, found_at, source) VALUES ('a', 'obj.tin-soldier', ?, 'regard')`).run(new Date(T0).toISOString());
  };
  /** The first minute from T0 at which Hesk is home and is (or is not) still there on arrival. */
  const when = (stays: boolean): number => {
    for (let at = T0; ; at += 10 * MIN) {
      if (npcLocation(hesk, at) === hesk.home && (npcLocation(hesk, at + scoutTravelMs(hesk.home, false)) === hesk.home) === stays) return at;
    }
  };

  it("offers only what the user has found, for someone met together", () => {
    expect(scoutView(h, "a", T0).errands).toEqual([]);
    expect(sendErrand(h, "a", "hesk.soldier", T0)).toBe("closed");
    setup();
    expect(scoutView(h, "a", T0).errands.map((e) => e.id)).toEqual(["hesk.soldier"]);
  });

  it("brings the reply once home, never asks again, and changes no story or meeting", () => {
    setup();
    const at = when(true);
    const before = everythingElse();
    expect(sendErrand(h, "a", "hesk.soldier", at)).toBeNull();
    const later = at + 40 * HOUR;
    tickScout(h, "a", later);
    const trip = scoutView(h, "a", later).trips[0]!;
    expect(trip.errand!.reply).toContain("I polish");
    expect(scoutView(h, "a", later).errands).toEqual([]);
    expect(everythingElse()).toBe(before);
  });

  it("can fail, says why, and can be tried again", () => {
    setup();
    const at = when(false);
    expect(sendErrand(h, "a", "hesk.soldier", at)).toBeNull();
    const later = at + 40 * HOUR;
    tickScout(h, "a", later);
    const view = scoutView(h, "a", later);
    expect(view.trips[0]!.errand).toMatchObject({ reply: null, failed: "Hesk had moved on before she got there." });
    expect(view.errands.map((e) => e.id)).toEqual(["hesk.soldier"]);
  });
});

describe("errand writing", () => {
  it("is well formed: real people and entries, short, no banned wording", () => {
    for (const e of ERRANDS) {
      expect(NPC_CAST.some((c) => c.id === e.npc)).toBe(true);
      expect(STORY_ENTRY_BY_ID.has(e.needs)).toBe(true);
      expect(e.reply).not.toMatch(/\d/);
      expect(e.reply.split(/\s+/).length).toBeLessThanOrEqual(32);
      for (const banned of STORY_BANNED) expect(e.reply).not.toMatch(banned);
    }
  });
});
