/**
 * Soumaya's scout: while the user is away she goes out from the ship to a
 * world they have already been to, for a stated reason, and comes back.
 * Spec: docs/specs/soumaya-scout-travel-witness-2026-12-28.md.
 *
 * Everything is timestamps, so a restart or a missed tick just catches up.
 * She writes only scout_state and scout_trips: never the user's Fuel,
 * travel ledger, relics, Book or memories. No model is called.
 */
import { randomUUID } from "node:crypto";
import {
  ACTIVITY_SLOT_MS,
  STORY_ROADS,
  scoutTravelMs,
  warpCost,
  worldLife,
  type ScoutSighting,
  type ScoutTrip,
  type ScoutView,
} from "@brain/shared";
import { computeSociety } from "../society/society.js";
import type { DbHandle } from "../db/client.js";
import { TravelRepo, TravelError, HOME_WORLD } from "../repositories/travel.repo.js";
import { worldName } from "../worlds/awareness.js";

/** No sign of the open app for this long means the user is away. */
export const AWAY_AFTER_MS = 15 * 60_000;
export const STAY_MS = 60 * 60_000;
export const REST_MS = 30 * 60_000;
/** A reason is not used again until this long after a trip taken for it. */
export const REASON_RESTS_MS = 7 * 24 * 60 * 60_000;
export const RESERVE_MAX = 30;
export const RESERVE_PER_HOUR = 1;
/** Sightings older than this are dropped. */
export const LOG_KEPT_MS = 90 * 24 * 60 * 60_000;

interface StateRow {
  stopped: number;
  reserve: number;
  reserve_at: string;
  seen_at: string | null;
}

interface TripRow {
  id: string;
  destination: string;
  reason_key: string;
  reason: string;
  kind: "warp" | "drift";
  departed_at: string;
  arrives_at: string;
  leaves_at: string;
  ended_at: string | null;
  outcome: "completed" | "recalled" | null;
}

export interface Purpose {
  key: string;
  destination: string;
  reason: string;
}

const iso = (ms: number): string => new Date(ms).toISOString();

function state(h: DbHandle, spaceId: string, nowMs: number): StateRow {
  h.sqlite
    .prepare(`INSERT OR IGNORE INTO scout_state (space_id, reserve, reserve_at) VALUES (?, ?, ?)`)
    .run(spaceId, RESERVE_MAX, iso(nowMs));
  return h.sqlite
    .prepare(`SELECT stopped, reserve, reserve_at, seen_at FROM scout_state WHERE space_id = ?`)
    .get(spaceId) as StateRow;
}

function openTrip(h: DbHandle, spaceId: string): TripRow | undefined {
  return h.sqlite
    .prepare(`SELECT * FROM scout_trips WHERE space_id = ? AND ended_at IS NULL`)
    .get(spaceId) as TripRow | undefined;
}

/** Worlds the user has arrived in and whose gates are open to them today. */
export function visitedOpenWorlds(h: DbHandle, spaceId: string): string[] {
  const travel = new TravelRepo(h, spaceId);
  const rows = h.sqlite
    .prepare(`SELECT DISTINCT destination AS d FROM travel_journeys WHERE space_id = ? AND state = 'arrived' ORDER BY d`)
    .all(spaceId) as { d: string }[];
  return rows
    .map((r) => r.d)
    .filter((world) => {
      if (world === HOME_WORLD) return false;
      try {
        // Eternity's chain is walked leg by leg, and she goes out from the ship: not yet.
        travel.assertGatesOpen(world, () => false);
        return true;
      } catch (err) {
        if (err instanceof TravelError) return false;
        throw err;
      }
    });
}

/** Where she could go now and why, best first. Empty means she stays. */
export function purposes(h: DbHandle, spaceId: string, nowMs: number): Purpose[] {
  const visited = new Set(visitedOpenWorlds(h, spaceId));
  if (visited.size === 0) return [];
  const used = new Set(
    (h.sqlite
      .prepare(`SELECT reason_key AS k FROM scout_trips WHERE space_id = ? AND departed_at > ?`)
      .all(spaceId, iso(nowMs - REASON_RESTS_MS)) as { k: string }[]).map((r) => r.k),
  );
  const out: Purpose[] = [];

  // A road the user has taken and not finished.
  const taken = h.sqlite
    .prepare(`SELECT road_id AS id FROM story_roads WHERE space_id = ? AND state = 'taken' ORDER BY updated_at`)
    .all(spaceId) as { id: string }[];
  for (const { id } of taken) {
    const road = STORY_ROADS.find((r) => r.id === id);
    if (road && visited.has(road.world)) {
      out.push({ key: `road:${id}`, destination: road.world, reason: `“${road.title}” is still unfinished.` });
    }
  }

  // A question left open: somewhere quiet to think. She claims no answer.
  const open = h.sqlite
    .prepare(`SELECT MIN(id) AS id FROM inquiries WHERE space_id = ? AND status = 'open'`)
    .get(spaceId) as { id: number | null };
  const quiet = ["quiet-archive", "deep-past", "people"].find((w) => visited.has(w));
  if (open.id !== null && quiet) {
    out.push({
      key: `question:${open.id}`,
      destination: quiet,
      reason: "You left a question open. She went somewhere quiet to think about it.",
    });
  }

  // Otherwise the world she has been away from longest.
  const last = new Map(
    (h.sqlite
      .prepare(`SELECT destination AS d, MAX(departed_at) AS at FROM scout_trips WHERE space_id = ? GROUP BY destination`)
      .all(spaceId) as { d: string; at: string }[]).map((r) => [r.d, r.at]),
  );
  for (const world of [...visited].sort((a, b) => (last.get(a) ?? "").localeCompare(last.get(b) ?? "") || a.localeCompare(b))) {
    out.push({
      key: `world:${world}`,
      destination: world,
      reason: last.has(world) ? `It has been a while since she looked in on ${worldName(world)}.` : `She has never scouted ${worldName(world)}.`,
    });
  }
  return out.filter((p) => !used.has(p.key));
}

function endTrip(h: DbHandle, spaceId: string, id: string, atMs: number, outcome: "completed" | "recalled"): void {
  h.sqlite
    .prepare(`UPDATE scout_trips SET ended_at = ?, outcome = ? WHERE id = ? AND space_id = ? AND ended_at IS NULL`)
    .run(iso(atMs), outcome, id, spaceId);
}

/**
 * Record who is in a world this half hour and what they are doing: the same
 * calculation the world itself shows, read only. Nothing is claimed, ticked
 * or unlocked, and a moment nobody was there for is never filled in later.
 */
function witness(h: DbHandle, spaceId: string, source: "scout" | "together", tripId: string, world: string, nowMs: number): void {
  const slot = Math.floor(nowMs / ACTIVITY_SLOT_MS);
  const present = worldLife(world, nowMs, computeSociety(h, spaceId, nowMs).society);
  const add = h.sqlite.prepare(
    `INSERT OR IGNORE INTO scout_log (space_id, source, trip_id, world, npc_id, slot, line, seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const p of present) {
    add.run(spaceId, source, tripId, world, p.member.id, slot, `${p.member.name} was ${p.doing.caption}.`, iso(nowMs));
  }
  // An empty world is worth one honest line per trip.
  if (present.length === 0 && source === "scout") {
    const had = h.sqlite.prepare(`SELECT 1 FROM scout_log WHERE space_id = ? AND trip_id = ?`).get(spaceId, tripId);
    if (!had) add.run(spaceId, source, tripId, world, "", slot, "No one was there.", iso(nowMs));
  }
  h.sqlite.prepare(`DELETE FROM scout_log WHERE space_id = ? AND seen_at < ?`).run(spaceId, iso(nowMs - LOG_KEPT_MS));
}

/** The app says this world is on screen: she was aboard, so she saw it too. */
export function witnessTogether(h: DbHandle, spaceId: string, world: string, nowMs: number = Date.now()): boolean {
  // Only the world the ledger agrees the ship is in.
  if (world === HOME_WORLD || new TravelRepo(h, spaceId).currentWorld(nowMs) !== world) return false;
  witness(h, spaceId, "together", "", world, nowMs);
  return true;
}

/** The last background check per brain, since this server started. */
const checks = new Map<string, { at: string; failed: boolean }>();

/** The background loop's step for one brain: a failure is logged and remembered, never thrown. */
export function checkScout(h: DbHandle, spaceId: string, nowMs: number = Date.now()): void {
  try {
    tickScout(h, spaceId, nowMs);
    checks.set(spaceId, { at: iso(nowMs), failed: false });
  } catch (err) {
    console.error("[scout] tick failed for one brain:", err);
    checks.set(spaceId, { at: iso(nowMs), failed: true });
  }
}

/** One step for one brain: bring her home when the trip is over, or send her out. */
export function tickScout(h: DbHandle, spaceId: string, nowMs: number = Date.now()): void {
  h.sqlite
    .transaction(() => {
      const s = state(h, spaceId, nowMs);
      const trip = openTrip(h, spaceId);
      if (trip) {
        const due = Date.parse(trip.leaves_at);
        if (nowMs >= due) endTrip(h, spaceId, trip.id, due, "completed");
        else if (nowMs >= Date.parse(trip.arrives_at)) witness(h, spaceId, "scout", trip.id, trip.destination, nowMs);
        return;
      }
      // Never opened the app since this shipped, stopped, or still here: stay.
      if (s.stopped || !s.seen_at || nowMs - Date.parse(s.seen_at) < AWAY_AFTER_MS) return;
      const lastEnd = h.sqlite
        .prepare(`SELECT MAX(ended_at) AS at FROM scout_trips WHERE space_id = ?`)
        .get(spaceId) as { at: string | null };
      if (lastEnd.at && nowMs - Date.parse(lastEnd.at) < REST_MS) return;
      const next = purposes(h, spaceId, nowMs)[0];
      if (!next) return;
      const reserve = Math.min(
        RESERVE_MAX,
        s.reserve + (Math.max(0, nowMs - Date.parse(s.reserve_at)) / 3_600_000) * RESERVE_PER_HOUR,
      );
      const price = warpCost(HOME_WORLD, next.destination);
      const kind = reserve >= price ? "warp" : "drift";
      const cost = kind === "warp" ? price : 0;
      // "drift" here means tired: her reserve could not pay, so she goes at half pace.
      const arrives = nowMs + scoutTravelMs(next.destination, kind === "drift");
      h.sqlite
        .prepare(
          `INSERT INTO scout_trips (id, space_id, destination, reason_key, reason, kind, cost, departed_at, arrives_at, leaves_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(randomUUID(), spaceId, next.destination, next.key, next.reason, kind, cost, iso(nowMs), iso(arrives), iso(arrives + STAY_MS));
      h.sqlite
        .prepare(`UPDATE scout_state SET reserve = ?, reserve_at = ? WHERE space_id = ?`)
        .run(reserve - cost, iso(nowMs), spaceId);
    })
    .immediate();
}

function sawOn(h: DbHandle, spaceId: string, tripId: string): string[] {
  return (h.sqlite
    .prepare(`SELECT line FROM scout_log WHERE space_id = ? AND trip_id = ? GROUP BY line ORDER BY MIN(seen_at), npc_id LIMIT 12`)
    .all(spaceId, tripId) as { line: string }[]).map((r) => r.line);
}

function together(h: DbHandle, spaceId: string): ScoutSighting[] {
  return (h.sqlite
    .prepare(`SELECT world, line, seen_at FROM scout_log WHERE space_id = ? AND source = 'together' ORDER BY seen_at DESC, npc_id LIMIT 8`)
    .all(spaceId) as { world: string; line: string; seen_at: string }[]).map((r) => ({
    worldName: worldName(r.world),
    line: r.line,
    seenAt: r.seen_at,
  }));
}

function view(t: TripRow, nowMs: number, saw: string[]): ScoutTrip {
  const left = Date.parse(t.departed_at);
  const progress = Math.min(1, Math.max(0, (Date.parse(t.ended_at ?? iso(nowMs)) - left) / (Date.parse(t.arrives_at) - left)));
  return {
    destination: t.destination,
    destinationName: worldName(t.destination),
    reason: t.reason,
    departedAt: t.departed_at,
    endedAt: t.ended_at,
    // Did she get there before the trip ended?
    reached: progress >= 1,
    progress,
    saw,
  };
}

export function scoutView(h: DbHandle, spaceId: string, nowMs: number = Date.now()): ScoutView {
  const s = state(h, spaceId, nowMs);
  const trips = h.sqlite
    .prepare(`SELECT * FROM scout_trips WHERE space_id = ? ORDER BY departed_at DESC LIMIT 10`)
    .all(spaceId) as TripRow[];
  return {
    stopped: s.stopped === 1,
    hasSomewhereToGo: visitedOpenWorlds(h, spaceId).length > 0,
    out: trips[0] && !trips[0].ended_at ? view(trips[0], nowMs, sawOn(h, spaceId, trips[0].id)) : null,
    trips: trips.filter((t) => t.ended_at).map((t) => view(t, nowMs, sawOn(h, spaceId, t.id))),
    together: together(h, spaceId),
    lastCheck: checks.get(spaceId) ?? null,
  };
}

/** The open app reporting in: she comes back, and we say where from. */
export function userSeen(h: DbHandle, spaceId: string, nowMs: number = Date.now()): ScoutTrip | null {
  return h.sqlite
    .transaction((): ScoutTrip | null => {
      const s = state(h, spaceId, nowMs);
      const wasAway = !s.seen_at || nowMs - Date.parse(s.seen_at) >= AWAY_AFTER_MS;
      const trip = openTrip(h, spaceId);
      if (trip) {
        const due = Date.parse(trip.leaves_at);
        endTrip(h, spaceId, trip.id, Math.min(nowMs, due), nowMs >= due ? "completed" : "recalled");
      }
      h.sqlite.prepare(`UPDATE scout_state SET seen_at = ? WHERE space_id = ?`).run(iso(nowMs), spaceId);
      if (!wasAway) return null;
      // The latest trip that ran while the user was gone.
      const latest = h.sqlite
        .prepare(`SELECT * FROM scout_trips WHERE space_id = ? AND ended_at > ? ORDER BY ended_at DESC LIMIT 1`)
        .get(spaceId, s.seen_at ?? iso(0)) as TripRow | undefined;
      return latest ? view(latest, nowMs, sawOn(h, spaceId, latest.id)) : null;
    })
    .immediate();
}

/** The kill switch. Stopping brings her straight home. */
export function setScoutStopped(h: DbHandle, spaceId: string, stopped: boolean, nowMs: number = Date.now()): void {
  h.sqlite
    .transaction(() => {
      state(h, spaceId, nowMs);
      h.sqlite.prepare(`UPDATE scout_state SET stopped = ? WHERE space_id = ?`).run(stopped ? 1 : 0, spaceId);
      const trip = openTrip(h, spaceId);
      if (stopped && trip) endTrip(h, spaceId, trip.id, nowMs, "recalled");
    })
    .immediate();
}

/** Plain facts for chat, so "what did you see?" is answered from the record. */
export function scoutSnapshotLines(h: DbHandle, spaceId: string): string[] {
  const trips = h.sqlite
    .prepare(`SELECT * FROM scout_trips WHERE space_id = ? ORDER BY departed_at DESC LIMIT 3`)
    .all(spaceId) as TripRow[];
  const shared = together(h, spaceId);
  if (trips.length === 0 && shared.length === 0) return [];
  const lines = [
    "- Without the ship you are small and slow: hours to cross what the ship warps in seconds.",
    "- What you have seen. State only these facts; if it is not here, say you did not see it.",
  ];
  for (const t of trips) {
    const saw = sawOn(h, spaceId, t.id);
    lines.push(`  · Scouting alone, ${t.departed_at.slice(0, 16)}Z, to ${worldName(t.destination)}. Why: ${t.reason}`);
    lines.push(`    ${saw.length > 0 ? `You saw: ${saw.join(" ")}` : "You recorded nothing there."}`);
  }
  for (const s of shared) lines.push(`  · Together in ${s.worldName}, ${s.seenAt.slice(0, 16)}Z: ${s.line}`);
  return lines;
}
