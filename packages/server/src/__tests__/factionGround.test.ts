import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { groundWords, recapSectionLines, type FactionId, type FavourKind } from "@brain/shared";
import { buildContext, type AppContext } from "../context.js";
import { createApp } from "../api/server.js";
import { EMBED_DIM } from "../db/vec.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { resetSocietyCache } from "../society/society.js";
import { LEGACY_CLAIM_TABLES, SPACE_SCOPED_TABLES } from "../auth/spaces.js";
import { keepVisitorFavour } from "../station/visitors.js";
import { groundBetween, groundChronicle, groundTotals, recordGround } from "../station/ground.js";
import { getChronicle } from "../captains/engine.js";
import { gatherWeek } from "../recap/recap.js";
import { recapWeek } from "../recap/week.js";

const H = 3_600_000;
const DAY = 24 * H;
let ctx: AppContext;
let now: number;

function brain(space: string) {
  const db = ctx.handle.sqlite;
  db.prepare(`INSERT OR IGNORE INTO spaces (id, name, gamer_tag, passcode_hash, passcode_salt) VALUES (?, ?, ?, 'h', 's')`).run(space, space, `tag-${space}`);
  db.prepare(`INSERT OR IGNORE INTO space_meta (space_id) VALUES (?)`).run(space);
  db.prepare(`UPDATE space_meta SET timezone = 'America/New_York' WHERE space_id = ?`).run(space);
}
function memory(space: string, label: string, atMs = now - DAY): number {
  return Number(
    ctx.handle.sqlite
      .prepare(`INSERT INTO nodes (space_id, label, type, content, emotional_weight, created_at) VALUES (?, ?, 'thought', ?, 0.2, ?)`)
      .run(space, label, label, new Date(atMs).toISOString()).lastInsertRowid,
  );
}
/** A visitor whose favour you have taken, waiting to be kept. */
function taken(space: string, faction: FactionId, node: number, favour: FavourKind = "warm", visitor = "brisa"): number {
  const at = new Date(now - 2 * DAY).toISOString();
  return Number(
    ctx.handle.sqlite
      .prepare(`INSERT INTO station_visitors (space_id, day, visitor, faction, node_id, gentle, favour, arrived_at, cleared_at, state, met_at) VALUES (?, 'd', ?, ?, ?, 0, ?, ?, ?, 'taken', ?)`)
      .run(space, visitor, faction, node, favour, at, at, at).lastInsertRowid,
  );
}
const times = (space: string, f: FactionId, at = now) => groundTotals(ctx.handle, space, at).find((g) => g.faction === f)!.times;

beforeEach(async () => {
  resetSocietyCache();
  ctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
  now = Date.parse("2027-03-10T15:00:00.000Z"); // a Wednesday, 10:00 in New York
  brain("s");
});
afterEach(() => ctx.handle.sqlite.close());

describe("faction ground (step 3 §4)", () => {
  it("a kept favour adds one piece of ground, once, even when retried", () => {
    const m = memory("s", "The harbour at dawn");
    taken("s", "open-hand", m);
    expect(times("s", "open-hand")).toBe(0);
    expect(keepVisitorFavour(ctx.handle, "s", "warm", [m], now)).toBe(1);
    expect(keepVisitorFavour(ctx.handle, "s", "warm", [m], now)).toBe(0);
    expect(recordGround(ctx.handle, "s", "open-hand", "favour", String(1), now)).toBe(false); // the same ref again: nothing
    expect(times("s", "open-hand")).toBe(1);
    expect(groundTotals(ctx.handle, "s", now).filter((g) => g.times > 0).map((g) => g.faction)).toEqual(["open-hand"]);
  });

  it("never drops: not while you are away, not when the memory that drew them is deleted", () => {
    const m = memory("s", "A long week");
    taken("s", "ledger", m, "recall");
    keepVisitorFavour(ctx.handle, "s", "recall", [m], now);
    expect(times("s", "ledger", now + 400 * DAY)).toBe(1);
    ctx.handle.sqlite.prepare(`UPDATE nodes SET deleted_at = ? WHERE id = ?`).run(new Date(now).toISOString(), m);
    ctx.handle.sqlite.prepare(`DELETE FROM station_visitors WHERE space_id = 's'`).run(); // the visitor record going does not take the ground
    expect(times("s", "ledger", now + 400 * DAY)).toBe(1);
    // What you wrote never moves it: a flood of Ledger-ish memories adds nothing.
    for (let i = 0; i < 20; i++) memory("s", `Earned revenue, hit the target, built the business ${i}`);
    expect(times("s", "ledger", now + DAY)).toBe(1);
  });

  it("this week counts only the last seven days, and the total keeps everything", () => {
    recordGround(ctx.handle, "s", "choir", "favour", "old", now - 30 * DAY);
    recordGround(ctx.handle, "s", "choir", "favour", "new", now - DAY);
    const g = groundTotals(ctx.handle, "s", now).find((x) => x.faction === "choir")!;
    expect(g.times).toBe(2);
    expect(g.thisWeek).toBe(1);
    expect(groundWords(g)).toBe("You've stood with the Choir twice.");
    expect(groundWords({ faction: "wardens", times: 0 })).toBe("You haven't stood with the Wardens yet.");
  });

  it("is append-only: the module never updates or deletes a row", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const src = fs.readFileSync(path.join(here, "../station/ground.ts"), "utf8");
    expect(src).toMatch(/INSERT OR IGNORE INTO faction_ground/);
    expect(src).not.toMatch(/UPDATE\s+faction_ground|DELETE\s+FROM\s+faction_ground|REPLACE\s+INTO\s+faction_ground/i);
  });

  it("favours kept before the record existed are carried in once, dated when kept", () => {
    const m = memory("s", "Before");
    const id = taken("s", "undertow", m);
    const keptAt = new Date(now - 3 * DAY).toISOString();
    ctx.handle.sqlite.prepare(`UPDATE station_visitors SET state = 'kept', kept_at = ? WHERE id = ?`).run(keptAt, id);
    expect(times("s", "undertow")).toBe(1);
    expect(times("s", "undertow")).toBe(1); // read again: still once
    expect(groundChronicle(ctx.handle, "s")[0]!.at).toBe(keptAt);
  });

  it("nothing crosses brains, and the table is scoped for deletion and the legacy claim", () => {
    brain("other");
    const m = memory("s", "Mine");
    taken("s", "wardens", m);
    keepVisitorFavour(ctx.handle, "other", "warm", [m], now); // another brain's act keeps nothing here
    expect(times("s", "wardens")).toBe(0);
    keepVisitorFavour(ctx.handle, "s", "warm", [m], now);
    expect(times("s", "wardens")).toBe(1);
    expect(times("other", "wardens")).toBe(0);
    expect(groundChronicle(ctx.handle, "other")).toEqual([]);
    expect(SPACE_SCOPED_TABLES).toContain("faction_ground");
    expect(LEGACY_CLAIM_TABLES).toContain("faction_ground");
  });

  it("the Society totals, the Chronicle and the Sunday recap read the same numbers", () => {
    // Two Open Hand favours and one Choir favour, all in the week of Monday 8 March.
    const a = memory("s", "First");
    const b = memory("s", "Second");
    const c = memory("s", "Third");
    taken("s", "open-hand", a, "warm", "brisa");
    taken("s", "open-hand", b, "connect", "tomas");
    taken("s", "choir", c, "recall", "brisa");
    keepVisitorFavour(ctx.handle, "s", "warm", [a], now);
    keepVisitorFavour(ctx.handle, "s", "connect", [b], now + H);
    keepVisitorFavour(ctx.handle, "s", "recall", [c], now + 2 * H);

    const totals = groundTotals(ctx.handle, "s", now + 3 * H);
    const chronicle = getChronicle(ctx.handle, "s", now + 3 * H).filter((l) => l.kind === "kept-favour");
    const week = gatherWeek(ctx.handle, "s", recapWeek("2027-03-08", "America/New_York")).ground!;

    for (const f of ["open-hand", "choir"] as const) {
      const t = totals.find((g) => g.faction === f)!.times;
      expect(chronicle.filter((l) => l.faction === f)).toHaveLength(t);
      expect(week.find((g) => g.faction === f)?.times ?? 0).toBe(t);
    }
    expect(totals.find((g) => g.faction === "open-hand")!.times).toBe(2);
    expect(chronicle[0]!.npcName).toBe("Brisa, the ferrywoman"); // newest first
    expect(chronicle[0]!.cause).toMatch(/looked back/);
    const lines = recapSectionLines({ ...gatherWeek(ctx.handle, "s", recapWeek("2027-03-08", "America/New_York")) });
    expect(lines.society).toContain("You stood with the Open Hand twice this week.");
    expect(lines.society).toContain("You stood with the Choir once this week.");
    expect(groundBetween(ctx.handle, "s", now + DAY, now + 2 * DAY)).toEqual([]);
  });
});

describe("GET /api/society/ground and /api/society", () => {
  it("answers with every faction's ground for this brain only", async () => {
    const server: Server = await new Promise((r) => {
      const s = createApp(ctx).listen(0, () => r(s));
    });
    try {
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const auth = await fetch(`${base}/api/space/auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gamerTag: "grounder", passcode: "secret123", name: "ground" }),
      });
      const spaceId = ((await auth.json()) as { id: string }).id;
      recordGround(ctx.handle, spaceId, "ledger", "favour", "x", Date.now());
      recordGround(ctx.handle, "s", "ledger", "favour", "y", Date.now()); // someone else's
      const g = (await (await fetch(`${base}/api/society/ground`, { headers: { "x-space-id": spaceId } })).json()) as { ground: { faction: string; times: number }[] };
      expect(g.ground).toHaveLength(5);
      expect(g.ground.find((x) => x.faction === "ledger")!.times).toBe(1);
      const s = (await (await fetch(`${base}/api/society`, { headers: { "x-space-id": spaceId } })).json()) as { ground: { faction: string; times: number }[] };
      expect(s.ground).toEqual(g.ground);
    } finally {
      server.close();
    }
  });
});
