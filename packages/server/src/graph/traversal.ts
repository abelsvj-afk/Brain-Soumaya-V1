import type { RawDb } from "../db/vec.js";

/**
 * Multi-hop graph traversal via recursive CTEs. Traversal is explicitly
 * tenant-scoped: both endpoints of every traversed edge must belong to the
 * requested space, and the starting node must be live in that space.
 * Both variants track depth and a comma-delimited path for cycle detection.
 */

export interface HopResult {
  nodeId: number;
  depth: number;
  /** e.g. ",1,4,9," — the lineage from the start node to this node. */
  path: string;
}

/**
 * Undirected traversal: follows valid same-space edges in both directions.
 */
export function multiHopNeighbors(db: RawDb, spaceId: string, startId: number, maxDepth: number): HopResult[] {
  return db
    .prepare(
      `WITH RECURSIVE
       valid_edges(frm, nbr) AS (
         SELECT e.source, e.target
         FROM edges e
         JOIN nodes src ON src.id = e.source AND src.space_id = e.space_id
         JOIN nodes dst ON dst.id = e.target AND dst.space_id = e.space_id
         WHERE e.space_id = :spaceId
         UNION ALL
         SELECT e.target, e.source
         FROM edges e
         JOIN nodes src ON src.id = e.source AND src.space_id = e.space_id
         JOIN nodes dst ON dst.id = e.target AND dst.space_id = e.space_id
         WHERE e.space_id = :spaceId
       ),
       walk(node_id, depth, path) AS (
         SELECT n.id, 0, ',' || CAST(n.id AS TEXT) || ','
         FROM nodes n
         WHERE n.id = :start AND n.space_id = :spaceId
           AND n.deleted_at IS NULL
         UNION ALL
         SELECT e.nbr, w.depth + 1, w.path || e.nbr || ','
         FROM walk w
         JOIN valid_edges e ON e.frm = w.node_id
         WHERE w.depth < :maxDepth
           AND w.path NOT LIKE '%,' || e.nbr || ',%'
       )
       SELECT node_id AS nodeId, depth, path FROM walk WHERE depth > 0
       ORDER BY depth, nodeId`,
    )
    .all({ spaceId, start: startId, maxDepth }) as HopResult[];
}

/**
 * Directed traversal: follows valid same-space source -> target edges only.
 */
export function multiHopDirected(db: RawDb, spaceId: string, startId: number, maxDepth: number): HopResult[] {
  return db
    .prepare(
      `WITH RECURSIVE
       valid_edges(source, target) AS (
         SELECT e.source, e.target
         FROM edges e
         JOIN nodes src ON src.id = e.source AND src.space_id = e.space_id
         JOIN nodes dst ON dst.id = e.target AND dst.space_id = e.space_id
         WHERE e.space_id = :spaceId
       ),
       walk(node_id, depth, path) AS (
         SELECT n.id, 0, ',' || CAST(n.id AS TEXT) || ','
         FROM nodes n
         WHERE n.id = :start AND n.space_id = :spaceId
           AND n.deleted_at IS NULL
         UNION ALL
         SELECT e.target, w.depth + 1, w.path || e.target || ','
         FROM walk w
         JOIN valid_edges e ON e.source = w.node_id
         WHERE w.depth < :maxDepth
           AND w.path NOT LIKE '%,' || e.target || ',%'
       )
       SELECT node_id AS nodeId, depth, path FROM walk WHERE depth > 0
       ORDER BY depth, nodeId`,
    )
    .all({ spaceId, start: startId, maxDepth }) as HopResult[];
}
