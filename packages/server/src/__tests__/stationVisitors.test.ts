import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SMALL_LIFE_BY_ID, VISITOR_FAVOUR_FUEL, VISITOR_GENTLE_FUEL, bookingHours } from "@brain/shared";
import { buildContext, type AppContext } from "../context.js";
import { EMBED_DIM } from "../db/vec.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EconomyRepo } from "../economy.js";
import { resetSocietyCache } from "../society/society.js";
import { dailyQuests } from "../quests/daily.js";
import { LEGACY_CLAIM_TABLES, SPACE_SCOPED_TABLES } from "../auth/spaces.js";
import {
  answerVisitor, chooseArrival, farewellVisitor, keepVisitorFavour, listVisitors, meetVisitor,
} from "../station/visitors.js";

const H = 3_600_000;
const DAY = 24 * H;
let ctx: AppContext;
let now: number; // 10:00 in New York

function brain(space: string) {
  const db = ctx.handle.sqlite;
  db.prepare(`INSERT OR IGNORE INTO spaces (id, name, gamer_tag, passcode_hash, passcode_salt) VALUES (?, ?, ?, 'h', 's')`).run(space, space, `tag-${space}`);
  db.prepare(`INSERT OR IGNORE INTO space_meta (space_id) VALUES (?)`).run(space);
  db.prepare(`UPDATE space_meta SET timezone = 'America/New_York' WHERE space_id = ?`).run(space);
}
function memory(space: string, label: string, content: string, weight: number | null = 0.2, ageDays = 1): number {
  const at = new Date(now - ageDays * DAY).toISOString();
  return Number(
    ctx.handle.sqlite
      .prepare(`INSERT INTO nodes (space_id, label, type, content, emotional_weight, created_at) VALUES (?, ?, 'thought', ?, ?, ?)`)
      .run(space, label, content, weight, at).lastInsertRowid,
  );
}
const rows = (space = "s") => ctx.handle.sqlite.prepare(`SELECT * FROM station_visitors WHERE space_id = ? ORDER BY id`).all(space) as any[];
const fuel = (space = "s") => new EconomyRepo(ctx.handle, space).get();

beforeEach(async () => {
  resetSocietyCache();
  ctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
  now = Date.parse("2027-03-10T15:00:00.000Z");
  brain("s");
});
afterEach(() => ctx.handle.sqlite.close());

describe("arriving (spec §3)", () => {
  it("nobody comes before 06:00, nor to a brain with no memories", () => {
    memory("s", "Morning", "a calm walk at sunrise");
    expect(chooseArrival(ctx.handle, "s", Date.parse("2027-03-10T09:30:00.000Z"))).toBeNull(); // 04:30 local
    brain("empty");
    expect(chooseArrival(ctx.handle, "empty", now)).toBeNull();
  });

  it("one choosing a day: the visitor is a Small Life, waits at a real memory, booking first", () => {
    const m = memory("s", "The launch", "We launched the business and earned our first revenue");
    const id = chooseArrival(ctx.handle, "s", now);
    expect(id).not.toBeNull();
    expect(chooseArrival(ctx.handle, "s", now + H)).toBeNull(); // once a day
    const [r] = rows();
    expect(SMALL_LIFE_BY_ID.has(r.visitor)).toBe(true);
    expect(r.node_id).toBe(m);
    expect(r.state).toBe("booking");
    expect(listVisitors(ctx.handle, "s", now)[0]!.words).toBeNull(); // no words before you meet them
  });

  it("at most three inside or booking; nobody expires", () => {
    for (let i = 0; i < 6; i++) memory("s", `M${i}`, `memory ${i} about a walk`);
    for (let d = 0; d < 5; d++) chooseArrival(ctx.handle, "s", now + d * DAY);
    expect(rows().length).toBe(3);
    // A month later, still waiting, and still listed.
    expect(listVisitors(ctx.handle, "s", now + 30 * DAY).map((v) => v.state)).toEqual(["waiting", "waiting", "waiting"]);
  });

  it("booking: own faction about an hour, unaligned eight, others six to twenty-four; waved off adds six", () => {
    expect(bookingHours("choir", "choir", 0.3, false)).toBe(1);
    expect(bookingHours("choir", null, 0.3, false)).toBe(8);
    expect(bookingHours("choir", "ledger", 0.95, false)).toBe(6);
    expect(bookingHours("choir", "ledger", 0.05, false)).toBe(24);
    expect(bookingHours("choir", null, 0.3, true)).toBe(14);
  });
});

describe("meeting and the favour (spec §3)", () => {
  function arrived(content = "We launched the business and earned our first revenue", weight: number | null = 0.2) {
    const m = memory("s", "The memory", content, weight);
    const id = chooseArrival(ctx.handle, "s", now)!;
    return { m, id, later: now + 25 * H };
  }

  it("can't be met while booking; once cleared, meeting shows their words and what drew them", () => {
    const { id, later } = arrived();
    expect(meetVisitor(ctx.handle, "s", id, now)).toBe("booking");
    const v = meetVisitor(ctx.handle, "s", id, later);
    if (typeof v === "string") throw new Error(v);
    expect(v.state).toBe("met");
    expect(v.words?.drawn).toContain("The memory");
    expect(v.words?.favour).toContain("The memory");
  });

  it("a taken favour is kept by the user's own act, pays once, and leaves a thank-you", () => {
    const { m, id, later } = arrived();
    meetVisitor(ctx.handle, "s", id, later);
    const v = answerVisitor(ctx.handle, "s", id, "take", later);
    if (typeof v === "string") throw new Error(v);
    const kind = v.favour!;
    const before = fuel();
    expect(keepVisitorFavour(ctx.handle, "s", kind, [m + 999], later)).toBe(0); // another memory: nothing
    expect(keepVisitorFavour(ctx.handle, "s", kind, [m], later)).toBe(1);
    expect(keepVisitorFavour(ctx.handle, "s", kind, [m], later)).toBe(0); // a retry pays nothing
    expect(fuel()).toBe(before + VISITOR_FAVOUR_FUEL);
    const after = listVisitors(ctx.handle, "s", later)[0]!;
    expect(after.state).toBe("kept");
    expect(after.words?.thanks).toBeTruthy();
    expect(farewellVisitor(ctx.handle, "s", id)).toBe(true);
    expect(rows()[0].state).toBe("home");
  });

  it("a heavy memory draws a quiet visit: no favour, a small pay for meeting, once", () => {
    const { id, later } = arrived("I miss her; the grief is heavy and lonely", -0.8);
    const before = fuel();
    const v = meetVisitor(ctx.handle, "s", id, later);
    if (typeof v === "string") throw new Error(v);
    expect(v.gentle).toBe(true);
    expect(v.favour).toBeNull();
    expect(v.state).toBe("kept");
    meetVisitor(ctx.handle, "s", id, later + H);
    expect(fuel()).toBe(before + VISITOR_GENTLE_FUEL);
  });

  it("waved off is remembered: cooler next time, until a kept favour wins them back", () => {
    const { id, later } = arrived();
    meetVisitor(ctx.handle, "s", id, later);
    answerVisitor(ctx.handle, "s", id, "wave", later);
    expect(rows()[0].state).toBe("home");
    const who = rows()[0].visitor;
    // Bring the same person back by hand and meet them: they remember.
    ctx.handle.sqlite
      .prepare(`INSERT INTO station_visitors (space_id, day, visitor, faction, node_id, gentle, favour, arrived_at, cleared_at, state) VALUES ('s', 'x', ?, ?, ?, 0, 'write', ?, ?, 'waiting')`)
      .run(who, rows()[0].faction, rows()[0].node_id, new Date(now).toISOString(), new Date(now).toISOString());
    const again = meetVisitor(ctx.handle, "s", rows()[1].id, later + DAY);
    if (typeof again === "string") throw new Error(again);
    expect(again.cool).toBe(true);
    expect(again.metBefore).toBe(true);
    answerVisitor(ctx.handle, "s", again.id, "take", later + DAY);
    keepVisitorFavour(ctx.handle, "s", "write", [again.memory!.id], later + DAY);
    expect(listVisitors(ctx.handle, "s", later + DAY).find((v) => v.id === again.id)?.cool).toBe(false);
  });
});

describe("one signpost (spec §3, Q6)", () => {
  it("a taken favour fills a daily-card slot, names who asked, and the yielded card can never pay hidden", () => {
    for (let i = 0; i < 3; i++) memory("s", `M${i}`, "we launched and earned revenue", 0.2, 10 + i);
    const before = dailyQuests(ctx.handle, "s", now).quests.length;
    const id = chooseArrival(ctx.handle, "s", now)!;
    meetVisitor(ctx.handle, "s", id, now + 25 * H);
    answerVisitor(ctx.handle, "s", id, "take", now + 25 * H);
    const cards = dailyQuests(ctx.handle, "s", now + 25 * H).quests;
    const asked = cards.filter((c) => c.askedBy);
    expect(asked).toHaveLength(1);
    expect(asked[0]!.askedBy!.name).toBe(SMALL_LIFE_BY_ID.get(rows()[0].visitor)!.name);
    expect(cards.length).toBeLessThanOrEqual(Math.max(before, 3));
  });
});

describe("brains stay apart", () => {
  it("one brain's visitor can't be met or kept from another", () => {
    const m = memory("s", "Mine", "we launched and earned revenue");
    const id = chooseArrival(ctx.handle, "s", now)!;
    brain("other");
    expect(meetVisitor(ctx.handle, "other", id, now + 25 * H)).toBe("unknown");
    expect(keepVisitorFavour(ctx.handle, "other", "write", [m], now)).toBe(0);
    expect(listVisitors(ctx.handle, "other", now)).toEqual([]);
  });
  it("is space-scoped and claimed with legacy data", () => {
    expect(SPACE_SCOPED_TABLES).toContain("station_visitors");
    expect(LEGACY_CLAIM_TABLES).toContain("station_visitors");
  });
});

describe("met before", () => {
  it("a first meeting is not 'met before'; a later visit is", () => {
    memory("s", "A", "we launched and earned revenue");
    const id = chooseArrival(ctx.handle, "s", now)!;
    const first = meetVisitor(ctx.handle, "s", id, now + 25 * H);
    if (typeof first === "string") throw new Error(first);
    expect(first.metBefore).toBe(false);
    const r = rows()[0];
    ctx.handle.sqlite
      .prepare(`INSERT INTO station_visitors (space_id, day, visitor, faction, node_id, gentle, favour, arrived_at, cleared_at, state) VALUES ('s', 'y', ?, ?, ?, 0, 'write', ?, ?, 'waiting')`)
      .run(r.visitor, r.faction, r.node_id, new Date(now).toISOString(), new Date(now).toISOString());
    expect(listVisitors(ctx.handle, "s", now + 26 * H).find((v) => v.id !== id)?.metBefore).toBe(true);
  });
});
