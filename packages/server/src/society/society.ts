import type { DbHandle } from "../db/client.js";
import { NEUTRAL_CURRENTS, currentTrends, currentsInWords, faction, ordinancesToday, scoreCurrentsDetailed, societyDay, type CurrentKey, type MemoryLite, type SocietyDay, type Trend, type WorldOrdinances } from "@brain/shared";
import { spaceTimezone } from "../agent/notify/policy.js";
import { localDateKey } from "../npcs/repo.js";
import { backingsFor } from "./petitions.js";

/**
 * The society's reading of a brain (docs/specs/npc-hive-society-2026-10-30.md). A MIRROR, NOT A VERDICT: it counts what runs through the galaxy lately (named currents) and
 * never scores the person. Private by construction — memory text is read here, on the server, scored by word-and-weight counting, and thrown away; only small numbers and words
 * leave. Optional: with reflection off nothing is read and the society is a fixed, neutral, still-living one.
 */

export const SOCIETY_WINDOW_DAYS = 90;
export const SOCIETY_MAX_MEMORIES = 400;
const EXCERPT_CHARS = 600;
const CACHE_MS = 10 * 60_000;
const cache = new Map<string, { at: number; society: SocietyDay; trend: Partial<Record<CurrentKey, Trend>> }>();
/** The week compared against the whole window for "rising / easing" (docs/specs/society-upgrade-2026-12-31.md §3). */
export const SOCIETY_TREND_DAYS = 7;

/** Tests only. */
export function resetSocietyCache(): void {
  cache.clear();
  dayOrdinances.clear();
}

/**
 * Each brain's ordinances, fixed for its local day (Slice B): the first reading of the day sets them, so a memory added at noon
 * cannot change a fare between the board showing it and the server charging it. Held in memory: after a restart the day is
 * read once more (from the same memories, so almost always the same answer).
 */
let ordinanceOverride: WorldOrdinances | null = null;
/**
 * Tests only. The server's test setup pins every world to a common day, so a test about the cancel window or a bonus does
 * not change with the calendar; a test about ordinances sets the ones it needs and calls this with null when done.
 */
export function setOrdinancesForTests(o: WorldOrdinances | null): void {
  ordinanceOverride = o;
}
const dayOrdinances = new Map<string, { dayKey: string; ordinances: WorldOrdinances }>();

/** Today's ordinance in every governed world for this brain: the server's word, used to charge fares and sent to the web. */
export function worldOrdinances(h: DbHandle, spaceId: string, nowMs: number = Date.now()): WorldOrdinances {
  if (ordinanceOverride) return ordinanceOverride;
  const dayKey = localDateKey(spaceTimezone(h.sqlite, spaceId), nowMs);
  const hit = dayOrdinances.get(spaceId);
  if (hit && hit.dayKey === dayKey) return hit.ordinances;
  // A petition made yesterday is in force today (Slice C); one made today waits for tomorrow, so this day's fix stays fixed.
  const ordinances = ordinancesToday(computeSociety(h, spaceId, nowMs).society, backingsFor(h, spaceId, dayKey));
  dayOrdinances.set(spaceId, { dayKey, ordinances });
  return ordinances;
}

export function getReflect(h: DbHandle, spaceId: string): boolean {
  const row = h.sqlite.prepare(`SELECT reflect FROM society_prefs WHERE space_id = ?`).get(spaceId) as { reflect: number } | undefined;
  return row ? row.reflect !== 0 : true; // default on; the panel says so and offers the switch
}

export function setReflect(h: DbHandle, spaceId: string, reflect: boolean): void {
  h.sqlite
    .prepare(`INSERT INTO society_prefs (space_id, reflect) VALUES (?, ?) ON CONFLICT(space_id) DO UPDATE SET reflect = excluded.reflect`)
    .run(spaceId, reflect ? 1 : 0);
  for (const k of [...cache.keys()]) if (k.startsWith(`${spaceId}|`)) cache.delete(k);
  dayOrdinances.delete(spaceId); // reflection changed: the day is read again
}

/** The user's own recent memories (never the agent's hubs or action items), as plain text + weight. Stays on the server. */
export function recentMemories(h: DbHandle, spaceId: string, nowMs: number): (MemoryLite & { at: string })[] {
  const since = new Date(nowMs - SOCIETY_WINDOW_DAYS * 86_400_000).toISOString();
  const rows = h.sqlite
    .prepare(
      `SELECT label, content, emotional_weight AS w, created_at AS at FROM nodes
       WHERE space_id = ? AND deleted_at IS NULL AND (status IS NULL OR status <> 'archived')
         AND (origin IS NULL OR origin <> 'agent') AND (kind IS NULL OR kind NOT IN ('action', 'action_item'))
         AND created_at >= ?
       ORDER BY created_at DESC LIMIT ?`,
    )
    .all(spaceId, since, SOCIETY_MAX_MEMORIES) as { label: string; content: string | null; w: number | null; at: string }[];
  return rows.map((r) => ({ text: `${r.label ?? ""} ${(r.content ?? "").slice(0, EXCERPT_CHARS)}`, weight: r.w, at: r.at }));
}

/** Today's society for a brain. Reflection off (or nothing to read) → the neutral society, computing and reading nothing. `trend` compares the last week with the
 *  whole window from the same read (no second query); it is empty when reflection is off or the week is too thin. */
export function computeSociety(h: DbHandle, spaceId: string, nowMs: number = Date.now()): { reflect: boolean; society: SocietyDay; trend: Partial<Record<CurrentKey, Trend>> } {
  const tz = spaceTimezone(h.sqlite, spaceId);
  const dayKey = localDateKey(tz, nowMs);
  const reflect = getReflect(h, spaceId);
  if (!reflect) return { reflect, society: societyDay(null, dayKey), trend: {} };
  const key = `${spaceId}|${dayKey}`;
  const hit = cache.get(key);
  if (hit && nowMs - hit.at < CACHE_MS) return { reflect, society: hit.society, trend: hit.trend };
  const memories = recentMemories(h, spaceId, nowMs);
  const scored = scoreCurrentsDetailed(memories);
  const society = societyDay(memories.length > 0 ? scored.currents : { ...NEUTRAL_CURRENTS }, dayKey, scored.confidence);
  // `reflects` is true only when something was actually read; a brain with no memories yet shows the neutral world honestly.
  const out = memories.length > 0 ? society : { ...society, reflects: false };
  const weekSince = new Date(nowMs - SOCIETY_TREND_DAYS * 86_400_000).toISOString();
  const week = memories.filter((m) => m.at >= weekSince);
  const trend = memories.length > 0 ? currentTrends(scoreCurrentsDetailed(week).currents, scored.currents, week.length) : {};
  cache.set(key, { at: nowMs, society: out, trend });
  return { reflect, society: out, trend };
}

/** The society in words for the daily script's prompt — currents and callings only, never memory text. */
export function societyBrief(s: SocietyDay): string {
  const calls = s.factions
    .map((f) => `${faction(f.id)?.name ?? f.id} (standing ${f.standing >= 0.55 ? "high" : f.standing >= 0.35 ? "middling" : "low"}) is called to: ${f.calling.text.toLowerCase()}`)
    .join("; ");
  const tide = s.belief >= 0.65 ? "high — most believe" : s.belief >= 0.45 ? "middling — faith wavers" : "low — doubt is in the air";
  return `The society today. Currents in this world: ${currentsInWords(s.currents)}. Belief in Eternity: ${tide}. Callings: ${calls}.`;
}
