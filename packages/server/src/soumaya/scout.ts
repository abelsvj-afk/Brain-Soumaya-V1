/**
 * Soumaya's scout: while the user is away she goes out from the ship to a
 * world they have already been to, for a stated reason, and comes back.
 * Spec: docs/specs/soumaya-scout-travel-witness-2026-12-28.md.
 *
 * Everything is timestamps, so a restart or a missed tick just catches up.
 * She writes only her own tables. The user's Fuel is spent in exactly one
 * case, when they tap to teleport her home; never on its own. The travel
 * ledger, relics, Book and memories are never written. No model is called.
 */
import { randomUUID } from "node:crypto";
import {
  ACTIVITY_SLOT_MS,
  ERRANDS,
  HAPPENING_SLOT_MS,
  errandById,
  npcLocation,
  NPC_CAST,
  happeningFor,
  placeById,
  STORY_ROADS,
  durationWords,
  scoutPhase,
  scoutTeleportCost,
  scoutTravelMs,
  STATIC_TRIP_SLOW,
  warpCost,
  worldLife,
  type ScoutSighting,
  type ScoutTrip,
  type ScoutView,
  type StaticStrain,
} from "@brain/shared";
import { knackFinds, readStrata, readingStage, research, tendPlots } from "./knacks.js";
import { computeSociety, worldOrdinances } from "../society/society.js";
import type { DbHandle } from "../db/client.js";
import { EconomyRepo } from "../economy.js";
import { TravelRepo, TravelError, HOME_WORLD } from "../repositories/travel.repo.js";
import { worldName } from "../worlds/awareness.js";
import { effectiveScoutNumbers } from "./lumen.js";
import { swellOver } from "../static/static.js";

/** No sign of the open app for this long means the user is away. */
export const AWAY_AFTER_MS = 15 * 60_000;
/** Today's base numbers; her stats move them (soumaya/lumen.ts `effectiveScoutNumbers`, capped at 40%). */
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
  turned_at: string | null;
  static_strain?: StaticStrain | null;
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
    .run(spaceId, effectiveScoutNumbers(h, spaceId).reserveMax, iso(nowMs));
  return h.sqlite
    .prepare(`SELECT stopped, reserve, reserve_at, seen_at FROM scout_state WHERE space_id = ?`)
    .get(spaceId) as StateRow;
}

function openTrip(h: DbHandle, spaceId: string): TripRow | undefined {
  return h.sqlite
    .prepare(`SELECT * FROM scout_trips WHERE space_id = ? AND ended_at IS NULL`)
    .get(spaceId) as TripRow | undefined;
}

/** The way back takes as long as the way out did, however far she had got. */
function homeAtMs(t: TripRow): number {
  const left = Date.parse(t.departed_at);
  const arrive = Date.parse(t.arrives_at);
  if (!t.turned_at) return Date.parse(t.leaves_at) + (arrive - left);
  const turned = Date.parse(t.turned_at);
  return turned + (Math.min(turned, arrive) - left);
}

/** Flying home: called back, or done looking. */
const headingHome = (t: TripRow, nowMs: number): boolean => t.turned_at !== null || nowMs >= Date.parse(t.leaves_at);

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
  const present = worldLife(world, nowMs, { ...computeSociety(h, spaceId, nowMs).society, ordinances: worldOrdinances(h, spaceId, nowMs) });
  const add = h.sqlite.prepare(
    `INSERT OR IGNORE INTO scout_log (space_id, source, trip_id, world, npc_id, slot, line, seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const p of present) {
    add.run(spaceId, source, tripId, world, p.member.id, slot, `${p.member.name} was ${p.doing.caption}.`, iso(nowMs));
  }
  // Who met whom: the same shared rule the world history records, so the two agree.
  const meeting = happeningFor(world, Math.floor(nowMs / HAPPENING_SLOT_MS) * HAPPENING_SLOT_MS);
  if (meeting) {
    const [a, b] = meeting.actors.map((id) => NPC_CAST.find((c) => c.id === id)?.name ?? "someone");
    const place = meeting.placeId ? placeById(meeting.placeId)?.name : undefined;
    const what = meeting.form === "trade" ? "met to trade" : "stopped to talk";
    add.run(spaceId, source, tripId, world, meeting.key, meeting.slotStartMs / ACTIVITY_SLOT_MS, `${a} and ${b} ${what}${place ? ` at ${place}` : ""}.`, iso(nowMs));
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
  // Out scouting means she is not aboard.
  if (openTrip(h, spaceId)) return false;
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

/** The trip she is on, if any: for work that follows a tick. */
export const openTripId = (h: DbHandle, spaceId: string): string | null => openTrip(h, spaceId)?.id ?? null;

/** What her reserve holds now, and whether it can pay for this trip. */
function reserveFor(h: DbHandle, spaceId: string, s: StateRow, destination: string, nowMs: number): { reserve: number; cost: number; tired: boolean } {
  const n = effectiveScoutNumbers(h, spaceId);
  const reserve = Math.min(
    n.reserveMax,
    s.reserve + (Math.max(0, nowMs - Date.parse(s.reserve_at)) / 3_600_000) * n.reservePerHour,
  );
  const price = warpCost(HOME_WORLD, destination);
  return reserve >= price ? { reserve, cost: price, tired: false } : { reserve, cost: 0, tired: true };
}

/**
 * Start one trip. The caller holds the transaction. `strain` is set only for a trip the user sends into a swell of the
 * Static (docs/specs/static-swells-and-first-knot-2027-01-01.md): she goes, but slower, and meets that strain.
 */
function launch(h: DbHandle, spaceId: string, s: StateRow, next: Purpose, nowMs: number, strain: StaticStrain | null = null): void {
  const { reserve, cost, tired } = reserveFor(h, spaceId, s, next.destination, nowMs);
  // Read once, here: a trip keeps the numbers it started with, whatever is raised while she is out.
  const n = effectiveScoutNumbers(h, spaceId);
  // "drift" means tired: her reserve could not pay, so she goes at half pace.
  const arrives = nowMs + scoutTravelMs(next.destination, tired, n.travelFactor * (strain ? STATIC_TRIP_SLOW : 1));
  h.sqlite
    .prepare(
      `INSERT INTO scout_trips (id, space_id, destination, reason_key, reason, kind, cost, departed_at, arrives_at, leaves_at, static_strain)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(randomUUID(), spaceId, next.destination, next.key, next.reason, tired ? "drift" : "warp", cost, iso(nowMs), iso(arrives), iso(arrives + n.stayMs), strain);
  h.sqlite.prepare(`UPDATE scout_state SET reserve = ?, reserve_at = ? WHERE space_id = ?`).run(reserve - cost, iso(nowMs), spaceId);
}

export type SendRefusal = "out" | "stopped" | "closed";

/** The user picks where she goes. Free: it is her reserve, not their Fuel. */
export function sendScout(h: DbHandle, spaceId: string, destination: string, nowMs: number = Date.now()): SendRefusal | null {
  return h.sqlite
    .transaction((): SendRefusal | null => {
      const s = state(h, spaceId, nowMs);
      if (s.stopped) return "stopped";
      if (closeIfHome(h, spaceId, nowMs)) return "out";
      if (!visitedOpenWorlds(h, spaceId).includes(destination)) return "closed";
      const next = { key: `sent:${destination}`, destination, reason: `You sent her to look in on ${worldName(destination)}.` };
      launch(h, spaceId, s, next, nowMs, swellOver(h, spaceId, destination, nowMs)?.strain ?? null);
      return null;
    })
    .immediate();
}

const castName = (id: string): string => NPC_CAST.find((c) => c.id === id)?.name ?? "someone";

/** Where the character is when she would get there; null if that is nowhere she may go. */
function errandTarget(npc: string, open: string[], nowMs: number): string | null {
  const member = NPC_CAST.find((c) => c.id === npc);
  if (!member) return null;
  const now = npcLocation(member, nowMs);
  return open.includes(now) ? now : null;
}

/** The character was still there when she arrived. Derived, so a late tick changes nothing. */
function metThem(t: TripRow, npc: string): boolean {
  const member = NPC_CAST.find((c) => c.id === npc);
  return !!member && npcLocation(member, Date.parse(t.arrives_at)) === t.destination;
}

/** Questions for characters she has met beside the user, about things the user has found, not yet answered. */
function openErrands(h: DbHandle, spaceId: string) {
  const known = new Set(
    (h.sqlite.prepare(`SELECT DISTINCT npc_id FROM scout_log WHERE space_id = ? AND source = 'together'`).all(spaceId) as { npc_id: string }[]).map((r) => r.npc_id),
  );
  const found = new Set((h.sqlite.prepare(`SELECT entry_id FROM story_finds WHERE space_id = ?`).all(spaceId) as { entry_id: string }[]).map((r) => r.entry_id));
  const answered = new Set(
    (h.sqlite.prepare(`SELECT * FROM scout_trips WHERE space_id = ? AND ended_at IS NOT NULL AND reason_key LIKE 'errand:%'`).all(spaceId) as TripRow[])
      .filter((t) => {
        const e = errandById(t.reason_key.slice(7));
        return e && view(t, Date.parse(t.ended_at!), []).reached && metThem(t, e.npc);
      })
      .map((t) => t.reason_key.slice(7)),
  );
  return ERRANDS.filter((e) => known.has(e.npc) && found.has(e.needs) && !answered.has(e.id));
}

export type ErrandRefusal = SendRefusal | "elsewhere";

/** Send her with one question. One trip at a time, so one errand at a time. */
export function sendErrand(h: DbHandle, spaceId: string, errandId: string, nowMs: number = Date.now()): ErrandRefusal | null {
  return h.sqlite
    .transaction((): ErrandRefusal | null => {
      const s = state(h, spaceId, nowMs);
      if (s.stopped) return "stopped";
      if (closeIfHome(h, spaceId, nowMs)) return "out";
      const errand = openErrands(h, spaceId).find((e) => e.id === errandId);
      if (!errand) return "closed";
      const destination = errandTarget(errand.npc, visitedOpenWorlds(h, spaceId), nowMs);
      if (!destination) return "elsewhere";
      const reason = `You asked her to put a question to ${castName(errand.npc)}.`;
      launch(h, spaceId, s, { key: `errand:${errand.id}`, destination, reason }, nowMs, swellOver(h, spaceId, destination, nowMs)?.strain ?? null);
      return null;
    })
    .immediate();
}

/** One step for one brain: bring her home when the trip is over, or send her out. */
export function tickScout(h: DbHandle, spaceId: string, nowMs: number = Date.now()): void {
  h.sqlite
    .transaction(() => {
      const s = state(h, spaceId, nowMs);
      const trip = openTrip(h, spaceId);
      if (trip) {
        const due = homeAtMs(trip);
        if (nowMs >= due) endTrip(h, spaceId, trip.id, due, trip.turned_at ? "recalled" : "completed");
        else if (nowMs >= Date.parse(trip.arrives_at) && !headingHome(trip, nowMs)) {
          witness(h, spaceId, "scout", trip.id, trip.destination, nowMs);
          readStrata(h, spaceId, trip.id, trip.destination, nowMs);
          tendPlots(h, spaceId, trip.id, trip.destination, nowMs);
          research(h, spaceId, trip.id, trip.destination, nowMs);
        }
        return;
      }
      // Never opened the app since this shipped, stopped, or still here: stay.
      if (s.stopped || !s.seen_at || nowMs - Date.parse(s.seen_at) < AWAY_AFTER_MS) return;
      const lastEnd = h.sqlite
        .prepare(`SELECT MAX(ended_at) AS at FROM scout_trips WHERE space_id = ?`)
        .get(spaceId) as { at: string | null };
      if (lastEnd.at && nowMs - Date.parse(lastEnd.at) < effectiveScoutNumbers(h, spaceId).restMs) return;
      // While you're away she keeps clear of the Static: strains come only on trips you send her on.
      const next = purposes(h, spaceId, nowMs).find((p) => !swellOver(h, spaceId, p.destination, nowMs));
      if (!next) return;
      launch(h, spaceId, s, next, nowMs);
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
  // Furthest she got on the way out.
  const reachedTo = Math.min(...[t.ended_at ?? iso(nowMs), t.turned_at ?? iso(nowMs)].map((at) => Date.parse(at)));
  const progress = Math.min(1, Math.max(0, (reachedTo - left) / (Date.parse(t.arrives_at) - left)));
  const errand = t.reason_key.startsWith("errand:") ? errandById(t.reason_key.slice(7)) : undefined;
  const result = errand && {
    question: errand.question,
    npcName: castName(errand.npc),
    reply: t.ended_at && progress >= 1 && metThem(t, errand.npc) ? errand.reply : null,
    failed: !t.ended_at
      ? null
      : progress < 1
        ? "She turned back before she reached them."
        : metThem(t, errand.npc)
          ? null
          : `${castName(errand.npc)} had moved on before she got there.`,
  };
  return {
    ...(result ? { errand: result } : {}),
    id: t.id,
    destination: t.destination,
    destinationName: worldName(t.destination),
    reason: t.reason,
    departedAt: t.departed_at,
    arrivesAt: t.arrives_at,
    leavesAt: t.leaves_at,
    homeAt: iso(homeAtMs(t)),
    turnedBack: t.turned_at !== null,
    endedAt: t.ended_at,
    // Did she get there before the trip ended?
    reached: progress >= 1,
    progress,
    saw,
    ...(t.static_strain ? { staticStrain: t.static_strain } : {}),
  };
}

export function scoutView(h: DbHandle, spaceId: string, nowMs: number = Date.now()): ScoutView {
  const s = state(h, spaceId, nowMs);
  const visited = visitedOpenWorlds(h, spaceId);
  const trips = h.sqlite
    .prepare(`SELECT * FROM scout_trips WHERE space_id = ? ORDER BY departed_at DESC LIMIT 10`)
    .all(spaceId) as TripRow[];
  const out = trips[0] && !trips[0].ended_at ? view(trips[0], nowMs, sawOn(h, spaceId, trips[0].id)) : null;
  return {
    stopped: s.stopped === 1,
    hasSomewhereToGo: visited.length > 0,
    worlds: visited.map((key) => ({
      key,
      name: worldName(key),
      travelMs: scoutTravelMs(key, reserveFor(h, spaceId, s, key, nowMs).tired, effectiveScoutNumbers(h, spaceId).travelFactor),
    })),
    out,
    teleportCost: out ? scoutTeleportCost(out.destination, scoutPhase(out, nowMs).at) : null,
    trips: trips.filter((t) => t.ended_at).map((t) => view(t, nowMs, sawOn(h, spaceId, t.id))),
    together: together(h, spaceId),
    finds: knackFinds(h, spaceId, nowMs),
    errands: openErrands(h, spaceId).map((e) => {
      const to = errandTarget(e.npc, visited, nowMs);
      return { id: e.id, npcName: castName(e.npc), question: e.question, destinationName: to ? worldName(to) : null };
    }),
    reading: readingStage(h, spaceId),
    lastCheck: checks.get(spaceId) ?? null,
  };
}

/** A trip whose time is up is over, whether or not the loop has ticked. */
function closeIfHome(h: DbHandle, spaceId: string, nowMs: number): TripRow | undefined {
  const trip = openTrip(h, spaceId);
  if (!trip) return undefined;
  const due = homeAtMs(trip);
  if (nowMs < due) return trip;
  endTrip(h, spaceId, trip.id, due, trip.turned_at ? "recalled" : "completed");
  return undefined;
}

/** Turn her around: she flies home at her own speed, for nothing. */
export function turnScoutBack(h: DbHandle, spaceId: string, nowMs: number = Date.now()): void {
  h.sqlite
    .transaction(() => {
      const trip = closeIfHome(h, spaceId, nowMs);
      if (!trip || headingHome(trip, nowMs)) return;
      h.sqlite
        .prepare(`UPDATE scout_trips SET turned_at = ? WHERE id = ? AND space_id = ?`)
        .run(iso(nowMs), trip.id, spaceId);
    })
    .immediate();
}

/**
 * Spend the user's Fuel to have her aboard now. `maxFuel` is the price they
 * were shown: if it has risen since, nothing happens and they are asked again.
 * Charge and arrival commit together, so a double tap pays once.
 */
export function teleportScout(
  h: DbHandle,
  spaceId: string,
  maxFuel: number,
  nowMs: number = Date.now(),
): { ok: true; cost: number } | { ok: false; why: "aboard" | "price" | "fuel" } {
  return h.sqlite
    .transaction((): { ok: true; cost: number } | { ok: false; why: "aboard" | "price" | "fuel" } => {
      const trip = closeIfHome(h, spaceId, nowMs);
      if (!trip) return { ok: false, why: "aboard" };
      const cost = scoutTeleportCost(trip.destination, scoutPhase(view(trip, nowMs, []), nowMs).at);
      if (cost > maxFuel) return { ok: false, why: "price" };
      if (!new EconomyRepo(h, spaceId).spend(cost)) return { ok: false, why: "fuel" };
      endTrip(h, spaceId, trip.id, nowMs, "recalled");
      return { ok: true, cost };
    })
    .immediate();
}

/**
 * The open app reporting in. She keeps flying; after an absence we say what
 * she has been doing: the trip she is on, or the latest one that finished.
 */
export function userSeen(h: DbHandle, spaceId: string, nowMs: number = Date.now()): ScoutTrip | null {
  return h.sqlite
    .transaction((): ScoutTrip | null => {
      const s = state(h, spaceId, nowMs);
      const wasAway = !s.seen_at || nowMs - Date.parse(s.seen_at) >= AWAY_AFTER_MS;
      closeIfHome(h, spaceId, nowMs);
      h.sqlite.prepare(`UPDATE scout_state SET seen_at = ? WHERE space_id = ?`).run(iso(nowMs), spaceId);
      if (!wasAway) return null;
      const latest =
        openTrip(h, spaceId) ??
        (h.sqlite
          .prepare(`SELECT * FROM scout_trips WHERE space_id = ? AND ended_at > ? ORDER BY ended_at DESC LIMIT 1`)
          .get(spaceId, s.seen_at ?? iso(0)) as TripRow | undefined);
      return latest ? view(latest, nowMs, sawOn(h, spaceId, latest.id)) : null;
    })
    .immediate();
}

/** The kill switch. Stopping turns her round and she does not leave again. */
export function setScoutStopped(h: DbHandle, spaceId: string, stopped: boolean, nowMs: number = Date.now()): void {
  h.sqlite
    .transaction(() => {
      state(h, spaceId, nowMs);
      h.sqlite.prepare(`UPDATE scout_state SET stopped = ? WHERE space_id = ?`).run(stopped ? 1 : 0, spaceId);
    })
    .immediate();
  if (stopped) turnScoutBack(h, spaceId, nowMs);
}

/** Plain facts for chat, so "what did you see?" is answered from the record. */
/** Her log, newest first, matching every word of the query against the line or the world. */
export function searchSightings(
  h: DbHandle,
  spaceId: string,
  query: string,
): { line: string; world: string; seenAt: string; with: "alone" | "together" }[] {
  const wanted = query.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  const all = h.sqlite
    .prepare(`SELECT source, world, line, seen_at FROM scout_log WHERE space_id = ? ORDER BY seen_at DESC, npc_id`)
    .all(spaceId) as { source: string; world: string; line: string; seen_at: string }[];
  return all
    .map((r) => ({ line: r.line, world: worldName(r.world), seenAt: r.seen_at, with: r.source === "together" ? ("together" as const) : ("alone" as const) }))
    .filter((r) => wanted.every((w) => `${r.line} ${r.world}`.toLowerCase().includes(w)))
    .slice(0, 20);
}

/** What she is doing this minute, so chat never says she is still out there once she has turned for home. */
function nowWords(t: ScoutTrip, nowMs: number): string {
  const { phase, msLeft } = scoutPhase(t, nowMs);
  if (phase === "out") return `flying out, not there yet (${durationWords(msLeft)} to go).`;
  if (phase === "there") return "there, looking.";
  if (phase === "back") return `on your way back to the user (${durationWords(msLeft)} left). Do not say you are still scouting.`;
  return "back aboard.";
}

export function scoutSnapshotLines(h: DbHandle, spaceId: string): string[] {
  const trips = h.sqlite
    .prepare(`SELECT * FROM scout_trips WHERE space_id = ? ORDER BY departed_at DESC LIMIT 3`)
    .all(spaceId) as TripRow[];
  const shared = together(h, spaceId);
  const brought = knackFinds(h, spaceId, Date.now()).slice(0, 4);
  if (trips.length === 0 && shared.length === 0) return [];
  const lines = [
    "- Without the ship you are small and slow: hours to cross what the ship warps in seconds.",
    "- What you have seen. State only these facts; if it is not here, say you did not see it.",
  ];
  for (const t of trips) {
    const saw = sawOn(h, spaceId, t.id);
    lines.push(`  · Scouting alone, ${t.departed_at.slice(0, 16)}Z, to ${worldName(t.destination)}. Why: ${t.reason}`);
    if (!t.ended_at) lines.push(`    Right now: ${nowWords(view(t, Date.now(), []), Date.now())}`);
    lines.push(`    ${saw.length > 0 ? `You saw: ${saw.join(" ")}` : "You recorded nothing there."}`);
  }
  for (const f of brought) lines.push(`  · You brought back: ${f.line} (${f.why})`);
  for (const s of shared) lines.push(`  · Together in ${s.worldName}, ${s.seenAt.slice(0, 16)}Z: ${s.line}`);
  return lines;
}
