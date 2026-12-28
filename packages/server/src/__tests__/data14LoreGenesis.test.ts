import { describe, it, expect, beforeEach, afterEach } from "vitest";
import express from "express";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createDb, type DbHandle } from "../db/client.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import type { AppContext } from "../context.js";
import type { LlmProvider } from "../llm/adapter.js";
import type { ToolContext } from "../agent/tools/types.js";
import { storyTimeTool } from "../agent/tools/storyTime.js";
import { loreRoutes } from "../api/routes/lore.js";
import { LoreRepo, getOrCreateLore } from "../lore/engine.js";

/**
 * DATA-14 regression: the lore genesis (v1) is never rewritten.
 * Before the fix, both LLM-upgrade callers (POST /api/lore/.../evolve and
 * the story_time tool) persisted cloud-LLM prose OVER the freshly created
 * genesis via LoreRepo.updateText, silently destroying the heuristic
 * original the design calls permanent. Now the LLM prose is appended as
 * a new chapter version, and updateText itself exempts version 1.
 */

const SPACE = "legacy";
const LLM_PROSE = "LLM PROSE MARKER: a richer telling written by the chronicle voice.";

let handle: DbHandle;
let ctx: AppContext;

beforeEach(() => {
  handle = createDb(":memory:");
  ctx = {
    handle,
    embeddings: new HashEmbeddingProvider(EMBED_DIM),
    llm: Object.assign(new HeuristicProvider(), {
      chronicle: async () => LLM_PROSE,
    }) as LlmProvider,
    usage: undefined as never,
  };
});
afterEach(() => handle.sqlite.close());

function seedNode(label: string, content: string): number {
  const r = handle.sqlite
    .prepare(`INSERT INTO nodes (space_id, label, type, content, importance) VALUES (?, ?, 'daily', ?, 0.8)`)
    .run(SPACE, label, content);
  return Number(r.lastInsertRowid);
}

describe("DATA-14: genesis survives the LLM upgrade (story_time caller)", () => {
  it("story_time with an LLM present leaves v1 untouched and appends the prose as v2", async () => {
    const id = seedNode("Night bus to the warehouse", "The night bus ride to the warehouse takes an hour");
    const tc: ToolContext = { ctx, spaceId: SPACE, now: Date.now(), notify: async () => {} };

    const r = await storyTimeTool.run(tc, { memoryId: id });
    expect(r.ok).toBe(true);
    expect(r.message).toContain(LLM_PROSE);

    const history = new LoreRepo(handle, SPACE).history("memory", String(id));
    expect(history.map((e) => e.version)).toEqual([1, 2]);
    // v1 is the heuristic genesis: still there, NOT the LLM prose.
    expect(history[0]!.trigger).toBe("genesis");
    expect(history[0]!.text).not.toContain("LLM PROSE MARKER");
    expect(history[0]!.text).toContain("Night bus to the warehouse");
    // v2 carries the LLM prose; the genesis stays reachable below it.
    expect(history[1]!.text).toBe(LLM_PROSE);
  });
});

describe("DATA-14: genesis survives the LLM upgrade (lore route caller)", () => {
  let server: Server;
  let base: string;

  beforeEach(async () => {
    const app = express();
    app.use(express.json());
    app.use((_req, res, next) => {
      (res.locals as { spaceId?: string }).spaceId = SPACE;
      next();
    });
    app.use("/api/lore", loreRoutes(ctx));
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("POST evolve with an LLM present leaves v1 untouched and adds a new version", async () => {
    const id = seedNode("Plasma donation mornings", "Donating plasma twice a week before the shift");

    const res = await fetch(`${base}/api/lore/memory/${id}/evolve`, { method: "POST" });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { entry: { version: number; text: string }; history: { version: number; text: string; trigger: string }[] };

    expect(body.history.map((e) => e.version)).toEqual([1, 2]);
    const genesis = body.history[0]!;
    expect(genesis.trigger).toBe("genesis");
    expect(genesis.text).not.toContain("LLM PROSE MARKER");
    expect(genesis.text).toContain("Plasma donation mornings");
    expect(body.history[1]!.text).toBe(LLM_PROSE);
    expect(body.entry.version).toBe(2);
    expect(body.entry.text).toBe(LLM_PROSE);

    // Evolving again appends further chapters; the genesis is STILL intact.
    const res2 = await fetch(`${base}/api/lore/memory/${id}/evolve`, { method: "POST" });
    expect(res2.status).toBe(200);
    const after = new LoreRepo(handle, SPACE).history("memory", String(id));
    expect(after[0]!.version).toBe(1);
    expect(after[0]!.text).toBe(genesis.text);
  });
});

describe("DATA-14: LoreRepo.updateText exempts version 1 at the repo level", () => {
  it("updateText cannot rewrite the genesis, but still works on later chapters", async () => {
    const id = seedNode("A steady thought about routine", "the same quiet routine, kept daily");
    const repo = new LoreRepo(handle, SPACE);
    const genesis = getOrCreateLore(handle, SPACE, "memory", String(id))[0]!;
    expect(genesis.version).toBe(1);

    repo.updateText(genesis.id, "REWRITTEN GENESIS");
    expect(repo.history("memory", String(id))[0]!.text).toBe(genesis.text);

    // Later chapters remain updatable in place (the exemption is v1-only).
    const v2 = repo.append("memory", String(id), "second chapter draft", "manual");
    repo.updateText(v2.id, "second chapter, upgraded");
    expect(repo.history("memory", String(id))[1]!.text).toBe("second chapter, upgraded");
    // ...and the genesis is still untouched underneath.
    expect(repo.history("memory", String(id))[0]!.text).toBe(genesis.text);
  });
});
