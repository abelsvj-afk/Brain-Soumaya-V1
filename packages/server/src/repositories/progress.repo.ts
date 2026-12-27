import type { DbHandle } from "../db/client.js";
import { DEFAULT_SPACE } from "../db/schema.js";

/**
 * CONT-9: the server record backing the client's achievement/Codex progress
 * counters (`stat.*`), the earned-achievement set, and the seen memory types.
 *
 * Until now those lived ONLY in one device's localStorage, so progress made
 * on the phone was invisible on desktop and a site-data clear wiped it.
 * localStorage remains the client's synchronous render cache; this record is
 * the durable per-space copy both sides merge against.
 *
 * Merge rule (counters only ever grow, achievements are only ever earned):
 *  - counters: per-key MAX — neither device's progress can lower the other;
 *  - earned: union — an id earned anywhere stays earned; a known unlock
 *    timestamp wins over an unknown (`null`) one, and the FIRST known
 *    timestamp wins over a later one (an unlock time is never rewritten);
 *  - typesSeen: union.
 */
export interface ProgressSnapshot {
  counters: Record<string, number>;
  earned: Record<string, string | null>;
  typesSeen: string[];
}

export const EMPTY_PROGRESS: ProgressSnapshot = { counters: {}, earned: {}, typesSeen: [] };

/** Pure merge of two snapshots under the CONT-9 rule above. */
export function mergeProgress(a: ProgressSnapshot, b: ProgressSnapshot): ProgressSnapshot {
  const counters: Record<string, number> = { ...a.counters };
  for (const [k, v] of Object.entries(b.counters)) {
    if (typeof v === "number" && Number.isFinite(v)) {
      counters[k] = Math.max(counters[k] ?? 0, v);
    }
  }
  const earned: Record<string, string | null> = { ...a.earned };
  for (const [id, at] of Object.entries(b.earned)) {
    if (!(id in earned)) earned[id] = at ?? null;
    else if (earned[id] === null && at) earned[id] = at;
  }
  const typesSeen = [...new Set([...a.typesSeen, ...b.typesSeen])];
  return { counters, earned, typesSeen };
}

/** Defensive parse of an untrusted snapshot (route body or stored JSON). */
export function sanitizeProgress(v: unknown): ProgressSnapshot {
  const out: ProgressSnapshot = { counters: {}, earned: {}, typesSeen: [] };
  if (!v || typeof v !== "object") return out;
  const o = v as Record<string, unknown>;
  if (o.counters && typeof o.counters === "object") {
    for (const [k, val] of Object.entries(o.counters as Record<string, unknown>)) {
      if (typeof val === "number" && Number.isFinite(val) && val >= 0) out.counters[k] = Math.floor(val);
    }
  }
  if (o.earned && typeof o.earned === "object") {
    for (const [id, at] of Object.entries(o.earned as Record<string, unknown>)) {
      out.earned[id] = typeof at === "string" ? at : null;
    }
  }
  if (Array.isArray(o.typesSeen)) {
    out.typesSeen = o.typesSeen.filter((t): t is string => typeof t === "string");
  }
  return out;
}

export class ProgressRepo {
  constructor(private handle: DbHandle, private spaceId: string = DEFAULT_SPACE) {}

  get(): ProgressSnapshot {
    const row = this.handle.sqlite
      .prepare(`SELECT counters, earned, types_seen FROM space_progress WHERE space_id = ?`)
      .get(this.spaceId) as { counters: string; earned: string; types_seen: string } | undefined;
    if (!row) return { counters: {}, earned: {}, typesSeen: [] };
    try {
      return sanitizeProgress({
        counters: JSON.parse(row.counters),
        earned: JSON.parse(row.earned),
        typesSeen: JSON.parse(row.types_seen),
      });
    } catch {
      return { counters: {}, earned: {}, typesSeen: [] };
    }
  }

  /**
   * Merge an incoming snapshot into the stored one (CONT-9 rule) and return
   * the merged result — the caller writes the result back to its cache, so a
   * device learns about progress made on other devices on every sync.
   */
  merge(incoming: ProgressSnapshot): ProgressSnapshot {
    const merged = mergeProgress(this.get(), sanitizeProgress(incoming));
    this.handle.sqlite
      .prepare(
        `INSERT INTO space_progress (space_id, counters, earned, types_seen, updated_at)
         VALUES (?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
         ON CONFLICT(space_id) DO UPDATE SET
           counters = excluded.counters, earned = excluded.earned,
           types_seen = excluded.types_seen, updated_at = excluded.updated_at`,
      )
      .run(this.spaceId, JSON.stringify(merged.counters), JSON.stringify(merged.earned), JSON.stringify(merged.typesSeen));
    return merged;
  }
}
