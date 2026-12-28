import type { DbHandle } from "../db/client.js";
import { DEFAULT_SPACE } from "../db/schema.js";
import type { KnowsYouEntry, KnowsYouKind } from "@brain/shared";

/**
 * What NPCs know about one brain (docs/specs/npc-mind-foundation-2026-12-28.md): the only stored part of an NPC's mind.
 * Ids and day keys only — never memory, chat or Book text. Insert-or-ignore on the primary key, so a retried or doubled
 * report writes nothing twice.
 */
export class NpcKnowsYouRepo {
  constructor(
    private h: DbHandle,
    private spaceId: string = DEFAULT_SPACE,
  ) {}

  /** Records a fact; returns true only when it was new. */
  record(npcId: string, kind: KnowsYouKind, key: string, nowMs: number): boolean {
    const res = this.h.sqlite
      .prepare(
        `INSERT OR IGNORE INTO npc_knows_you (space_id, npc_id, kind, fact_key, created_at) VALUES (?, ?, ?, ?, ?)`,
      )
      .run(this.spaceId, npcId, kind, key, new Date(nowMs).toISOString());
    return res.changes > 0;
  }

  /** Newest first. */
  of(npcId: string, limit: number): KnowsYouEntry[] {
    const rows = this.h.sqlite
      .prepare(
        `SELECT kind, fact_key, created_at FROM npc_knows_you WHERE space_id = ? AND npc_id = ?
         ORDER BY created_at DESC, fact_key DESC LIMIT ?`,
      )
      .all(this.spaceId, npcId, limit) as { kind: KnowsYouKind; fact_key: string; created_at: string }[];
    return rows.map((r) => ({ kind: r.kind, key: r.fact_key, createdAt: r.created_at }));
  }
}
