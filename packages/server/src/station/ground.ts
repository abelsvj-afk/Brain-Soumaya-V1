/**
 * Faction ground (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §4). An append-only record: this module only ever
 * INSERTs into `faction_ground` and never updates or deletes a row (a test reads this file to hold that). Totals are plain sums
 * of every row, so ground never drops while you are away and never moves from what you wrote — only from what you chose to do.
 *
 * The Society panel, the Chronicle and the Sunday recap all read through `groundTotals` / `groundBetween` / `groundChronicle`,
 * so they can never disagree.
 */
import {
  FACTIONS,
  GROUND_DEED,
  SMALL_LIVES,
  groundChronicleLine,
  type FactionGround,
  type FactionId,
  type FavourKind,
  type GroundSource,
} from "@brain/shared";
import type { DbHandle } from "../db/client.js";

const FACTION_IDS = new Set<string>(FACTIONS.map((f) => f.id));
const LIFE = new Map(SMALL_LIVES.map((v) => [v.id, v]));
const WEEK_MS = 7 * 86_400_000;

/** Add one piece of ground. Idempotent on (source, ref): a retried favour can never count twice. Returns true if it was new. */
export function recordGround(h: DbHandle, spaceId: string, factionId: FactionId, source: GroundSource, ref: string, nowMs = Date.now(), amount = 1): boolean {
  if (!FACTION_IDS.has(factionId) || amount <= 0) return false;
  const r = h.sqlite
    .prepare(`INSERT OR IGNORE INTO faction_ground (space_id, faction, source, ref, amount, at) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(spaceId, factionId, source, ref, Math.round(amount), new Date(nowMs).toISOString());
  return r.changes > 0;
}

/**
 * Favours kept before this record existed (slice 3b shipped a day earlier) are carried in once, dated when they were kept, so
 * the record starts true. INSERT OR IGNORE makes it safe to run on every read.
 */
function carryKeptFavours(h: DbHandle, spaceId: string): void {
  try {
    h.sqlite
      .prepare(
        `INSERT OR IGNORE INTO faction_ground (space_id, faction, source, ref, amount, at)
         SELECT space_id, faction, 'favour', CAST(id AS TEXT), 1, COALESCE(kept_at, met_at, arrived_at)
         FROM station_visitors WHERE space_id = ? AND state = 'kept'`,
      )
      .run(spaceId);
  } catch {
    /* station_visitors missing on a very old volume: nothing to carry */
  }
}

/** Every faction, canon order, with its ground ever and in the last seven days. */
export function groundTotals(h: DbHandle, spaceId: string, nowMs = Date.now()): FactionGround[] {
  carryKeptFavours(h, spaceId);
  const since = new Date(nowMs - WEEK_MS).toISOString();
  const rows = h.sqlite
    .prepare(
      `SELECT faction, SUM(amount) AS times, SUM(CASE WHEN at >= ? THEN amount ELSE 0 END) AS week, MAX(at) AS last
       FROM faction_ground WHERE space_id = ? GROUP BY faction`,
    )
    .all(since, spaceId) as { faction: string; times: number; week: number; last: string | null }[];
  const by = new Map(rows.map((r) => [r.faction, r]));
  return FACTIONS.map((f) => {
    const r = by.get(f.id);
    return { faction: f.id, times: r?.times ?? 0, thisWeek: r?.week ?? 0, lastAt: r?.last ?? null };
  });
}

/** Ground gained in [fromMs, toMs), per faction (canon order, zeros left out) — the Sunday recap's week. */
export function groundBetween(h: DbHandle, spaceId: string, fromMs: number, toMs: number): { faction: FactionId; times: number }[] {
  carryKeptFavours(h, spaceId);
  const rows = h.sqlite
    .prepare(`SELECT faction, SUM(amount) AS times FROM faction_ground WHERE space_id = ? AND at >= ? AND at < ? GROUP BY faction`)
    .all(spaceId, new Date(fromMs).toISOString(), new Date(toMs).toISOString()) as { faction: string; times: number }[];
  const by = new Map(rows.map((r) => [r.faction, r.times]));
  return FACTIONS.filter((f) => (by.get(f.id) ?? 0) > 0).map((f) => ({ faction: f.id, times: by.get(f.id)! }));
}

export interface GroundChronicleEntry {
  id: number;
  faction: FactionId;
  /** The visitor's name and title, e.g. "Brisa, the net-mender". */
  who: string;
  line: string;
  cause: string;
  at: string;
}

/** The newest pieces of ground as Chronicle lines, newest first. */
export function groundChronicle(h: DbHandle, spaceId: string, limit = 30): GroundChronicleEntry[] {
  carryKeptFavours(h, spaceId);
  const rows = h.sqlite
    .prepare(
      `SELECT g.id, g.faction, g.at, v.visitor, v.favour FROM faction_ground g
       LEFT JOIN station_visitors v ON g.source = 'favour' AND v.space_id = g.space_id AND CAST(v.id AS TEXT) = g.ref
       WHERE g.space_id = ? ORDER BY g.at DESC, g.id DESC LIMIT ?`,
    )
    .all(spaceId, Math.min(100, Math.max(1, limit))) as { id: number; faction: FactionId; at: string; visitor: string | null; favour: string | null }[];
  return rows.map((r) => {
    const life = r.visitor ? LIFE.get(r.visitor) : undefined;
    const deed = r.favour && r.favour in GROUND_DEED ? GROUND_DEED[r.favour as FavourKind] : "You did what they asked.";
    return {
      id: r.id,
      faction: r.faction,
      who: life ? `${life.name}, ${life.title}` : "A visitor",
      line: groundChronicleLine(r.faction),
      cause: deed,
      at: r.at,
    };
  });
}
