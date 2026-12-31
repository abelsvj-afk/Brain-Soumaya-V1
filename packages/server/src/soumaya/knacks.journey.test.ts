import { describe, expect, it } from "vitest";
import { buildContext } from "../context.js";
import { EMBED_DIM } from "../db/vec.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { chooseMemory } from "./knacks.js";

describe("the memory her scout brings back when a Journey is active", () => {
  it("is one linked to that Journey, and any resting memory when nothing is linked", async () => {
    const ctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
    const db = ctx.handle.sqlite;
    const now = Date.now();
    const add = (label: string, days: number) =>
      Number(db.prepare(`INSERT INTO nodes (space_id, label, type, content, created_at) VALUES ('s', ?, 'daily', ?, ?)`)
        .run(label, label, new Date(now - days * 86_400_000).toISOString()).lastInsertRowid);
    const oldest = add("Old and unlinked", 90);
    const linked = add("First glaze test", 30);
    const journey = db.prepare(`INSERT INTO journeys (space_id, title) VALUES ('s', 'Pottery')`).run().lastInsertRowid;

    expect(chooseMemory(ctx.handle, "s", now)?.id).toBe(oldest);
    db.prepare(`INSERT INTO journey_link (space_id, journey_id, kind, ref_id) VALUES ('s', ?, 'node', ?)`).run(journey, linked);
    expect(chooseMemory(ctx.handle, "s", now)).toEqual({ id: linked, why: "It belongs to a Journey you are on." });
    db.close();
  });
});
