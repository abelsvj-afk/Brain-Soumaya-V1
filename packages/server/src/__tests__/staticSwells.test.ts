/** The Static, slice 1 — docs/specs/static-swells-and-first-knot-2027-01-01.md (owner: "Build with your picks", 2027-01-01). */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createDb, type DbHandle } from "../db/client.js";
import { buildContext, type AppContext } from "../context.js";
import { createApp } from "../api/server.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import {
  KNOT_DAYS_TO_UNDO,
  LUMEN_KNOT_UNDONE,
  LUMEN_SWELL_CLEARED,
  STATIC_TRIP_SLOW,
  SWELL_MAX_AT_ONCE,
  SWELL_PUSHES_TO_CLEAR,
  rollSwells,
  scoutTravelMs,
} from "@brain/shared";
import { flareStatic, settleStatic, staticView, strainOf, swellOver } from "../static/static.js";
import { lumenBalance } from "../soumaya/lumen.js";
import { sendScout, tickScout, userSeen, AWAY_AFTER_MS, scoutView } from "../soumaya/scout.js";

const T0 = Date.parse("2027-01-10T12:00:00Z");
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const WORLDS = ["great-station", "growing-place", "quiet-archive", "deep-past", "scale", "the-village"];
let h: DbHandle;

beforeEach(() => {
  h = createDb(":memory:");
});
afterEach(() => h.sqlite.close());

function swell(world: string, startMs: number, endMs: number, space = "a"): string {
  const id = `${space}:${world}:${startMs}`;
  h.sqlite
    .prepare(`INSERT INTO static_swells (id, space_id, world, strain, started_at, ends_at, pushes, state) VALUES (?, ?, ?, ?, ?, ?, 0, 'open')`)
    .run(id, space, world, strainOf(world), new Date(startMs).toISOString(), new Date(endMs).toISOString());
  return id;
}

function knot(swellId: string, world: string, space = "a"): void {
  h.sqlite
    .prepare(`INSERT INTO static_knots (id, space_id, knot, world, strain, swell_id, woke_at, days) VALUES ('k1', ?, 'grip', ?, ?, ?, ?, 0)`)
    .run(space, world, strainOf(world), swellId, new Date(T0).toISOString());
}

function visit(space: string, world: string): void {
  const at = new Date(T0 - DAY).toISOString();
  h.sqlite
    .prepare(
      `INSERT INTO travel_journeys (id, space_id, client_key, kind, origin, destination, state, fuel_charged, created_at, cancel_deadline)
       VALUES (?, ?, ?, 'drift', 'home', ?, 'arrived', 0, ?, ?)`,
    )
    .run(`${space}-${world}`, space, `${space}-${world}`, world, at, at);
}

describe("the rolls", () => {
  it("are the same for the same brain and hours, and never pass two worlds at once", () => {
    const a = rollSwells("a", WORLDS, T0, T0 + 30 * DAY);
    expect(rollSwells("a", WORLDS, T0, T0 + 30 * DAY)).toEqual(a);
    // Hour by hour with what is open carried along: never more than two at once.
    let open: { world: string; endMs: number }[] = [];
    let last = T0;
    for (let t = T0 + HOUR; t <= T0 + 30 * DAY; t += HOUR) {
      open = open.filter((o) => o.endMs > t);
      open.push(...rollSwells("a", WORLDS, last, t, new Map(open.map((o) => [o.world, o.endMs] as const))));
      expect(open.length).toBeLessThanOrEqual(SWELL_MAX_AT_ONCE);
      last = t;
    }
  });

  it("bring no more after a month away than after a day and a half: only that much is rolled", () => {
    const month = rollSwells("b", WORLDS, T0, T0 + 30 * DAY).filter((r) => r.endMs > T0 + 30 * DAY);
    const dayAndHalf = rollSwells("b", WORLDS, T0 + 30 * DAY - 36 * HOUR, T0 + 30 * DAY).filter((r) => r.endMs > T0 + 30 * DAY);
    expect(month).toEqual(dayAndHalf);
    expect(month.length).toBeLessThanOrEqual(SWELL_MAX_AT_ONCE);
  });

  it("carry the strain the world's governor fears", () => {
    expect(strainOf("great-station")).toBe("drag");
    expect(strainOf("scale")).toBe("siphon");
    expect(strainOf("quiet-archive")).toBe("crackle");
    expect(strainOf("growing-place")).toBe("greying");
    expect(strainOf("somewhere-ungoverned")).toBe("haze");
  });
});

describe("a look", () => {
  it("rolls only where you have been, never home, and writes nothing of yours", () => {
    h.sqlite.prepare(`INSERT INTO nodes (space_id, label, type, content) VALUES ('a', 'm', 'idea', 'a thought')`).run();
    const before = JSON.stringify(h.sqlite.prepare(`SELECT * FROM nodes`).all());
    // Look every six hours for two months.
    for (let t = T0; t < T0 + 60 * DAY; t += 6 * HOUR) settleStatic(h, "a", ["deep-past", "scale"], "home", t);
    const worlds = new Set((h.sqlite.prepare(`SELECT world FROM static_swells`).all() as { world: string }[]).map((r) => r.world));
    expect(worlds.size).toBeGreaterThan(0);
    for (const w of worlds) expect(["deep-past", "scale"]).toContain(w);
    expect(JSON.stringify(h.sqlite.prepare(`SELECT * FROM nodes`).all())).toBe(before);
  });

  it("lets a swell drift off when its time is up", () => {
    swell("deep-past", T0 - HOUR, T0 + HOUR);
    settleStatic(h, "a", [], "home", T0);
    expect(staticView(h, "a").swells).toHaveLength(1);
    settleStatic(h, "a", [], "home", T0 + 2 * HOUR);
    expect(staticView(h, "a").swells).toHaveLength(0);
  });

  it("after three days away, is calm in the world you're in", () => {
    settleStatic(h, "a", [], "deep-past", T0);
    swell("deep-past", T0, T0 + 10 * DAY);
    swell("scale", T0, T0 + 10 * DAY);
    settleStatic(h, "a", [], "deep-past", T0 + 4 * DAY);
    expect(staticView(h, "a").swells.map((s) => s.world)).toEqual(["scale"]);
  });

  it("keeps a swell a Knot holds, past its time, until the Knot is undone", () => {
    const id = swell("great-station", T0 - HOUR, T0 + HOUR);
    knot(id, "great-station");
    settleStatic(h, "a", [], "home", T0 + 5 * DAY);
    const v = staticView(h, "a");
    expect(v.swells).toHaveLength(1);
    expect(v.swells[0]!.heldBy?.name).toBe("the Grip");
    expect(v.knot?.daysToUndo).toBe(KNOT_DAYS_TO_UNDO);
  });
});

describe("Flare", () => {
  it("does nothing where there is no Static", () => {
    expect(flareStatic(h, "a", "deep-past", T0)).toBeNull();
  });

  it("pushes a swell back with each recall, and clears it at three for a little Lumen, once", () => {
    swell("deep-past", T0 - HOUR, T0 + DAY);
    for (let i = 1; i < SWELL_PUSHES_TO_CLEAR; i++) expect(flareStatic(h, "a", "deep-past", T0)?.swell?.cleared).toBe(false);
    const last = flareStatic(h, "a", "deep-past", T0)!;
    expect(last.swell).toEqual({ pushes: SWELL_PUSHES_TO_CLEAR, pushesToClear: SWELL_PUSHES_TO_CLEAR, cleared: true });
    expect(last.lumen).toBe(LUMEN_SWELL_CLEARED);
    expect(lumenBalance(h, "a")).toBe(LUMEN_SWELL_CLEARED);
    expect(flareStatic(h, "a", "deep-past", T0)).toBeNull();
    expect(staticView(h, "a").swells).toHaveLength(0);
  });

  it("counts one day of recall against a Knot a day, and undoes it on the seventh for its Lumen", () => {
    const id = swell("great-station", T0 - HOUR, T0 + HOUR);
    knot(id, "great-station");
    expect(flareStatic(h, "a", "great-station", T0)?.knot?.days).toBe(1);
    // A second recall the same day counts nothing more.
    const again = flareStatic(h, "a", "great-station", T0 + MIN)!;
    expect(again.knot).toMatchObject({ days: 1, countedToday: false });
    for (let d = 2; d < KNOT_DAYS_TO_UNDO; d++) expect(flareStatic(h, "a", "great-station", T0 + (d - 1) * DAY)?.knot?.undone).toBe(false);
    const last = flareStatic(h, "a", "great-station", T0 + (KNOT_DAYS_TO_UNDO - 1) * DAY)!;
    expect(last.knot).toMatchObject({ days: KNOT_DAYS_TO_UNDO, undone: true });
    expect(last.lumen).toBe(LUMEN_KNOT_UNDONE);
    const v = staticView(h, "a");
    expect(v.knot).toBeNull();
    expect(v.swells).toHaveLength(0);
  });

  it("reaches only the world you're in", () => {
    swell("deep-past", T0 - HOUR, T0 + DAY);
    expect(flareStatic(h, "a", "scale", T0)).toBeNull();
    expect(staticView(h, "a").swells[0]!.pushes).toBe(0);
  });
});

describe("her trips", () => {
  it("you send into a swell run slower and meet its strain", () => {
    visit("a", "deep-past");
    swell("deep-past", T0 - HOUR, T0 + DAY);
    expect(swellOver(h, "a", "deep-past", T0)).toEqual({ strain: "crackle" });
    expect(sendScout(h, "a", "deep-past", T0)).toBeNull();
    const out = scoutView(h, "a", T0).out!;
    expect(out.staticStrain).toBe("crackle");
    expect(Date.parse(out.arrivesAt) - T0).toBe(Math.round(scoutTravelMs("deep-past", false, STATIC_TRIP_SLOW)));
  });

  it("outside the Static run at their usual pace", () => {
    visit("a", "deep-past");
    expect(sendScout(h, "a", "deep-past", T0)).toBeNull();
    const out = scoutView(h, "a", T0).out!;
    expect(out.staticStrain).toBeUndefined();
    expect(Date.parse(out.arrivesAt) - T0).toBe(scoutTravelMs("deep-past"));
  });

  it("while you're away keep clear of the Static", () => {
    visit("a", "deep-past");
    swell("deep-past", T0 - HOUR, T0 + 30 * DAY);
    userSeen(h, "a", T0);
    tickScout(h, "a", T0 + AWAY_AFTER_MS + MIN);
    expect(scoutView(h, "a", T0 + AWAY_AFTER_MS + MIN).out).toBeNull();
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
      body: JSON.stringify({ gamerTag: "staticroutes", passcode: "secret123", name: "static" }),
    });
    spaceId = ((await auth.json()) as { id: string }).id;
  });
  afterAll(() => {
    server?.close();
    ctx.handle.sqlite.close();
  });
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const req = async (method: string, path: string): Promise<{ status: number; body: any }> => {
    const res = await fetch(`${base}${path}`, { method, headers: { "Content-Type": "application/json", "x-space-id": spaceId } });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };

  it("the travel state carries the Static, and a look notes when it was made", async () => {
    const s = await req("GET", "/api/travel/state");
    expect(s.status).toBe(200);
    expect(s.body.static).toEqual({ swells: [], knot: null });
    const meta = ctx.handle.sqlite.prepare(`SELECT static_settled_at AS at FROM space_meta WHERE space_id = ?`).get(spaceId) as { at: string | null };
    expect(meta.at).not.toBeNull();
  });
});
