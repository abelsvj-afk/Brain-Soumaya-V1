import type { GraphEdge, RelationshipType } from "@brain/shared";
import type { DbHandle } from "../db/client.js";
import { edges, DEFAULT_SPACE, type EdgeRow } from "../db/schema.js";

/** Max edges returned per page by the cursor-paginated edge reads (D3). */
export const MAX_EDGES_PER_RESPONSE = 5000;

export interface EdgePage {
  edges: GraphEdge[];
  /** Last returned edge id, or null when the stream is complete. */
  nextCursor: number | null;
}

/**
 * Populate-path repair D3 (docs/repairs/galaxy-populate-render-stall.md):
 * database-safe id-set predicate evaluation. Binding every id as a separate
 * SQL parameter would exceed SQLite's bind-variable limit for large id sets,
 * so the id set is staged in a connection-scoped TEMP table filled via a
 * SINGLE bind:
 *   INSERT OR IGNORE INTO want_ids SELECT value FROM json_each(?)
 * (`OR IGNORE` makes duplicate ids safe — set semantics; JSON1 is compiled
 * into better-sqlite3's SQLite). The create/fill/query/drop sequence runs as
 * one synchronous block with NO `await` between steps (better-sqlite3 calls
 * are synchronous), so interleaved requests on a shared connection can never
 * observe another request's temp rows; the `finally` drop guarantees no
 * leakage even on error.
 */
function withWantIds<T>(sqlite: DbHandle["sqlite"], ids: number[], fn: () => T): T {
  sqlite.exec("CREATE TEMP TABLE want_ids (id INTEGER PRIMARY KEY)");
  try {
    sqlite
      .prepare("INSERT OR IGNORE INTO want_ids SELECT value FROM json_each(?)")
      .run(JSON.stringify(ids));
    return fn();
  } finally {
    sqlite.exec("DROP TABLE want_ids");
  }
}

export interface NewEdge {
  source: number;
  target: number;
  relationship: RelationshipType;
  weight?: number;
}

function toGraphEdge(row: EdgeRow): GraphEdge {
  return {
    id: row.id,
    source: row.source,
    target: row.target,
    relationship: row.relationship as RelationshipType,
    weight: row.weight,
    createdAt: row.createdAt,
  };
}

export class EdgesRepo {
  constructor(
    private readonly h: DbHandle,
    private readonly spaceId: string = DEFAULT_SPACE,
  ) {}

  create(input: NewEdge): GraphEdge {
    if (
      !Number.isSafeInteger(input.source) ||
      input.source <= 0 ||
      !Number.isSafeInteger(input.target) ||
      input.target <= 0
    ) {
      throw new Error("edge endpoints must be positive integer node IDs");
    }
    // The edge table's FKs only prove that endpoint IDs exist globally.
    // Enforce tenant ownership here so every repository caller gets the
    // same boundary, including future tools that accept model/user IDs.
    const endpointRows = this.h.sqlite
      .prepare(
        `SELECT id FROM nodes
         WHERE space_id = ? AND deleted_at IS NULL AND id IN (?, ?)`,
      )
      .all(this.spaceId, input.source, input.target) as { id: number }[];
    const ownedIds = new Set(endpointRows.map((row) => row.id));
    if (!ownedIds.has(input.source) || !ownedIds.has(input.target)) {
      throw new Error("edge endpoints must belong to the repository space");
    }

    const row = this.h.db
      .insert(edges)
      .values({
        spaceId: this.spaceId,
        source: input.source,
        target: input.target,
        relationship: input.relationship,
        weight: input.weight ?? 1,
      })
      .returning()
      .get();
    return toGraphEdge(row);
  }

  /** True if a valid same-space directed edge source -> target exists. */
  exists(source: number, target: number): boolean {
    const row = this.h.sqlite
      .prepare(
        `SELECT e.id FROM edges e
         JOIN nodes src ON src.id = e.source AND src.space_id = e.space_id AND src.deleted_at IS NULL
         JOIN nodes dst ON dst.id = e.target AND dst.space_id = e.space_id AND dst.deleted_at IS NULL
         WHERE e.space_id = ? AND e.source = ? AND e.target = ?`,
      )
      .get(this.spaceId, source, target);
    return row !== undefined;
  }

  /** All valid same-space edges. Malformed legacy endpoint rows are excluded. */
  all(): GraphEdge[] {
    const rows = this.h.sqlite
      .prepare(
        `SELECT e.id, e.source, e.target, e.relationship, e.weight, e.created_at AS createdAt
         FROM edges e
         JOIN nodes src ON src.id = e.source AND src.space_id = e.space_id AND src.deleted_at IS NULL
         JOIN nodes dst ON dst.id = e.target AND dst.space_id = e.space_id AND dst.deleted_at IS NULL
         WHERE e.space_id = ? ORDER BY e.id ASC`,
      )
      .all(this.spaceId) as {
      id: number;
      source: number;
      target: number;
      relationship: string;
      weight: number;
      createdAt: string;
    }[];
    return rows.map((row) => ({
      id: row.id,
      source: row.source,
      target: row.target,
      relationship: row.relationship as RelationshipType,
      weight: row.weight,
      createdAt: row.createdAt,
    }));
  }

  /** Edges where BOTH endpoints are in the given id set and this space. */
  within(ids: number[]): GraphEdge[] {
    if (ids.length === 0) return [];
    return withWantIds(this.h.sqlite, ids, () => {
      const rows = this.h.sqlite
        .prepare(
          `SELECT e.id, e.source, e.target, e.relationship, e.weight, e.created_at AS createdAt
           FROM edges e
           JOIN nodes src ON src.id = e.source AND src.space_id = e.space_id AND src.deleted_at IS NULL
           JOIN nodes dst ON dst.id = e.target AND dst.space_id = e.space_id AND dst.deleted_at IS NULL
           WHERE e.space_id = ?
             AND e.source IN (SELECT id FROM want_ids)
             AND e.target IN (SELECT id FROM want_ids)
           ORDER BY e.id ASC`,
        )
        .all(this.spaceId) as {
        id: number;
        source: number;
        target: number;
        relationship: string;
        weight: number;
        createdAt: string;
      }[];
      return rows.map((row) => ({
        id: row.id,
        source: row.source,
        target: row.target,
        relationship: row.relationship as RelationshipType,
        weight: row.weight,
        createdAt: row.createdAt,
      }));
    });
  }

  /**
   * D3: id-ordered cursor page over space-scoped edges with BOTH endpoints in
   * the id set. Temp-table backed so arbitrarily large id sets never hit the
   * bind-variable limit. Backs `overview()`'s internal edge fetch.
   */
  withinIdsPaged(ids: number[], cursor: number | null): EdgePage {
    if (ids.length === 0) return { edges: [], nextCursor: null };
    return withWantIds(this.h.sqlite, ids, () =>
      this.edgePage(
        cursor,
        "AND e.source IN (SELECT id FROM want_ids) AND e.target IN (SELECT id FROM want_ids)",
      ),
    );
  }

  /**
   * D3: id-ordered cursor page over space-scoped edges INCIDENT TO any id in
   * the set (`source IN (…)` OR `target IN (…)`). Temp-table backed. Backs
   * `POST /api/graph/edges`. Edge ids are monotonic (AUTOINCREMENT, never
   * reused), so a `id > :cursor` stream to a null cursor returns every edge
   * satisfying the predicate present at the final page's read instant —
   * concurrent writes are caught by the stream itself.
   */
  incidentToIdsPaged(ids: number[], cursor: number | null): EdgePage {
    if (ids.length === 0) return { edges: [], nextCursor: null };
    return withWantIds(this.h.sqlite, ids, () =>
      this.edgePage(
        cursor,
        "AND (e.source IN (SELECT id FROM want_ids) OR e.target IN (SELECT id FROM want_ids))",
      ),
    );
  }

  /** One id-ordered page; fetches one extra row to determine `nextCursor`. */
  private edgePage(cursor: number | null, predicate: string): EdgePage {
    const startId = cursor ?? 0;
    const rows = this.h.sqlite
      .prepare(
        `SELECT e.id AS id, e.source AS source, e.target AS target,
                e.relationship AS relationship, e.weight AS weight,
                e.created_at AS createdAt
         FROM edges e
         JOIN nodes src ON src.id = e.source AND src.space_id = e.space_id AND src.deleted_at IS NULL
         JOIN nodes dst ON dst.id = e.target AND dst.space_id = e.space_id AND dst.deleted_at IS NULL
         WHERE e.space_id = ? AND e.id > ? ${predicate}
         ORDER BY e.id ASC
         LIMIT ${MAX_EDGES_PER_RESPONSE + 1}`,
      )
      .all(this.spaceId, startId) as {
      id: number;
      source: number;
      target: number;
      relationship: string;
      weight: number;
      createdAt: string;
    }[];
    let nextCursor: number | null = null;
    let page = rows;
    if (rows.length > MAX_EDGES_PER_RESPONSE) {
      page = rows.slice(0, MAX_EDGES_PER_RESPONSE);
      nextCursor = page.at(-1)?.id ?? null;
    }
    return {
      edges: page.map((r) => ({
        id: r.id,
        source: r.source,
        target: r.target,
        relationship: r.relationship as RelationshipType,
        weight: r.weight,
        createdAt: r.createdAt,
      })),
      nextCursor,
    };
  }
}
