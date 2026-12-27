import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createDb, type DbHandle } from "../db/client.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { EMBED_DIM } from "../db/vec.js";
import { SourcesRepo } from "../repositories/sources.repo.js";
import { NodesRepo } from "../repositories/nodes.repo.js";
import { GraphExportRepo, type GraphExport } from "../repositories/graphExport.repo.js";

/**
 * DATA-8 regression: graph JSON restore must refuse a non-empty target.
 * Before the fix, restoreGraph never checked the target space, so running
 * the same export twice silently duplicated the whole brain (every node,
 * edge and source inserted again under fresh ids).
 */

const SPACE = "legacy";
let handle: DbHandle;
const embeddings = new HashEmbeddingProvider(EMBED_DIM);

beforeEach(() => {
  handle = createDb(":memory:");
});
afterEach(() => handle.sqlite.close());

const count = (h: DbHandle, table: string): number =>
  (h.sqlite.prepare(`SELECT COUNT(*) AS c FROM ${table} WHERE space_id = ?`).get(SPACE) as { c: number }).c;

/** Build a real v2 export (nodes + edge + one preserved source). */
async function buildExport(): Promise<GraphExport> {
  const repo = new SourcesRepo(handle, SPACE);
  const nodes = new NodesRepo(handle, SPACE);
  const text = "a memory worth restoring exactly once";
  const { source } = repo.persistText({ kind: "note", citationClass: "verbatim_typed", text });
  const a = nodes.create({ label: "first", type: "daily", content: text }, await embeddings.embed(text));
  const b = nodes.create({ label: "second", type: "daily", content: "another memory" }, await embeddings.embed("another memory"));
  repo.linkNodeToAllChunks(a.id, source.id);
  handle.sqlite
    .prepare(`INSERT INTO edges (space_id, source, target, relationship, weight) VALUES (?, ?, ?, 'supports', 1)`)
    .run(SPACE, a.id, b.id);
  return new GraphExportRepo(handle, SPACE).exportGraph();
}

describe("DATA-8: restore refuses a non-empty target", () => {
  it("second restore of the same export is refused and the graph is unchanged", async () => {
    const payload = await buildExport();

    const target = createDb(":memory:");
    try {
      const importer = new GraphExportRepo(target, SPACE);
      const first = importer.restoreGraph(JSON.parse(JSON.stringify(payload)) as GraphExport);
      expect(first.nodesRestored).toBe(2);
      expect(first.edgesRestored).toBe(1);
      expect(first.sourcesRestored).toBe(1);
      expect(count(target, "nodes")).toBe(2);
      expect(count(target, "edges")).toBe(1);
      expect(count(target, "sources")).toBe(1);

      // The double-click / retry case: same export, same space, again.
      expect(() => importer.restoreGraph(JSON.parse(JSON.stringify(payload)) as GraphExport)).toThrow(
        /not empty/,
      );
      // Nothing doubled, nothing added.
      expect(count(target, "nodes")).toBe(2);
      expect(count(target, "edges")).toBe(1);
      expect(count(target, "sources")).toBe(1);
    } finally {
      target.sqlite.close();
    }
  });

  it("restore into a space that already holds a node is refused even for a different export", async () => {
    const nodes = new NodesRepo(handle, SPACE);
    nodes.create({ label: "already here", type: "daily", content: "existing" }, await embeddings.embed("existing"));
    const payload: GraphExport = {
      exportedAt: new Date().toISOString(),
      spaceId: SPACE,
      nodes: [{ id: 7, label: "incoming", type: "daily", content: "incoming words", createdAt: new Date().toISOString() }],
      edges: [],
    };
    expect(() => new GraphExportRepo(handle, SPACE).restoreGraph(payload)).toThrow(/not empty/);
    expect(count(handle, "nodes")).toBe(1);
  });

  it("an export addressed to a different space is refused", () => {
    const payload: GraphExport = {
      version: 2,
      exportedAt: new Date().toISOString(),
      spaceId: "some-other-space",
      nodes: [{ id: 1, label: "foreign", type: "daily", content: "not yours", createdAt: new Date().toISOString() }],
      edges: [],
      sources: [],
    };
    expect(() => new GraphExportRepo(handle, SPACE).restoreGraph(payload)).toThrow(/different space/);
    expect(count(handle, "nodes")).toBe(0);
  });

  it("an unsupported payload version is refused", () => {
    const payload: GraphExport = {
      version: 99,
      exportedAt: new Date().toISOString(),
      spaceId: SPACE,
      nodes: [],
      edges: [],
    };
    expect(() => new GraphExportRepo(handle, SPACE).restoreGraph(payload)).toThrow(/unsupported export version/);
    expect(count(handle, "nodes")).toBe(0);
  });
});
