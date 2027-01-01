/** Lumen and her stats — docs/specs/lumen-and-her-stats-2026-12-31.md §8. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createDb, type DbHandle } from "../db/client.js";
import { buildContext, type AppContext } from "../context.js";
import { createApp } from "../api/server.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import { STAT_BUDGET, STAT_CAP, STAT_MAX_LEVEL, scoutNumbers, scoutTravelMs, statCost, statShare, NO_LEVELS, skillRank } from "@brain/shared";
import { effectiveScoutNumbers, growthView, habitDays, lumenBalance, noteOwnLink, raiseStat, settleLumen, undoRaise } from "../soumaya/lumen.js";
import { scoutView, tickScout, userSeen, AWAY_AFTER_MS } from "../soumaya/scout.js";

const T0 = Date.parse("2027-01-10T12:00:00Z");
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
let h: DbHandle;

beforeEach(() => {
  h = createDb(":memory:");
});
afterEach(() => h.sqlite.close());

function memory(space: string, atMs: number, content = "a thought"): void {
  h.sqlite
    .prepare(`INSERT INTO nodes (space_id, label, type, content, created_at) VALUES (?, 'm', 'idea', ?, ?)`)
    .run(space, content, new Date(atMs).toISOString());
}

function trip(space: string, id: string, endedMs: number, found = false): void {
  const at = new Date(endedMs).toISOString();
  h.sqlite
    .prepare(
      `INSERT INTO scout_trips (id, space_id, destination, reason_key, reason, kind, cost, departed_at, arrives_at, leaves_at, ended_at, outcome)
       VALUES (?, ?, 'deep-past', 'k', 'r', 'warp', 0, ?, ?, ?, ?, 'completed')`,
    )
    .run(id, space, at, at, at, at);
  if (found) {
    h.sqlite
      .prepare(`INSERT INTO scout_finds (space_id, trip_id, kind, ref, why, found_at) VALUES (?, ?, 'memory', '1', 'w', ?)`)
      .run(space, id, at);
  }
}

const give = (space: string, n: number) =>
  h.sqlite.prepare(`INSERT INTO lumen_ledger (space_id, delta, reason, ref, created_at) VALUES (?, ?, 'test', ?, ?)`).run(space, n, String(Math.random()), new Date(T0).toISOString());

describe("the ledger", () => {
  it("pays the day's first memory once a day, and each trip once", () => {
    memory("a", T0);
    memory("a", T0 + HOUR);
    memory("a", T0 + DAY);
    trip("a", "t1", T0);
    trip("a", "t2", T0, true);
    settleLumen(h, "a", T0 + 2 * DAY);
    settleLumen(h, "a", T0 + 2 * DAY);
    // 2 days × 1, two trips × 3, one find × 2.
    expect(lumenBalance(h, "a")).toBe(2 + 6 + 2);
    expect(lumenBalance(h, "b")).toBe(0);
  });

  it("pays nothing for what happened before Lumen began", () => {
    memory("a", Date.parse("2026-12-20T12:00:00Z"));
    trip("a", "old", Date.parse("2026-12-20T12:00:00Z"));
    settleLumen(h, "a", T0);
    expect(lumenBalance(h, "a")).toBe(0);
  });

  it("pays streak milestones once each, for a streak alive since Lumen began", () => {
    h.sqlite.prepare(`INSERT INTO space_meta (space_id, streak, last_active_date) VALUES ('a', 31, '2027-01-10')`).run();
    settleLumen(h, "a", T0);
    settleLumen(h, "a", T0);
    expect(lumenBalance(h, "a")).toBe(10 + 25);
  });

  it("never goes below zero", () => {
    expect(raiseStat(h, "a", "swift", 0, T0)).toBe("short");
    expect(lumenBalance(h, "a")).toBe(0);
  });
});

describe("her stats", () => {
  it("cost 5 × (L + 1) and stop at the 40% cap", () => {
    expect([0, 1, 9].map(statCost)).toEqual([5, 10, 50]);
    expect(statShare(STAT_MAX_LEVEL)).toBeCloseTo(STAT_CAP);
    // A later source added on top cannot pass the cap.
    expect(statShare(STAT_MAX_LEVEL, 0.3)).toBeCloseTo(STAT_CAP);
    const top = scoutNumbers({ swift: 10, hold: 10, reach: 10, rekindle: 10, sense: 10 });
    expect(top.travelFactor).toBeCloseTo(0.6);
    expect(top.stayMs).toBe(84 * MIN);
    expect(top.reserveMax).toBe(42);
    expect(top.restMs).toBe(18 * MIN);
    expect(top.reservePerHour).toBeCloseTo(1.4);
  });

  it("refuse a stale level, so a double tap buys once", () => {
    give("a", 100);
    expect(raiseStat(h, "a", "swift", 0, T0)).toBeNull();
    expect(raiseStat(h, "a", "swift", 0, T0)).toBe("stale");
    expect(growthView(h, "a", T0).stats.find((s) => s.stat === "swift")!.level).toBe(1);
    expect(lumenBalance(h, "a")).toBe(95);
  });

  it("can be undone within 10 s, not after", () => {
    give("a", 100);
    raiseStat(h, "a", "hold", 0, T0);
    expect(growthView(h, "a", T0 + 5000).undo?.stat).toBe("hold");
    expect(undoRaise(h, "a", "hold", T0 + 5000)).toBe(true);
    expect(lumenBalance(h, "a")).toBe(100);
    raiseStat(h, "a", "hold", 0, T0 + 6000);
    expect(undoRaise(h, "a", "hold", T0 + 17_000)).toBe(false);
    expect(effectiveScoutNumbers(h, "a").stayMs).toBe(Math.round(60 * MIN * 1.04));
  });

  it("Sense waits for expeditions", () => {
    give("a", 100);
    expect(raiseStat(h, "a", "sense", 0, T0)).toBe("not-yet");
    expect(raiseStat(h, "a", "luck", 0, T0)).toBe("unknown");
  });
});

describe("her build", () => {
  it("holds 20 levels in all, so two stats at the top leave nothing for the rest", () => {
    expect(STAT_BUDGET).toBe(20);
    give("a", 1000);
    for (const stat of ["swift", "hold"] as const) {
      for (let l = 0; l < STAT_MAX_LEVEL; l++) expect(raiseStat(h, "a", stat, l, T0)).toBeNull();
    }
    const before = lumenBalance(h, "a");
    expect(raiseStat(h, "a", "reach", 0, T0)).toBe("budget");
    expect(lumenBalance(h, "a")).toBe(before);
    const v = growthView(h, "a", T0);
    expect(v.budget).toEqual({ used: 20, total: 20 });
    expect(v.stats.find((s) => s.stat === "reach")?.level).toBe(0);
  });

  it("lets a spread build use the same 20 levels", () => {
    give("a", 1000);
    for (const stat of ["swift", "hold", "reach", "rekindle"] as const) {
      for (let l = 0; l < 5; l++) expect(raiseStat(h, "a", stat, l, T0)).toBeNull();
    }
    expect(raiseStat(h, "a", "swift", 5, T0)).toBe("budget");
    expect(growthView(h, "a", T0).budget.used).toBe(20);
  });

  it("keeps the levels of a brain already over the budget, and only stops new raises", () => {
    give("a", 1000);
    const put = h.sqlite.prepare(`INSERT INTO soumaya_stats (space_id, stat, level) VALUES ('a', ?, ?)`);
    put.run("swift", 10);
    put.run("hold", 10);
    put.run("reach", 5);
    expect(raiseStat(h, "a", "rekindle", 0, T0)).toBe("budget");
    const v = growthView(h, "a", T0);
    expect(v.budget.used).toBe(25);
    expect(v.stats.find((s) => s.stat === "reach")?.level).toBe(5);
  });

  it("frees a level again when the last raise is undone", () => {
    give("a", 1000);
    for (const stat of ["swift", "hold"] as const) {
      for (let l = 0; l < STAT_MAX_LEVEL; l++) expect(raiseStat(h, "a", stat, l, T0)).toBeNull();
    }
    expect(undoRaise(h, "a", "hold", T0 + 1000)).toBe(true);
    expect(raiseStat(h, "a", "reach", 0, T0 + 2000)).toBeNull();
  });
});

describe("the scout reads them", () => {
  function visit(world: string): void {
    const at = new Date(T0 - 1000 * HOUR).toISOString();
    h.sqlite
      .prepare(
        `INSERT INTO travel_journeys (id, space_id, client_key, kind, origin, destination, state, fuel_charged, created_at, cancel_deadline)
         VALUES (?, 'a', ?, 'drift', 'home', ?, 'arrived', 0, ?, ?)`,
      )
      .run(world, world, world, at, at);
  }

  it("a level-10 Swift trip is 40% shorter on her own clock, and a raise mid-trip changes nothing", () => {
    visit("deep-past");
    h.sqlite.prepare(`INSERT INTO soumaya_stats (space_id, stat, level) VALUES ('a', 'swift', 10)`).run();
    userSeen(h, "a", T0);
    tickScout(h, "a", T0 + AWAY_AFTER_MS);
    const out = scoutView(h, "a", T0 + AWAY_AFTER_MS).out!;
    const took = Date.parse(out.arrivesAt) - Date.parse(out.departedAt);
    expect(took).toBe(Math.round(scoutTravelMs("deep-past") * 0.6));
    const leaves = out.leavesAt;
    h.sqlite.prepare(`INSERT INTO soumaya_stats (space_id, stat, level) VALUES ('a', 'hold', 10)`).run();
    expect(scoutView(h, "a", T0 + AWAY_AFTER_MS + MIN).out!.leavesAt).toBe(leaves);
  });

  it("are today's numbers with no stats", () => {
    expect(effectiveScoutNumbers(h, "a")).toEqual(scoutNumbers(NO_LEVELS));
  });
});

describe("her skills", () => {
  it("count distinct days, so ten links in one day are one", () => {
    for (let i = 0; i < 10; i++) noteOwnLink(h, "a", T0 + i * MIN);
    noteOwnLink(h, "a", T0 + DAY);
    expect(habitDays(h, "a").thread).toBe(2);
    expect([2, 3, 7, 15, 30, 60, 999].map(skillRank)).toEqual([0, 1, 2, 3, 4, 5, 5]);
  });

  it("Echo counts long entries, not short ones", () => {
    memory("a", T0, "x".repeat(399));
    memory("a", T0 + DAY, "x".repeat(400));
    expect(habitDays(h, "a").echo).toBe(1);
  });
});

describe("routes", () => {
  let ctx: AppContext;
  let server: Server;
  let base: string;
  let spaceId: string;
  beforeAll(async () => {
    ctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
    const app = createApp(ctx);
    await new Promise<void>((r) => {
      server = app.listen(0, () => r());
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const auth = await fetch(`${base}/api/space/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gamerTag: "lumen", passcode: "secret123", name: "lumen" }),
    });
    spaceId = ((await auth.json()) as { id: string }).id;
  });
  afterAll(() => {
    server?.close();
    ctx.handle.sqlite.close();
  });
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const req = async (method: string, path: string, body?: unknown): Promise<{ status: number; body: any }> => {
    const res = await fetch(`${base}${path}`, { method, headers: { "Content-Type": "application/json", "x-space-id": spaceId }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };

  it("show her growth, refuse a raise she can't afford, and raise once she can", async () => {
    const g = await req("GET", "/api/soumaya/growth");
    expect(g.status).toBe(200);
    expect(g.body.stats).toHaveLength(5);
    expect(g.body.skills).toHaveLength(3);
    const short = await req("POST", "/api/soumaya/stats/swift/raise", { fromLevel: g.body.stats[0].level });
    expect(short.status).toBe(409);
    expect(short.body.code).toBe("short");
    ctx.handle.sqlite.prepare(`INSERT INTO lumen_ledger (space_id, delta, reason, ref) VALUES (?, 20, 'test', 'r')`).run(spaceId);
    const ok = await req("POST", "/api/soumaya/stats/swift/raise", { fromLevel: 0 });
    expect(ok.status).toBe(200);
    expect(ok.body.stats[0].level).toBe(1);
    expect((await req("POST", "/api/soumaya/stats/swift/undo")).status).toBe(200);
    expect((await req("POST", "/api/soumaya/stats/swift/raise", {})).status).toBe(400);
  });

  it("have no way to buy or trade Lumen", () => {
    const paths = (createApp(ctx) as any).router?.stack ?? [];
    expect(JSON.stringify(paths.map(String))).not.toMatch(/lumen\/(buy|convert|exchange)/i);
  });
});
