import type { DbHandle } from "../db/client.js";
import { NPC_CAST, WORLD_GOVERNORS, faction as factionOf, nextDayKey, petitionAsks, previousDayKey, type FactionId } from "@brain/shared";
import { spaceTimezone } from "../agent/notify/policy.js";
import { localDateKey } from "../npcs/repo.js";

/**
 * Petitions (docs/specs/society-upgrade-2026-12-31.md §5, Slice C): once a local day, in a world you have reached, you may back
 * one faction whose people you have met. Tomorrow that world's ordinance is drawn with the faction favoured. Nothing of your
 * memories is read: this works with reflection off too. A petition never touches another brain, and never makes a toll or a shut
 * market win (shared `PETITION_NEVER`).
 */

export interface Petition {
  /** The local day it was made; it is in force on the next one. */
  dayKey: string;
  world: string;
  faction: FactionId;
  at: string;
}

export class PetitionError extends Error {
  constructor(
    public code: "UNKNOWN_FACTION" | "NOT_GOVERNED" | "NOT_REACHED" | "NOT_MET" | "ALREADY_PETITIONED",
    public httpStatus: number,
    message: string,
  ) {
    super(message);
  }
}

function row(h: DbHandle, spaceId: string, dayKey: string): Petition | null {
  try {
    const r = h.sqlite
      .prepare(`SELECT day_key, world, faction, at FROM society_petitions WHERE space_id = ? AND day_key = ?`)
      .get(spaceId, dayKey) as { day_key: string; world: string; faction: FactionId; at: string } | undefined;
    return r ? { dayKey: r.day_key, world: r.world, faction: r.faction, at: r.at } : null;
  } catch {
    return null; // table missing on a very old volume before its first boot with this code: no petition
  }
}

/** The petition in force on `dayKey` (made the day before), as world → faction for `ordinancesToday`. */
export function backingsFor(h: DbHandle, spaceId: string, dayKey: string): Partial<Record<string, FactionId>> {
  const p = row(h, spaceId, previousDayKey(dayKey));
  return p ? { [p.world]: p.faction } : {};
}

/** Today's petition (for tomorrow) and yesterday's (in force today), for the panel and the people. */
export function petitionsNow(h: DbHandle, spaceId: string, nowMs: number = Date.now()): { dayKey: string; today: Petition | null; inForce: Petition | null } {
  const dayKey = localDateKey(spaceTimezone(h.sqlite, spaceId), nowMs);
  return { dayKey, today: row(h, spaceId, dayKey), inForce: row(h, spaceId, previousDayKey(dayKey)) };
}

/** Factions with at least one person this brain has met (the server's own record of meetings). */
export function metFactions(h: DbHandle, spaceId: string): Set<FactionId> {
  const met = new Set(
    (h.sqlite.prepare(`SELECT DISTINCT npc_id FROM npc_knows_you WHERE space_id = ? AND kind = 'met'`).all(spaceId) as { npc_id: string }[]).map(
      (r) => r.npc_id,
    ),
  );
  const out = new Set<FactionId>();
  for (const m of NPC_CAST) if (m.faction && met.has(m.id)) out.add(m.faction);
  return out;
}

/** Records today's petition. `reached` is the worlds this brain has been to (the route computes it, as the panel's list does). */
export function petition(h: DbHandle, spaceId: string, world: string, f: string, reached: readonly string[], nowMs: number = Date.now()): Petition {
  const fac = factionOf(f as FactionId);
  if (!fac || !petitionAsks(fac.id)) throw new PetitionError("UNKNOWN_FACTION", 400, "There's no such faction to back.");
  if (!WORLD_GOVERNORS[world]) throw new PetitionError("NOT_GOVERNED", 400, "No one governs there to ask.");
  if (!reached.includes(world)) throw new PetitionError("NOT_REACHED", 403, "You can only ask in a world you have been to.");
  if (!metFactions(h, spaceId).has(fac.id)) throw new PetitionError("NOT_MET", 403, `Meet one of ${fac.name.replace(/^The /, "the ")}'s people first.`);
  const dayKey = localDateKey(spaceTimezone(h.sqlite, spaceId), nowMs);
  const at = new Date(nowMs).toISOString();
  const res = h.sqlite
    .prepare(`INSERT OR IGNORE INTO society_petitions (space_id, day_key, world, faction, at) VALUES (?, ?, ?, ?, ?)`)
    .run(spaceId, dayKey, world, fac.id, at);
  if (res.changes === 0) throw new PetitionError("ALREADY_PETITIONED", 409, `You have asked once today. Ask again on ${nextDayKey(dayKey)}.`);
  return { dayKey, world, faction: fac.id, at };
}
