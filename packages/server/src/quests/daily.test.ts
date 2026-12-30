import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import type { DailyQuests } from "@brain/shared";
import { createApp } from "../api/server.js";
import { buildContext, type AppContext } from "../context.js";
import { EMBED_DIM } from "../db/vec.js";
import { EARN_LINK_MADE, EARN_LINK_MADE_DAILY_CAP, EARN_QUEST, EARN_REVIEW, EARN_REVIEW_DAILY_CAP, EconomyRepo } from "../economy.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { StreakRepo, STREAK_DAY_BONUS } from "../streak.js";
import { completeQuest, dailyQuests } from "./daily.js";

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();

let ctx: AppContext;
let server: Server;
let base: string;
let space: string;

async function register(tag: string): Promise<string> {
  const res = await fetch(`${base}/api/space/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ gamerTag: tag, passcode: "secret123", name: tag }),
  });
  return ((await res.json()) as { id: string }).id;
}
async function api<T>(path: string, body?: unknown, as = space): Promise<{ status: number; body: T }> {
  const res = await fetch(`${base}/api${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", "x-space-id": as },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: (await res.json()) as T };
}
/** A memory `age` days old. Reviewed ones aren't due, so the look-back card falls through to warming. */
function memory(label: string, age: number, reviewed = false, as = space): number {
  return Number(
    ctx.handle.sqlite
      .prepare(`INSERT INTO nodes (space_id, label, type, content, importance, created_at, last_tended_at, next_review_at) VALUES (?, ?, 'daily', ?, 0.5, ?, ?, ?)`)
      .run(as, label, label, ago(age), ago(age), reviewed ? ago(-30) : null).lastInsertRowid,
  );
}
const link = (a: number, b: number) =>
  ctx.handle.sqlite.prepare(`INSERT INTO edges (space_id, source, target, relationship, weight) VALUES (?, ?, ?, 'relates_to', 0.8)`).run(space, a, b);
function find(tripId: string, nodeId: number) {
  ctx.handle.sqlite
    .prepare(`INSERT INTO scout_finds (space_id, trip_id, kind, ref, why, found_at) VALUES (?, ?, 'memory', ?, 'You had let it rest.', ?)`)
    .run(space, tripId, String(nodeId), ago(0));
}
const fuel = (as = space) => new EconomyRepo(ctx.handle, as).get();
const today = async () => (await api<DailyQuests>("/quests")).body.quests;
const card = async (kind: string) => (await today()).find((q) => q.kind === kind);

beforeEach(async () => {
  ctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
  await new Promise<void>((resolve) => {
    server = createApp(ctx).listen(0, () => resolve());
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await register("first");
  space = await register("pilot");
});
afterEach(() => {
  server.close();
  ctx.handle.sqlite.close();
});

describe("which cards a day gets", () => {
  it("gives a new brain just the memory card", async () => {
    expect((await today()).map((q) => q.kind)).toEqual(["memory"]);
  });

  it("asks for a recall before warming, and never more than three cards", async () => {
    find("t1", memory("Old", 40));
    memory("Loose", 50);
    expect((await today()).map((q) => q.kind)).toEqual(["recall", "scout", "memory"]);
  });

  it("falls back to warming and linking, naming the same memory all day", async () => {
    const cold = memory("Coldest", 90, true);
    memory("Other", 60, true);
    const first = await today();
    expect(first.map((q) => q.kind)).toEqual(["warm", "connect", "memory"]);
    expect(first[0]).toMatchObject({ nodeId: cold, name: "Coldest", done: false });
    memory("Colder still", 200, true);
    expect((await today())[0]!.nodeId).toBe(cold);
  });

  it("drops a card whose memory was deleted", async () => {
    const cold = memory("Coldest", 90, true);
    await today();
    ctx.handle.sqlite.prepare(`UPDATE nodes SET deleted_at = ? WHERE id = ?`).run(ago(0), cold);
    expect((await today()).map((q) => q.kind)).toEqual(["memory"]);
  });

  it("keeps each brain's cards to itself", async () => {
    memory("Mine", 90, true);
    const other = await register("other");
    expect((await api<DailyQuests>("/quests", undefined, other)).body.quests.map((q) => q.kind)).toEqual(["memory"]);
  });

  it("starts fresh the next day, with nothing taken for the missed one", async () => {
    memory("Coldest", 90, true);
    await today();
    const before = fuel();
    const tomorrow = dailyQuests(ctx.handle, space, Date.now() + DAY);
    expect(tomorrow.quests.every((q) => !q.done || !q.paid)).toBe(true);
    expect(fuel()).toBeGreaterThanOrEqual(before);
  });
});

describe("finishing a card", () => {
  it("pays once and counts toward the streak", async () => {
    const cold = memory("Coldest", 90, true);
    await today();
    const before = fuel();
    await api(`/nodes/${cold}/tend`, {});
    await api(`/nodes/${cold}/tend`, {});
    expect(fuel() - before).toBeCloseTo(EARN_QUEST + STREAK_DAY_BONUS, 1);
    expect(new StreakRepo(ctx.handle, space).get().today).toBe(true);
    expect(await card("warm")).toMatchObject({ done: true, paid: true });
  });

  it("ignores a different memory", async () => {
    memory("Coldest", 90, true);
    const other = memory("Other", 60, true);
    await today();
    await api(`/nodes/${other}/tend`, {});
    expect((await card("warm"))!.done).toBe(false);
  });

  it("shows done but pays nothing when the app got there first", async () => {
    const cold = memory("Coldest", 90, true);
    const other = memory("Other", 60, true);
    await today();
    const before = fuel();
    ctx.handle.sqlite.prepare(`UPDATE nodes SET last_tended_at = ? WHERE id = ?`).run(ago(0), cold);
    link(cold, other);
    expect(await card("warm")).toMatchObject({ done: true, paid: false });
    expect(await card("connect")).toMatchObject({ done: true, paid: false });
    expect(fuel()).toBeCloseTo(before, 1);
    expect(new StreakRepo(ctx.handle, space).get().today).toBe(false);
  });

  it("finishes the memory card on a capture", async () => {
    await api("/ingest", { text: "Walked the harbour with Dana before work." });
    expect(await card("memory")).toMatchObject({ done: true, paid: true });
  });

  it("keeps or waves off a find, and doesn't offer a kept one again", async () => {
    find("t1", memory("Old", 40));
    await today();
    expect((await api("/quests/scout", { tripId: "nope", keep: true })).status).toBe(404);
    expect((await api("/quests/scout", { tripId: "t1" })).status).toBe(400);
    await api("/quests/scout", { tripId: "t1", keep: true });
    expect(await card("scout")).toMatchObject({ done: true, paid: true });
    const row = ctx.handle.sqlite.prepare(`SELECT dismissed FROM scout_finds WHERE trip_id = 't1'`).get();
    expect(row).toEqual({ dismissed: 0 });
    expect(dailyQuests(ctx.handle, space, Date.now() + DAY).quests.some((q) => q.kind === "scout")).toBe(false);
  });

  it("waves a find off for good", async () => {
    find("t1", memory("Old", 40));
    await api("/quests/scout", { tripId: "t1", keep: false });
    expect(ctx.handle.sqlite.prepare(`SELECT dismissed FROM scout_finds WHERE trip_id = 't1'`).get()).toEqual({ dismissed: 1 });
  });

  it("does nothing for a brain that isn't registered", () => {
    expect(() => completeQuest(ctx.handle, "nobody", "memory")).not.toThrow();
    expect(dailyQuests(ctx.handle, "nobody").quests).toEqual([]);
  });
});

describe("pay for looking back", () => {
  it("pays the first ten due recalls a day, then keeps scheduling for free", async () => {
    const ids = Array.from({ length: EARN_REVIEW_DAILY_CAP + 1 }, (_, i) => memory(`m${i}`, 10));
    const paid: number[] = [];
    for (const id of ids) {
      const { body } = await api<{ fuelEarned: number; nextReviewAt: string }>(`/review/${id}`, { remembered: true });
      expect(Date.parse(body.nextReviewAt)).toBeGreaterThan(Date.now());
      paid.push(body.fuelEarned);
    }
    expect(paid[0]).toBe(EARN_REVIEW + STREAK_DAY_BONUS);
    expect(paid.slice(1, -1).every((p) => p === EARN_REVIEW)).toBe(true);
    expect(paid.at(-1)).toBe(0);
    expect(await card("recall")).toMatchObject({ done: true, paid: true });
  });

  it("pays nothing for grading the same memory again", async () => {
    const id = memory("m", 10);
    await api(`/review/${id}`, { remembered: true });
    expect((await api<{ fuelEarned: number }>(`/review/${id}`, { remembered: true })).body.fuelEarned).toBe(0);
  });

  it("pays for a new hand-made link, not one that exists, up to the day's limit", async () => {
    const hub = memory("hub", 1, true);
    const ids = Array.from({ length: EARN_LINK_MADE_DAILY_CAP + 1 }, (_, i) => memory(`m${i}`, 1, true));
    const join = async (target: number) => (await api<{ fuelEarned: number }>("/candidates/link", { source: hub, target })).body.fuelEarned;
    expect(await join(ids[0]!)).toBe(EARN_LINK_MADE);
    expect(await join(ids[0]!)).toBe(0);
    for (const id of ids.slice(1, -1)) expect(await join(id)).toBe(EARN_LINK_MADE);
    expect(await join(ids.at(-1)!)).toBe(0);
  });
});
