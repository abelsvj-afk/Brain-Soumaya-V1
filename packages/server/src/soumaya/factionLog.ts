/**
 * Reading Soumaya's faction from its log, without writing anything (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §2c).
 * The buff sum calls this on every fuel read, so it must stay cheap and must never write: observing a day lives in
 * `faction.ts`. With reflection off she is unaligned and no gift is on, whatever the log says.
 */
import { combinedGift, dayDiff, type FactionGift, type FactionId } from "@brain/shared";
import type { DbHandle } from "../db/client.js";
import { localDay, spaceTimezone } from "../agent/notify/policy.js";
import { getReflect } from "../society/society.js";

export interface FactionNow {
  /** Who she stands with now, or null (unaligned). */
  current: FactionId | null;
  /** The brain-local day she joined or switched to `current`. */
  since: string | null;
  /** The faction she left when she last switched, if any. */
  previous: FactionId | null;
  /** Whole days since that switch (null when she has never switched). */
  daysSinceSwitch: number | null;
}

const NONE: FactionNow = { current: null, since: null, previous: null, daysSinceSwitch: null };

export const factionDay = (h: DbHandle, spaceId: string, nowMs = Date.now()): string =>
  localDay(new Date(nowMs), spaceTimezone(h.sqlite, spaceId));

/** What the log says, reflection aside. A missing table (an old test handle) reads as unaligned, never a throw. */
export function loggedFaction(h: DbHandle, spaceId: string, nowMs = Date.now()): FactionNow {
  try {
    const rows = h.sqlite
      .prepare(
        `SELECT day, kind, faction FROM soumaya_faction_log
         WHERE space_id = ? AND kind IN ('join', 'switch') ORDER BY day DESC, id DESC LIMIT 2`,
      )
      .all(spaceId) as { day: string; kind: string; faction: FactionId }[];
    const last = rows[0];
    if (!last) return NONE;
    const switched = last.kind === "switch" && rows[1];
    return {
      current: last.faction,
      since: last.day,
      previous: switched ? rows[1]!.faction : null,
      daysSinceSwitch: switched ? dayDiff(last.day, factionDay(h, spaceId, nowMs)) : null,
    };
  } catch {
    return NONE;
  }
}

/** Her faction as the app should treat it now: unaligned while reflection is off. */
export function factionNow(h: DbHandle, spaceId: string, nowMs = Date.now()): FactionNow {
  try {
    if (!getReflect(h, spaceId)) return NONE;
  } catch {
    /* no society_prefs table: reflection is on by default */
  }
  return loggedFaction(h, spaceId, nowMs);
}

/** The gift that is on now (all zeros when unaligned). */
export function factionGiftNow(h: DbHandle, spaceId: string, nowMs = Date.now()): Required<FactionGift> {
  const f = factionNow(h, spaceId, nowMs);
  return combinedGift(f.current, f.previous, f.daysSinceSwitch ?? Number.POSITIVE_INFINITY);
}
