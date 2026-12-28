import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { deriveMass, classify, CELESTIAL_CLASSES } from "@brain/shared";
import { createDb, type DbHandle } from "../db/client.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import { ingest } from "../ingestion/pipeline.js";
import { GraphService } from "../graph/service.js";
import { NodesRepo } from "../repositories/nodes.repo.js";
import { EdgesRepo } from "../repositories/edges.repo.js";

describe("celestial mass model", () => {
  it("ranks serious + connected + emotional memories heavier", () => {
    const trivial = deriveMass({ importance: 0.2, degree: 0, emotionalWeight: 0 });
    const serious = deriveMass({ importance: 0.9, degree: 0, emotionalWeight: 0 });
    const hub = deriveMass({ importance: 0.9, degree: 6, emotionalWeight: -0.8 });
    expect(serious).toBeGreaterThan(trivial);
    expect(hub).toBeGreaterThan(serious);
    expect(hub).toBeLessThanOrEqual(1);
  });

  it("classifies mass into six progressive tiers", () => {
    expect(classify(0.9)).toBe("supergiant");
    expect(classify(0.65)).toBe("star");
    expect(classify(0.5)).toBe("giant");
    expect(classify(0.35)).toBe("planet");
    expect(classify(0.18)).toBe("moon");
    expect(classify(0.05)).toBe("asteroid");
  });
});

describe("graph service enrichment", () => {
  let handle: DbHandle;
  const embeddings = new HashEmbeddingProvider(EMBED_DIM);
  const llm = new HeuristicProvider();

  beforeEach(() => {
    handle = createDb(":memory:");
  });
  afterEach(() => {
    handle.sqlite.close();
  });

  it("attaches degree, mass, and a celestial class to every node", async () => {
    await ingest(handle, { embeddings, llm }, "a fleeting note about socks");
    await ingest(
      handle,
      { embeddings, llm },
      "a serious reflection on death, family, faith, and my life purpose",
    );

    const graph = new GraphService(handle).overview();
    expect(graph.nodes.length).toBe(2);
    for (const n of graph.nodes) {
      expect(typeof n.degree).toBe("number");
      expect(n.mass).toBeGreaterThanOrEqual(0);
      expect(n.mass).toBeLessThanOrEqual(1);
      expect(CELESTIAL_CLASSES).toContain(n.celestial);
    }

    const serious = graph.nodes.find((n) => n.content.includes("death"))!;
    const trivial = graph.nodes.find((n) => n.content.includes("socks"))!;
    expect(serious.mass!).toBeGreaterThan(trivial.mass!);
  });

  it("does not count malformed cross-space edges in a brain's degree", () => {
    const spaceA = new NodesRepo(handle, "space-a");
    const spaceB = new NodesRepo(handle, "space-b");
    const vector = new Float32Array(EMBED_DIM);
    const a = spaceA.create({ label: "A", type: "concept", content: "A" }, vector);
    const b = spaceB.create({ label: "B", type: "concept", content: "B" }, vector);

    // The repository must reject cross-space endpoints. Inject the malformed
    // row directly to preserve this read-isolation regression: old/corrupt DB
    // rows must not let another space alter A's celestial mass.
    expect(() =>
      new EdgesRepo(handle, "space-b").create({ source: a.id, target: b.id, relationship: "relates_to" }),
    ).toThrow(/edge endpoints must belong to the repository space/);
    expect(() =>
      handle.sqlite
        .prepare(`INSERT INTO edges (space_id, source, target, relationship, weight) VALUES (?, ?, ?, 'relates_to', 1)`)
        .run("space-b", a.id, b.id),
    ).toThrow(/edge endpoints must belong to edge space/);
    const a2 = spaceA.create({ label: "A2", type: "concept", content: "A2" }, vector);
    const validEdge = new EdgesRepo(handle, "space-a").create({
      source: a.id,
      target: a2.id,
      relationship: "relates_to",
    });
    expect(() =>
      handle.sqlite.prepare(`UPDATE edges SET target = ? WHERE id = ?`).run(b.id, validEdge.id),
    ).toThrow(/edge endpoints must belong to edge space/);
    handle.sqlite.prepare(`DELETE FROM edges WHERE id = ?`).run(validEdge.id);
    handle.sqlite.exec("DROP TRIGGER IF EXISTS edges_same_space_insert_guard; DROP TRIGGER IF EXISTS edges_same_space_update_guard;");
    handle.sqlite
      .prepare(
        `INSERT INTO edges (space_id, source, target, relationship, weight)
         VALUES (?, ?, ?, 'relates_to', 1)`,
      )
      .run("space-b", a.id, b.id);
    // Also model the historical web_lookup shape: the edge claims A but
    // points at B's node. A row-level space filter alone is insufficient.
    handle.sqlite
      .prepare(
        `INSERT INTO edges (space_id, source, target, relationship, weight)
         VALUES ('space-a', ?, ?, 'relates_to', 1)`,
      )
      .run(a.id, b.id);

    const graphA = new GraphService(handle, "space-a");
    const edgesA = new EdgesRepo(handle, "space-a");
    expect(graphA.getNode(a.id)?.degree).toBe(0);
    expect(graphA.incidentEdges([a.id], null).edges).toEqual([]);
    expect(edgesA.exists(a.id, b.id)).toBe(false);
    expect(edgesA.all()).toEqual([]);
    expect(edgesA.within([a.id, b.id])).toEqual([]);
  });
});
