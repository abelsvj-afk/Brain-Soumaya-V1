import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { buildContext, type AppContext } from "../context.js";
import { createApp } from "../api/server.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import { CaptainRepo } from "../captains/repo.js";
import { NPC_TALK_BY_ID, isAskableKey, mindKindOf, type NpcMindView } from "@brain/shared";

/**
 * NPC mind, Part A1 (docs/specs/npc-mind-foundation-2026-12-28.md): the per-brain "knows you" store and the read door.
 * Proves: ids only, a repeat writes nothing, brains never see each other, a report touches no other table, and a
 * captain's finds (which would say where a relic lies) are never told.
 */
describe("NPC mind", () => {
  let ctx: AppContext;
  let server: Server;
  let base: string;
  let a: string;
  let b: string;

  async function auth(tag: string): Promise<string> {
    const res = await fetch(`${base}/api/space/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gamerTag: tag, passcode: "secret123", name: tag }),
    });
    return ((await res.json()) as { id: string }).id;
  }
  async function call(method: string, path: string, space: string, body?: unknown) {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { "Content-Type": "application/json", "x-space-id": space },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  }
  const mind = async (npc: string, space: string) =>
    (await call("GET", `/api/npcs/${npc}/mind`, space)).body.mind as NpcMindView;

  function rowCounts(): Record<string, number> {
    const tables = ctx.handle.sqlite
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND sql NOT LIKE '%VIRTUAL%'`)
      .all() as { name: string }[];
    const out: Record<string, number> = {};
    for (const { name } of tables) {
      out[name] = (ctx.handle.sqlite.prepare(`SELECT COUNT(*) AS c FROM "${name}"`).get() as { c: number }).c;
    }
    return out;
  }

  beforeAll(async () => {
    ctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
    const app = createApp(ctx);
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    a = await auth("mind-a");
    b = await auth("mind-b");
  });
  afterAll(() => {
    server?.close();
    ctx.handle.sqlite.close();
  });

  it("knows who has a mind: the talkable cast and the captains, nobody else", () => {
    expect(mindKindOf("wayfarer")).toBe("cast");
    expect(mindKindOf("veyra")).toBe("captain");
    expect(mindKindOf("eternity")).toBeNull();
    expect(mindKindOf("dockhand")).toBeNull();
    expect(isAskableKey("wayfarer", "calend.arrived")).toBe(true);
    expect(isAskableKey("wayfarer", "look-for")).toBe(true);
    expect(isAskableKey("wayfarer", "not-a-step")).toBe(false);
  });

  it("a meeting is recorded once a day, however often it is reported", async () => {
    expect((await call("POST", "/api/npcs/wayfarer/seen", a, { kind: "met" })).body.recorded).toBe(true);
    expect((await call("POST", "/api/npcs/wayfarer/seen", a, { kind: "met" })).body.recorded).toBe(false);
    const m = await mind("wayfarer", a);
    expect(m.kind).toBe("cast");
    expect(m.knowsYou.filter((k) => k.kind === "met")).toHaveLength(1);
    expect(m.knowsYou[0]!.key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("records an ask only for a real step of that person, and refuses anything else", async () => {
    const step = NPC_TALK_BY_ID.get("wayfarer")!.thread[0]!.id;
    expect((await call("POST", "/api/npcs/wayfarer/seen", a, { kind: "asked", key: step })).status).toBe(200);
    expect((await call("POST", "/api/npcs/wayfarer/seen", a, { kind: "asked", key: "free text from a memory" })).status).toBe(400);
    expect((await call("POST", "/api/npcs/wayfarer/seen", a, { kind: "asked" })).status).toBe(400);
    expect((await call("POST", "/api/npcs/wayfarer/seen", a, { kind: "promised" })).status).toBe(400);
    expect((await call("POST", "/api/npcs/nobody/seen", a, { kind: "met" })).status).toBe(404);
    expect((await call("GET", "/api/npcs/nobody/mind", a)).status).toBe(404);
    expect((await mind("wayfarer", a)).knowsYou.map((k) => k.key)).toContain(step);
  });

  it("one brain never sees what an NPC knows about another", async () => {
    expect((await mind("wayfarer", b)).knowsYou).toEqual([]);
  });

  it("a report writes only npc_knows_you", async () => {
    const before = rowCounts();
    await call("POST", "/api/npcs/hesk/seen", a, { kind: "met" });
    const after = rowCounts();
    for (const t of Object.keys(before)) {
      if (t === "npc_knows_you") expect(after[t]).toBe(before[t]! + 1);
      else expect({ t, n: after[t] }).toEqual({ t, n: before[t] });
    }
  });

  it("the cast says its world lists are not known yet instead of guessing", async () => {
    const m = await mind("hesk", a);
    expect(m).toMatchObject({ intention: null, witnessed: [], passedOn: [], eventsAvailable: false });
  });

  it("a captain tells what she lived and was told, but never her finds", async () => {
    const repo = new CaptainRepo(ctx.handle, a);
    const t = Date.parse("2026-12-01T00:00:00Z");
    repo.addMemory("veyra", "meeting", "Met the steward at the Great Station.", 6, ["great-station"], t);
    repo.addMemory("veyra", "outcome", "Searched the Scale and found the Witness.", 9, ["scale", "find"], t + 1);
    repo.addMemory("veyra", "milestone", "Held Witness and two more.", 10, ["gate"], t + 2);
    repo.addMemory("veyra", "social", "Bex said the refinery runs late.", 3, [], t + 3, { source: "told", experienced: false });
    const m = await mind("veyra", a);
    expect(m.kind).toBe("captain");
    expect(m.eventsAvailable).toBe(true);
    expect(m.witnessed.map((x) => x.text)).toEqual(["Met the steward at the Great Station."]);
    expect(m.passedOn.map((x) => x.text)).toEqual(["Bex said the refinery runs late."]);
    const all = JSON.stringify(m);
    expect(all).not.toContain("Witness");
    expect(all).not.toContain("found");
    // Her memory in brain A is not her memory in brain B.
    expect((await mind("veyra", b)).witnessed).toEqual([]);
  });
});
