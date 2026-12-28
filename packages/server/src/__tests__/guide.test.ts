import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp } from "../api/server.js";
import { buildContext, type AppContext } from "../context.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { EMBED_DIM } from "../db/vec.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { buildCompanionContext } from "../chat/companionContext.js";
import { guideFacts } from "../guide.js";
import { StoryRepo } from "../story/story.js";
import { TravelRepo } from "../repositories/travel.repo.js";

let ctx: AppContext;
beforeEach(async () => {
  ctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
});
afterEach(() => ctx.handle.sqlite.close());

const node = (space: string, label: string, person = false, deleted = false) =>
  Number(ctx.handle.sqlite.prepare(`INSERT INTO nodes (space_id, label, type, content, kind, deleted_at) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(space, label, person ? "person" : "idea", label, person ? "person_entity" : null, deleted ? "2026-01-01" : null).lastInsertRowid);
const link = (space: string, a: number, b: number) => ctx.handle.sqlite.prepare(`INSERT INTO edges (space_id, source, target, relationship) VALUES (?, ?, ?, 'about')`).run(space, a, b);

describe("guide facts", () => {
  it("an untouched brain reads as nothing done", () => {
    expect(guideFacts(ctx.handle, "a")).toMatchObject({ memories: 0, links: 0, moneyEntries: 0, relics: 0, telegram: false, currentWorld: "home", visited: [], peopleOpen: false, people: { withEnough: 0, shared: 0 }, finds: [], answeredToday: [], roads: [] });
  });

  it("does not count a link row owned by another space between local nodes", () => {
    const a = node("a", "local A");
    const b = node("a", "local B");
    handle.sqlite.exec("DROP TRIGGER IF EXISTS edges_same_space_insert_guard; DROP TRIGGER IF EXISTS edges_same_space_update_guard;");
    link("b", a, b);

    expect(guideFacts(ctx.handle, "a").links).toBe(0);
  });

  it("counts only this brain's live rows", () => {
    node("a", "one");
    node("a", "gone", false, true);
    node("b", "theirs");
    expect(guideFacts(ctx.handle, "a").memories).toBe(1);
  });

  it("Soumaya's own notes, and links to them, are not the person's", () => {
    const [mine, hers, also] = [node("a", "mine"), node("a", "hers"), node("a", "also mine")];
    ctx.handle.sqlite.prepare(`UPDATE nodes SET origin = 'agent' WHERE id = ?`).run(hers);
    link("a", mine, hers);
    expect(guideFacts(ctx.handle, "a")).toMatchObject({ memories: 2, links: 0 });
    link("a", mine, also);
    expect(guideFacts(ctx.handle, "a").links).toBe(1);
  });

  it("the People numbers are the gate's own, one step before it opens and after", () => {
    const people = ["Mara", "Jon", "Ada"].map((n) => node("a", n, true));
    const shared = node("a", "shared");
    link("a", shared, people[0]!);
    link("a", shared, people[1]!);
    for (const [i, extra] of [[0, 1], [1, 1], [2, 1]] as const) for (let k = 0; k < extra; k++) link("a", node("a", `m${i}${k}`), people[i]!);
    expect(guideFacts(ctx.handle, "a")).toMatchObject({ peopleOpen: false, people: { withEnough: 2, shared: 1 } });
    link("a", node("a", "last"), people[2]!);
    expect(guideFacts(ctx.handle, "a")).toMatchObject({ peopleOpen: true, people: { withEnough: 3, shared: 1 } });
  });

  it("knows where the ship is and has been", () => {
    const t = new TravelRepo(ctx.handle, "a");
    const j = t.depart({ clientKey: "k", kind: "drift", destination: "scale" }, Date.now() - 3_600_000);
    t.arrive(j.id);
    expect(guideFacts(ctx.handle, "a")).toMatchObject({ currentWorld: "scale", visited: ["scale"] });
    expect(guideFacts(ctx.handle, "b").visited).toEqual([]);
    const story = new StoryRepo(ctx.handle, "a");
    expect(story.find("sight.hung-star", "regard").isNew).toBe(true);
    expect(guideFacts(ctx.handle, "a").answeredToday).toEqual(["scale"]);
    expect(() => story.find("obj.measurers-cord", "regard")).toThrow("Nothing stirs.");
  });

  it("is served over the API, and refused without a brain", async () => {
    const server: Server = createApp(ctx).listen(0);
    try {
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
      expect((await fetch(`${base}/guide`)).status).toBe(401);
      const made = await fetch(`${base}/space/auth`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gamerTag: "guide", passcode: "secret123", name: "guide" }) });
      const { id } = (await made.json()) as { id: string };
      const res = await fetch(`${base}/guide`, { headers: { "x-space-id": id } });
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ memories: 0, currentWorld: "home" });
    } finally {
      server.close();
    }
  });
});

describe("Soumaya knows the app", () => {
  it("gets the guide only when the message asks about the app", async () => {
    const asked = await buildCompanionContext(ctx.handle, "a", { message: "how does the People world open?" });
    expect(asked.systemExtra).toContain("APP GUIDE");
    expect(asked.guide).toContain("at least 3 people");
    const talk = await buildCompanionContext(ctx.handle, "a", { message: "I had lunch with Mara" });
    const none = await buildCompanionContext(ctx.handle, "a");
    expect(talk.guide).toBeUndefined();
    expect(talk.systemExtra).toBe(none.systemExtra);
  });

  it("answers offline from the guide, with or without matching memories", async () => {
    const llm = new HeuristicProvider();
    const guide = "Drifting is always free.";
    expect((await llm.answer("how do I travel?", [], { guide })).answer).toBe(guide);
    const both = await llm.answer("how do I travel?", [{ id: 1, label: "Trip", type: "idea", content: "Lisbon" }] as never, { guide });
    expect(both.answer.startsWith(guide)).toBe(true);
    expect(both.answer).toContain("Lisbon");
  });
});
