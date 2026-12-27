import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createDb, type DbHandle } from "../db/client.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import type { AppContext } from "../context.js";
import { UsageTracker } from "../usage.js";
import { NodesRepo } from "../repositories/nodes.repo.js";
import { EdgesRepo } from "../repositories/edges.repo.js";
import { GraphService } from "../graph/service.js";
import { createCognitive } from "../analysis/cognitive.js";
import { stepIdeas, promoteIdeaToGoal, ripeIdeaIds, splitRipeIdea } from "../analysis/ideas.js";
import { COGNITIVE_META } from "@brain/shared";

let handle: DbHandle;
let ctx: AppContext;
const embeddings = new HashEmbeddingProvider(EMBED_DIM);

beforeEach(() => {
  handle = createDb(":memory:");
  ctx = { handle, embeddings, llm: new HeuristicProvider(), usage: new UsageTracker(handle) } as AppContext;
});
afterEach(() => handle.sqlite.close());

/** Attach N supporting memories to a cognitive object. */
async function support(anchorId: number, n: number, theme = "supporting note") {
  const repo = new NodesRepo(handle, "legacy");
  const edges = new EdgesRepo(handle, "legacy");
  for (let i = 0; i < n; i++) {
    const m = repo.create({ label: `s${i}`, type: "daily", content: `${theme} ${i}` } as never, await embeddings.embed(`${theme} ${i}`));
    edges.create({ source: m.id, target: anchorId, relationship: "supports", weight: 0.7 });
  }
}
const importanceOf = (id: number) => new GraphService(handle, "legacy").getNode(id)?.importance ?? 0;

describe("ideas lifecycle (Cognitive Layer Phase 3)", () => {
  it("grows an idea's importance as memories come to support it", async () => {
    const id = await createCognitive(ctx, "legacy", "idea", "A weekend maker fair", "");
    const base = importanceOf(id);
    await support(id, 3, "weekend maker fair prep");
    stepIdeas(ctx, "legacy");
    expect(importanceOf(id)).toBeGreaterThan(base);
  });

  it("dims a stale idea and archives one that is fully ignored + unsupported", async () => {
    const id = await createCognitive(ctx, "legacy", "idea", "A fleeting notion", "");
    // Backdate it well past the archive window with zero support.
    handle.sqlite.prepare(`UPDATE nodes SET last_tended_at = datetime('now','-45 days') WHERE id = ?`).run(id);
    const res = stepIdeas(ctx, "legacy");
    expect(res.faded).toBeGreaterThanOrEqual(1);
    // It has faded out of the galaxy entirely.
    expect(new GraphService(handle, "legacy").getNode(id)).toBeUndefined();
  });

  it("merges two near-identical ideas into one, preserving support", async () => {
    const a = await createCognitive(ctx, "legacy", "idea", "Start a podcast", "a show about space");
    const b = await createCognitive(ctx, "legacy", "idea", "Start a podcast", "a show about space");
    await support(a, 2, "podcast idea");
    await support(b, 1, "podcast idea other");
    const res = stepIdeas(ctx, "legacy");
    expect(res.merged).toBe(1);
    // Exactly one idea remains...
    const ideas = handle.sqlite
      .prepare(`SELECT id FROM nodes WHERE space_id = 'legacy' AND kind = 'idea' AND deleted_at IS NULL`)
      .all() as { id: number }[];
    expect(ideas.length).toBe(1);
    // ...and it carries all three supporting memories.
    const survivor = ideas[0]!.id;
    const sup = handle.sqlite
      .prepare(`SELECT COUNT(*) AS c FROM edges WHERE space_id = 'legacy' AND target = ? AND relationship = 'supports'`)
      .get(survivor) as { c: number };
    expect(sup.c).toBe(3);
  });

  it("DATA-1: automatic merge unions content/aliases, folds ALL edges, and soft-deletes the dropped idea", async () => {
    const repo = new NodesRepo(handle, "legacy");
    const edges = new EdgesRepo(handle, "legacy");
    const emb = await embeddings.embed("identical twin idea text");
    const a = repo.create({ label: "Sell the truck", type: "concept", kind: "idea", content: "truck sale notes" } as never, emb);
    const b = repo.create({ label: "Sell the trailer", type: "concept", kind: "idea", content: "trailer sale notes" } as never, emb);
    await support(a.id, 2, "backing for truck");
    await support(b.id, 1, "backing for trailer");
    // A NON-'supports' edge that only the dropped idea holds, in each direction.
    const other = repo.create({ label: "buyer", type: "daily", content: "a buyer lead" } as never, await embeddings.embed("a buyer lead"));
    edges.create({ source: other.id, target: b.id, relationship: "relates_to", weight: 0.6 });
    edges.create({ source: b.id, target: other.id, relationship: "builds_on", weight: 0.5 });

    const res = stepIdeas(ctx, "legacy");
    expect(res.merged).toBe(1);
    // Survivor = the better-supported idea (a); its content unions BOTH texts.
    const survivor = repo.getById(a.id)!;
    expect(survivor.content).toContain("truck sale notes");
    expect(survivor.content).toContain("trailer sale notes");
    // The dropped idea's label survives as an alias on the survivor.
    expect(survivor.aliases ?? []).toContain("Sell the trailer");
    // Both non-'supports' edges were re-pointed at the survivor.
    expect(edges.exists(other.id, a.id)).toBe(true);
    expect(edges.exists(a.id, other.id)).toBe(true);
    // The dropped idea is SOFT-deleted (row still there, recoverable), not hard-deleted.
    const dropped = handle.sqlite
      .prepare(`SELECT deleted_at AS deletedAt, merged_into AS mergedInto FROM nodes WHERE id = ?`)
      .get(b.id) as { deletedAt: string | null; mergedInto: number | null } | undefined;
    expect(dropped).toBeDefined();
    expect(dropped!.deletedAt).not.toBeNull();
    expect(dropped!.mergedInto).toBe(a.id);
  });

  it("splits a two-thread idea into two branches, redistributing support", async () => {
    const id = await createCognitive(ctx, "legacy", "idea", "A creative project", "");
    const repo = new NodesRepo(handle, "legacy");
    const edges = new EdgesRepo(handle, "legacy");
    // Two clearly-distinct clusters of supporting memories (dissimilar embeddings).
    for (let i = 0; i < 3; i++) {
      const m = repo.create({ label: `music ${i}`, type: "daily", content: "recording guitar songs in the studio" } as never, await embeddings.embed("recording guitar songs in the studio"));
      edges.create({ source: m.id, target: id, relationship: "supports", weight: 0.7 });
    }
    for (let i = 0; i < 3; i++) {
      const m = repo.create({ label: `garden ${i}`, type: "daily", content: "planting tomatoes in the vegetable garden" } as never, await embeddings.embed("planting tomatoes in the vegetable garden"));
      edges.create({ source: m.id, target: id, relationship: "supports", weight: 0.7 });
    }

    const branchId = await splitRipeIdea(ctx, "legacy");
    expect(branchId).not.toBeNull();
    // Now two ideas exist...
    const ideas = handle.sqlite
      .prepare(`SELECT id FROM nodes WHERE space_id = 'legacy' AND kind = 'idea' AND deleted_at IS NULL`)
      .all() as { id: number }[];
    expect(ideas.length).toBe(2);
    // ...and each carries a share of the six supporting memories (split, not duplicated).
    const supA = (handle.sqlite.prepare(`SELECT COUNT(*) AS c FROM edges WHERE space_id='legacy' AND target=? AND relationship='supports'`).get(id) as { c: number }).c;
    const supB = (handle.sqlite.prepare(`SELECT COUNT(*) AS c FROM edges WHERE space_id='legacy' AND target=? AND relationship='supports'`).get(branchId) as { c: number }).c;
    expect(supA).toBeGreaterThanOrEqual(2);
    expect(supB).toBeGreaterThanOrEqual(2);
    expect(supA + supB).toBe(6);
  });

  it("does not split a single coherent idea", async () => {
    const id = await createCognitive(ctx, "legacy", "idea", "One clear idea", "");
    const edges = new EdgesRepo(handle, "legacy");
    for (let i = 0; i < 6; i++) {
      const m = new NodesRepo(handle, "legacy").create({ label: `s${i}`, type: "daily", content: "the same coherent theme" } as never, await embeddings.embed("the same coherent theme"));
      edges.create({ source: m.id, target: id, relationship: "supports", weight: 0.7 });
    }
    expect(await splitRipeIdea(ctx, "legacy")).toBeNull();
  });

  it("flags ripe ideas and promotes one into a goal", async () => {
    const id = await createCognitive(ctx, "legacy", "idea", "Learn to sail", "");
    await support(id, 4, "sailing lessons");
    expect(ripeIdeaIds(ctx, "legacy")).toContain(id);

    expect(promoteIdeaToGoal(ctx, "legacy", id)).toBe(true);
    const node = new GraphService(handle, "legacy").getNode(id);
    expect(node?.kind).toBe("goal");
    expect(node?.importance).toBeCloseTo(COGNITIVE_META.goal.importance);
    expect(node?.progress).toBe(0); // goals carry progress
    // Promoting a non-idea is a no-op.
    expect(promoteIdeaToGoal(ctx, "legacy", id)).toBe(false);
  });
});
