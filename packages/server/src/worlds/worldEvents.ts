/**
 * World events (Slice 1): the server-authoritative world history.
 *
 * Producers do not invent events: the one producer in this slice OBSERVES
 * the current activity slot through the shared deterministic derivation
 * (`happeningFor` in @brain/shared) and records what it finds. There is no
 * scheduler and no stored timetable — anything parallel would contradict
 * what's on screen. Downtime is a gap (King's decision, 2026-12-28): only
 * slots a live tick actually observes get recorded; nothing is backfilled
 * or caught up after the fact.
 *
 * The store is append-only: this module exposes inserts and reads, never
 * an update or a delete. A correction is a new event, never a rewrite.
 * Every record carries its deterministic key (world + slot + participants
 * + kind) under a UNIQUE index with insert-or-ignore semantics, so a
 * restart re-observing the same slot can never write the same event twice.
 *
 * Payloads hold world facts only (who, where, what form) — nothing drawn
 * from anyone's memories ever enters the shared history. The derivation
 * itself is brain-independent (amendment #2): it reads no society or
 * memory state, so every brain's tick derives the identical event for
 * the same slot — the history really is shared.
 */
import {
  HAPPENING_SLOT_MS,
  NPC_CAST,
  NPC_NEVER_WORLDS,
  happeningFor,
  type Happening,
} from "@brain/shared";
import type { DbHandle } from "../db/client.js";

/** Worlds any cast member can be present in — the worlds worth observing. */
export const CAST_WORLDS: readonly string[] = [
  ...new Set(NPC_CAST.flatMap((c) => [c.home, ...c.roams]).filter((w) => !NPC_NEVER_WORLDS.includes(w))),
].sort();

export interface WorldEvent {
  id: number;
  kind: string;
  placeId: string | null;
  world: string | null;
  actors: string[];
  payload: Record<string, unknown>;
  /** World-time the event belongs to (its slot start), epoch ms. */
  atMs: number;
  createdAt: string;
}

interface EventRow {
  id: number;
  kind: string;
  place_id: string | null;
  world: string | null;
  actors: string;
  payload: string;
  at_ms: number;
  created_at: string;
}

const parseRow = (r: EventRow): WorldEvent => ({
  id: r.id,
  kind: r.kind,
  placeId: r.place_id,
  world: r.world,
  actors: JSON.parse(r.actors) as string[],
  payload: JSON.parse(r.payload) as Record<string, unknown>,
  atMs: r.at_ms,
  createdAt: r.created_at,
});

/** Record a derived happening. Returns true when a row was actually
 * written (false when this exact event was already recorded). */
export function recordHappening(handle: DbHandle, spaceId: string, h: Happening): boolean {
  const res = handle.sqlite
    .prepare(
      `INSERT OR IGNORE INTO world_events (space_id, kind, place_id, world, actors, payload, at_ms, dedupe_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(spaceId, h.kind, h.placeId, h.world, JSON.stringify(h.actors), JSON.stringify({ form: h.form }), h.slotStartMs, h.key);
  return res.changes > 0;
}

export interface EventFilter {
  placeId?: string;
  world?: string;
  actor?: string;
  kind?: string;
  sinceMs?: number;
  untilMs?: number;
  limit?: number;
}

export function listEvents(handle: DbHandle, spaceId: string, f: EventFilter): WorldEvent[] {
  const where: string[] = ["space_id = ?"];
  const args: unknown[] = [spaceId];
  if (f.placeId) {
    where.push("place_id = ?");
    args.push(f.placeId);
  }
  if (f.world) {
    where.push("world = ?");
    args.push(f.world);
  }
  if (f.kind) {
    where.push("kind = ?");
    args.push(f.kind);
  }
  if (f.sinceMs != null) {
    where.push("at_ms >= ?");
    args.push(f.sinceMs);
  }
  if (f.untilMs != null) {
    where.push("at_ms < ?");
    args.push(f.untilMs);
  }
  const limit = Math.min(Math.max(Math.floor(f.limit ?? 100) || 100, 1), 500);
  const rows = handle.sqlite
    .prepare(`SELECT * FROM world_events WHERE ${where.join(" AND ")} ORDER BY at_ms DESC, id DESC LIMIT ?`)
    .all(...args, limit) as EventRow[];
  const events = rows.map(parseRow);
  // Actor matching is done on the parsed rows: actor ids are few and the
  // page is already bounded, so no JSON1 dependency is needed.
  return f.actor ? events.filter((e) => e.actors.includes(f.actor!)) : events;
}

/** Meetings recorded for the slot containing `nowMs` — the Who's-here feed. */
export function meetingsInProgress(handle: DbHandle, spaceId: string, nowMs: number): WorldEvent[] {
  const slotStart = Math.floor(nowMs / HAPPENING_SLOT_MS) * HAPPENING_SLOT_MS;
  const rows = handle.sqlite
    .prepare(
      `SELECT * FROM world_events WHERE space_id = ? AND kind = 'meeting' AND at_ms = ? ORDER BY id ASC`,
    )
    .all(spaceId, slotStart) as EventRow[];
  return rows.map(parseRow);
}

/** Worlds this brain has actually been to: destinations of arrived journeys. */
export function visitedWorlds(handle: DbHandle, spaceId: string): string[] {
  const rows = handle.sqlite
    .prepare(`SELECT DISTINCT destination FROM travel_journeys WHERE space_id = ? AND state = 'arrived'`)
    .all(spaceId) as { destination: string }[];
  return rows.map((r) => r.destination);
}

/**
 * One observation pass for one brain: derive the CURRENT slot's happening
 * in every cast world and record what exists. Called from the autonomy
 * loop (free, deterministic, no model calls). Returns how many events
 * were newly recorded.
 */
export function runWorldEventsTick(handle: DbHandle, spaceId: string, nowMs: number): number {
  const slotStart = Math.floor(nowMs / HAPPENING_SLOT_MS) * HAPPENING_SLOT_MS;
  let recorded = 0;
  for (const world of CAST_WORLDS) {
    const h = happeningFor(world, slotStart);
    if (h && recordHappening(handle, spaceId, h)) recorded++;
  }
  return recorded;
}
