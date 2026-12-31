import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { EARN_REVIEW, EARN_REVIEW_DAILY_CAP, EARN_REVIEW_MISS } from "@brain/shared";
import { buildContext, type AppContext } from "../context.js";
import { createApp } from "../api/server.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import { keptWhen, ownWordsClue } from "../analysis/recallPick.js";

type Due = { id: number; label: string; pick?: { clue: string; options: Array<{ id: number; label: string }> } };
let ctx: AppContext, server: Server, base: string, space: string, other: string;

const auth = async (tag: string) =>
  ((await (await fetch(`${base}/api/space/auth`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gamerTag: tag, passcode: "secret123", name: tag }),
  })).json()) as { id: string }).id;
const add = (sp: string, label: string, content: string, o: { type?: string; days?: number; emo?: number } = {}) =>
  Number(ctx.handle.sqlite
    .prepare(`INSERT INTO nodes (space_id, label, type, content, importance, emotional_weight, created_at) VALUES (?, ?, ?, ?, 0.5, ?, ?)`)
    .run(sp, label, o.type ?? "daily", content, o.emo ?? 0, new Date(Date.now() - (o.days ?? 5) * 86_400_000).toISOString()).lastInsertRowid);
const due = async (sp = space) => (await (await fetch(`${base}/api/review/due`, { headers: { "x-space-id": sp } })).json()) as Due[];
const grade = async (id: number, body: object) => {
  const res = await fetch(`${base}/api/review/${id}`, { method: "POST", headers: { "x-space-id": space, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { status: res.status, body: (await res.json()) as { fuelEarned: number; streakAdvanced: boolean; remembered: boolean; nextIntervalDays: number; duplicate?: boolean } };
};
const fuel = () => (ctx.handle.sqlite.prepare(`SELECT fuel FROM space_meta WHERE space_id = ?`).get(space) as { fuel: number } | undefined)?.fuel;

beforeAll(async () => {
  ctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
  await new Promise<void>((r) => { server = createApp(ctx).listen(0, () => r()); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  space = await auth("picker"); other = await auth("stranger");
});
afterAll(() => { server?.close(); ctx.handle.sqlite.close(); });
beforeEach(() => {
  for (const t of ["edges", "journey_link", "journeys", "review_grade_attempts", "nodes"]) ctx.handle.sqlite.prepare(`DELETE FROM ${t}`).run();
});

const four = () => [
  add(space, "The studio lease", "Signed the studio lease on King Street, nine hundred a month, keys collected on the third."),
  add(space, "Sourdough at last", "Baked bread that finally rose after feeding the starter twice every morning."),
  add(space, "Harbour walk", "Took the long path beside the water with Nina until the ferry horn sounded."),
  add(space, "Car service", "Mechanic replaced both front brake pads and warned about the timing belt."),
];

describe("the clue", () => {
  it("blanks the title's words, endings included, and needs enough left to go on", () => {
    const clue = ownWordsClue("Harbour walks", "Walking the harbour with Nina until the ferry horn sounded.")!;
    expect(clue).not.toMatch(/harbour|walk/i);
    expect(clue).toContain("ferry horn");
    for (const [title, line] of [["Memories of Rome", "One memory of cold stone fountains and loud scooters."], ["Baked bread", "Baking slowly while the rain hammered the kitchen window."], ["Run club", "Running past the old mill with frozen fingers again."]])
      expect(ownWordsClue(title!, line!)).toMatch(/____|…/);
    expect(ownWordsClue("Dreamed about the old house", "Dreamed about the old house again, the green door was open.")).toBe("… again, the green door was open.");
    expect(ownWordsClue("Call the dentist", "Call the dentist tomorrow")).toBeNull();
    expect(ownWordsClue("It was so", "It was so very quiet beside the frozen river tonight")).toBeNull(); // nothing to hide the title by
  });
  it("says when in the brain's own zone, with the year only when it isn't this one", () => {
    const now = Date.parse("2026-12-31T12:00:00Z");
    expect(keptWhen("2026-06-01T02:00:00.000Z", now, "America/New_York")).toBe("late May");
    expect(keptWhen("2025-06-15 10:00:00", now, "UTC")).toBe("mid June 2025");
  });
});

describe("the three choices", () => {
  it("are three real memories of this brain, one of them right, the same each time the card is opened", async () => {
    const ids = four();
    const stranger = add(other, "Violin lesson", "Practised scales for an hour before the recital downtown.");
    const list = await due();
    expect(list.filter((d) => d.pick).length).toBe(4);
    for (const d of list) {
      const opts = d.pick!.options.map((o) => o.id);
      expect(new Set(opts).size).toBe(3);
      expect(opts).toContain(d.id);
      expect(opts.every((o) => ids.includes(o))).toBe(true);
      expect(opts).not.toContain(stranger);
      for (const w of d.label.toLowerCase().split(" ").filter((x) => x.length > 4)) expect(d.pick!.clue.toLowerCase()).not.toContain(w);
    }
    expect((await due()).map((d) => d.pick)).toEqual(list.map((d) => d.pick));
  });
  it("never use a heavy, deleted or replaced memory, or a near copy, as filler", async () => {
    const [lease] = four();
    const bad = [
      add(space, "The funeral", "Stood by the grave in the rain and could not speak.", { emo: -0.9 }),
      add(space, "Studio lease renewed", "Renewed for another year without a rent increase."),
      add(space, "Old plan", "Meant to repaint the kitchen before winter guests arrived."),
      add(space, "Older plan", "Meant to retile the bathroom before spring guests arrived."),
    ];
    ctx.handle.sqlite.prepare(`UPDATE nodes SET deleted_at = ? WHERE id = ?`).run(new Date().toISOString(), bad[2]);
    ctx.handle.sqlite.prepare(`UPDATE nodes SET superseded_at = ? WHERE id = ?`).run(new Date().toISOString(), bad[3]);
    const pick = (await due()).find((d) => d.id === lease)!.pick!;
    expect(pick.options.some((o) => bad.includes(o.id))).toBe(false);
  });
  it("falls back to surroundings, then to the self-rated card", async () => {
    four();
    const nina = add(space, "Nina", "Nina", { type: "person", days: 0 });
    const tied = add(space, "Call the dentist", "Call the dentist");
    const alone = add(space, "Water plants", "Water plants");
    ctx.handle.sqlite.prepare(`INSERT INTO edges (space_id, source, target, relationship) VALUES (?, ?, ?, 'relates_to')`).run(space, tied, nina);
    const list = await due();
    const pick = list.find((d) => d.id === tied)!.pick!;
    expect(pick.clue).toMatch(/^Kept in (early|mid|late) \w+( \d{4})?, linked to Nina\.$/);
    expect(pick.options.map((o) => o.label)).not.toContain("Harbour walk"); // Nina is in that one too
    expect(list.find((d) => d.id === alone)!.pick).toBeUndefined();
  });
  it("uses a linked Journey, and needs three memories", async () => {
    const [a] = four();
    ctx.handle.sqlite.prepare(`UPDATE nodes SET content = label WHERE id = ?`).run(a);
    const j = Number(ctx.handle.sqlite.prepare(`INSERT INTO journeys (space_id, title) VALUES (?, 'Pottery business')`).run(space).lastInsertRowid);
    ctx.handle.sqlite.prepare(`INSERT INTO journey_link (space_id, journey_id, kind, ref_id) VALUES (?, ?, 'node', ?)`).run(space, j, a);
    expect((await due()).find((d) => d.id === a)!.pick!.clue).toContain("linked to Pottery business.");
    ctx.handle.sqlite.prepare(`DELETE FROM nodes WHERE id NOT IN (SELECT id FROM nodes WHERE space_id = ? LIMIT 2)`).run(space);
    expect((await due()).every((d) => !d.pick)).toBe(true);
  });
});

describe("answering", () => {
  it("pays a right pick in full and a miss or Show me a little, with the server deciding", async () => {
    const [a, b, c, d] = four();
    await grade(d!, { remembered: false }); // takes the day's streak bonus out of the numbers below
    ctx.handle.sqlite.prepare(`UPDATE nodes SET review_count = 2, review_interval_days = 6 WHERE id = ?`).run(a);
    const right = (await grade(a!, { pickedId: a, attemptKey: "k1" })).body;
    expect(right).toMatchObject({ remembered: true, fuelEarned: EARN_REVIEW });
    expect(right.nextIntervalDays).toBeGreaterThan(6);
    expect((await grade(b!, { pickedId: a, attemptKey: "k2" })).body).toMatchObject({ remembered: false, fuelEarned: EARN_REVIEW_MISS, nextIntervalDays: 1 });
    expect((await grade(c!, { pickedId: null, attemptKey: "k3" })).body).toMatchObject({ remembered: false, fuelEarned: EARN_REVIEW_MISS });
  });
  it("keeps equal pay on the self-rated card", async () => {
    const [a, b] = four();
    await grade(a!, { remembered: true });
    expect((await grade(b!, { remembered: false })).body.fuelEarned).toBe(EARN_REVIEW);
  });
  it("never pays a retry twice, and refuses a changed answer", async () => {
    const [a, b] = four();
    const first = await grade(a!, { pickedId: b, attemptKey: "same" });
    const before = fuel();
    const again = await grade(a!, { pickedId: b, attemptKey: "same" });
    expect(again.body).toMatchObject({ duplicate: true, remembered: false, fuelEarned: first.body.fuelEarned });
    expect(fuel()).toBe(before);
    expect((await grade(a!, { pickedId: a, attemptKey: "same" })).status).toBe(409);
  });
  it("stops paying at the daily cap, and refuses a body with both or neither answer", async () => {
    const ids = Array.from({ length: EARN_REVIEW_DAILY_CAP + 1 }, (_, i) => add(space, `Note ${i}`, `Note ${i}`));
    let last = 1;
    for (const id of ids) last = (await grade(id, { pickedId: null })).body.fuelEarned;
    expect(last).toBe(0);
    expect((await grade(ids[0]!, {})).status).toBe(400);
    expect((await grade(ids[0]!, { remembered: true, pickedId: null })).status).toBe(400);
  });
});
