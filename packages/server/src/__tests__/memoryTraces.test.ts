import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { EARN_TRACE_LINE } from "@brain/shared";
import { buildContext, type AppContext } from "../context.js";
import { EMBED_DIM } from "../db/vec.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { dueForReview } from "../analysis/review.js";
import { EconomyRepo } from "../economy.js";
import { questDay } from "../quests/daily.js";
import { chooseMemory } from "../soumaya/knacks.js";
import { collectTrace, dismissTrace, keepTraceLine, tracesBetween, tracesKept, tracesWaiting } from "../traces/traces.js";

const DAY = 86_400_000;
let ctx: AppContext;
let now: number;

const add = (label: string, days: number, over: { space?: string; feel?: number; occurred?: string } = {}) =>
  Number(
    ctx.handle.sqlite
      .prepare(`INSERT INTO nodes (space_id, label, type, content, created_at, emotional_weight, occurred_at) VALUES (?, ?, 'daily', ?, ?, ?, ?)`)
      .run(over.space ?? "s", label, `${label} in full`, new Date(now - days * DAY).toISOString(), over.feel ?? 0.3, over.occurred ?? null).lastInsertRowid,
  );
const see = (atMs = now, space = "s") => tracesWaiting(ctx.handle, space, atMs);
const fuel = () => new EconomyRepo(ctx.handle, "s").get();

beforeEach(async () => {
  ctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
  now = Date.now();
});
afterEach(() => ctx.handle.sqlite.close());

describe("which memory carries a trace", () => {
  it("appears once a day, holds at three waiting, and never expires", () => {
    for (let i = 0; i < 6; i++) add(`Old ${i}`, 60 + i);
    expect(see()).toHaveLength(1);
    expect(see()).toHaveLength(1);
    expect(see(now + DAY)).toHaveLength(2);
    expect(see(now + 2 * DAY)).toHaveLength(3);
    expect(see(now + 3 * DAY - 1)).toHaveLength(3);
    expect(see(now + 200 * DAY)).toHaveLength(3);
  });

  it("is a cooled one, never something fresh", () => {
    add("Yesterday", 1);
    add("Last week", 8);
    expect(see()).toEqual([]);
    const cold = add("Long ago", 60);
    expect(see()[0]!.nodeId).toBe(cold);
  });

  it("prefers this date in a past year over an older memory", () => {
    add("Oldest", 900);
    const today = questDay(ctx.handle, "s", now);
    const year = Number(today.slice(0, 4));
    // 29 February has no counterpart last year; the leap year before stands in.
    const back = today.endsWith("02-29") ? 4 : 1;
    const same = add("This day", 300, { occurred: `${year - back}${today.slice(4)}T17:00:00.000Z` });
    expect(see()[0]!.nodeId).toBe(same);
  });

  it("holds off on the day you come back after three days, then returns", () => {
    for (let i = 0; i < 4; i++) add(`Old ${i}`, 60 + i);
    see();
    expect(see(now + 5 * DAY)).toHaveLength(1);
    expect(see(now + 5 * DAY + 1000)).toHaveLength(1);
    expect(see(now + 6 * DAY)).toHaveLength(2);
  });

  it("brings only something plainly good in a hard stretch", () => {
    add("A hard one", 90, { feel: -0.6 });
    const good = add("A good one", 60, { feel: 0.6 });
    for (let i = 0; i < 3; i++) add(`Bad week ${i}`, 1, { feel: -0.9 });
    expect(see()[0]!.nodeId).toBe(good);
  });

  it("is that memory's only prompt that day, and leaves recall's schedule alone", () => {
    const id = add("Only one", 60);
    const due = (at: number) => dueForReview(ctx, "s", at).map((r) => r.id);
    expect(due(now)).toEqual([id]);
    see();
    expect(due(now)).toEqual([]);
    expect(chooseMemory(ctx.handle, "s", now)).toBeNull();
    expect(due(now + DAY)).toEqual([id]);
    expect(ctx.handle.sqlite.prepare(`SELECT next_review_at AS n, review_count AS c FROM nodes WHERE id = ?`).get(id)).toMatchObject({ n: null, c: 0 });
  });

  it("keeps clear of a memory on today's cards, whichever is asked for first", () => {
    ctx.handle.sqlite.prepare(`INSERT INTO spaces (id, name, gamer_tag, passcode_hash, passcode_salt) VALUES ('s', 'Me', 'me', 'x', 'y')`).run();
    for (let i = 0; i < 3; i++) add(`Old ${i}`, 60 + i);
    const t = see()[0]!;
    const cards = ctx.handle.sqlite.prepare(`SELECT target_ref FROM daily_quests WHERE target_ref IS NOT NULL`).pluck().all();
    expect(cards.length).toBeGreaterThan(0);
    expect(cards).not.toContain(String(t.nodeId));
  });

  it("finds a cooled memory when an active Journey's own memories are all warm", () => {
    const cold = add("Cold", 60);
    const warm = add("Warm but old", 60);
    ctx.handle.sqlite.prepare(`UPDATE nodes SET last_tended_at = ? WHERE id = ?`).run(new Date(now).toISOString(), warm);
    const j = ctx.handle.sqlite.prepare(`INSERT INTO journeys (space_id, title) VALUES ('s', 'Pottery')`).run().lastInsertRowid;
    ctx.handle.sqlite.prepare(`INSERT INTO journey_link (space_id, journey_id, kind, ref_id) VALUES ('s', ?, 'node', ?)`).run(j, warm);
    expect(see()[0]!.nodeId).toBe(cold);
  });
});

describe("bringing one home", () => {
  it("reading warms the memory, changes none of its words, and pays only the day's streak", async () => {
    const id = add("Glaze", 60);
    const t = see()[0]!;
    const before = fuel();
    const first = await collectTrace(ctx, "s", t.id);
    expect(first).toMatchObject({ ok: true, nodeId: id, streakAdvanced: true });
    expect(fuel()).toBe(before + first!.fuelEarned);
    expect(await collectTrace(ctx, "s", t.id)).toMatchObject({ ok: true, fuelEarned: 0, streakAdvanced: false });
    expect(fuel()).toBe(before + first!.fuelEarned);
    const row = ctx.handle.sqlite.prepare(`SELECT content, last_tended_at AS t FROM nodes WHERE id = ?`).get(id) as { content: string; t: string | null };
    expect(row.content).toBe("Glaze in full");
    expect(row.t).not.toBeNull();
    expect(ctx.handle.sqlite.prepare(`SELECT COUNT(*) FROM garden_tends`).pluck().get()).toBe(1);
    expect(see()).toEqual([]);
    expect(tracesKept(ctx.handle, "s")).toEqual([{ id: t.id, nodeId: id, label: "Glaze" }]);
  });

  it("pays for a line once, however often it is sent, and only after the reading", async () => {
    const id = add("Glaze", 60);
    const t = see()[0]!;
    expect(await keepTraceLine(ctx, "s", t.id, "too soon")).toBeNull();
    await collectTrace(ctx, "s", t.id);
    const before = fuel();
    const kept = await keepTraceLine(ctx, "s", t.id, "It was the start of all this");
    expect(kept).toMatchObject({ ok: true, fuelEarned: EARN_TRACE_LINE });
    expect(await keepTraceLine(ctx, "s", t.id, "again")).toMatchObject({ newNodeId: kept!.newNodeId, fuelEarned: 0 });
    expect(fuel()).toBe(before + EARN_TRACE_LINE);
    expect(ctx.handle.sqlite.prepare(`SELECT target FROM edges WHERE source = ?`).pluck().get(kept!.newNodeId)).toBe(id);
    const today = questDay(ctx.handle, "s");
    expect(tracesBetween(ctx.handle, "s", today, today)).toMatchObject({ traces: [{ id }], seenNow: [{ id: kept!.newNodeId }] });
  });

  it("waved off is gone for good, for her scout too", () => {
    add("Not this", 60);
    const t = see()[0]!;
    expect(dismissTrace(ctx.handle, "s", t.id)).toBe(true);
    expect(dismissTrace(ctx.handle, "s", t.id)).toBe(false);
    expect(see(now + DAY)).toEqual([]);
    expect(chooseMemory(ctx.handle, "s", now + 90 * DAY)).toBeNull();
  });

  it("belongs to one brain", async () => {
    add("Mine", 60);
    const t = see()[0]!;
    expect(see(now, "other")).toEqual([]);
    expect(await collectTrace(ctx, "other", t.id)).toBeNull();
    expect(dismissTrace(ctx.handle, "other", t.id)).toBe(false);
    expect(tracesKept(ctx.handle, "other")).toEqual([]);
    expect(see()).toHaveLength(1);
  });

  it("goes quiet with a deleted memory", () => {
    const id = add("Deleted later", 60);
    expect(see()).toHaveLength(1);
    ctx.handle.sqlite.prepare(`UPDATE nodes SET deleted_at = ? WHERE id = ?`).run(new Date(now).toISOString(), id);
    expect(see()).toEqual([]);
  });
});
