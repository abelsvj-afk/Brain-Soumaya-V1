/**
 * Lumen and her stats (docs/specs/lumen-and-her-stats-2026-12-31.md).
 *
 * Lumen has its own ledger: it is never converted to or from fuel or Credits and never bought. Every earning comes
 * from something the database already records, so it is settled from those records when the growth view is read:
 * a missed hook can never lose an earning, and the unique (space_id, reason, ref) makes each one pay once. Only
 * a link you made yourself has no record of its own (it looks like any other edge), so that one day is noted.
 */
import { randomUUID } from "node:crypto";
import {
  ECHO_MIN_CHARS,
  LUMEN_FIRST_MEMORY,
  LUMEN_START_ISO,
  LUMEN_STREAK_MILESTONES,
  LUMEN_TRIP_FIND,
  LUMEN_TRIP_HOME,
  NO_LEVELS,
  SOUMAYA_SKILLS,
  SOUMAYA_STATS,
  STAT_BUDGET,
  STAT_MAX_LEVEL,
  STAT_RAISABLE,
  STAT_UNDO_MS,
  nextRankLine,
  scoutNumbers,
  skillRank,
  statCost,
  statEffect,
  levelsUsed,
  type GrowthView,
  type ScoutNumbers,
  type SoumayaSkill,
  type SoumayaStat,
  type StatLevels,
} from "@brain/shared";
import type { DbHandle } from "../db/client.js";
import { localDay, spaceTimezone } from "../agent/notify/policy.js";

const iso = (ms: number): string => new Date(ms).toISOString();

function tz(h: DbHandle, spaceId: string): string {
  try {
    return spaceTimezone(h.sqlite, spaceId);
  } catch {
    return "UTC";
  }
}

const dayOf = (at: string, zone: string): string => localDay(new Date(at), zone);

function levels(h: DbHandle, spaceId: string): StatLevels {
  const out: Record<SoumayaStat, number> = { ...NO_LEVELS };
  for (const r of h.sqlite.prepare(`SELECT stat, level FROM soumaya_stats WHERE space_id = ?`).all(spaceId) as { stat: string; level: number }[]) {
    if ((SOUMAYA_STATS as readonly string[]).includes(r.stat)) out[r.stat as SoumayaStat] = r.level;
  }
  return out;
}

/** Her scout numbers for this brain. A trip reads them once, when it starts. */
export function effectiveScoutNumbers(h: DbHandle, spaceId: string): ScoutNumbers {
  try {
    return scoutNumbers(levels(h, spaceId));
  } catch {
    // A bare test database without these tables: today's numbers.
    return scoutNumbers(NO_LEVELS);
  }
}

export const lumenBalance = (h: DbHandle, spaceId: string): number =>
  (h.sqlite.prepare(`SELECT COALESCE(SUM(delta), 0) AS n FROM lumen_ledger WHERE space_id = ?`).get(spaceId) as { n: number }).n;

/** A memory of the user's own, the same rule her floors use. */
const OWN_MEMORY = `space_id = ? AND deleted_at IS NULL AND merged_into IS NULL AND COALESCE(origin, '') <> 'agent'
  AND COALESCE(kind, '') <> 'action' AND type <> 'moc'`;

/** Pay every earning the records show and the ledger does not have yet. */
export function settleLumen(h: DbHandle, spaceId: string, nowMs: number = Date.now()): void {
  const zone = tz(h, spaceId);
  const pay = h.sqlite.prepare(`INSERT OR IGNORE INTO lumen_ledger (space_id, delta, reason, ref, created_at) VALUES (?, ?, ?, ?, ?)`);
  const at = iso(nowMs);
  h.sqlite.transaction(() => {
    // The day's first memory: one a local day.
    const made = h.sqlite
      .prepare(`SELECT created_at AS at FROM nodes WHERE ${OWN_MEMORY} AND created_at >= ? ORDER BY created_at`)
      .all(spaceId, LUMEN_START_ISO) as { at: string }[];
    for (const day of new Set(made.map((m) => dayOf(m.at, zone)))) pay.run(spaceId, LUMEN_FIRST_MEMORY, "first-memory", day, at);

    // Her trips home, and what she brought back.
    const trips = h.sqlite
      .prepare(
        `SELECT t.id, EXISTS (SELECT 1 FROM scout_finds f WHERE f.space_id = t.space_id AND f.trip_id = t.id) AS found
         FROM scout_trips t WHERE t.space_id = ? AND t.ended_at IS NOT NULL AND t.ended_at >= ?`,
      )
      .all(spaceId, LUMEN_START_ISO) as { id: string; found: number }[];
    for (const t of trips) {
      pay.run(spaceId, LUMEN_TRIP_HOME, "trip-home", t.id, at);
      if (t.found) pay.run(spaceId, LUMEN_TRIP_FIND, "trip-find", t.id, at);
    }

    // Streak milestones, once each, for a streak still alive since Lumen began.
    const meta = h.sqlite
      .prepare(`SELECT streak, last_active_date AS last FROM space_meta WHERE space_id = ?`)
      .get(spaceId) as { streak: number; last: string | null } | undefined;
    if (meta?.last && meta.last >= LUMEN_START_ISO.slice(0, 10)) {
      for (const m of LUMEN_STREAK_MILESTONES) if (meta.streak >= m.days) pay.run(spaceId, m.lumen, "streak", String(m.days), at);
    }
  })();
}

/** A link the user made themselves: the one habit no other table can tell apart. */
export function noteOwnLink(h: DbHandle, spaceId: string, nowMs: number = Date.now()): void {
  try {
    h.sqlite
      .prepare(`INSERT OR IGNORE INTO soumaya_habit_days (space_id, habit, day) VALUES (?, 'thread', ?)`)
      .run(spaceId, localDay(new Date(nowMs), tz(h, spaceId)));
  } catch (err) {
    // Never let her growth break the link itself.
    console.error("[lumen] could not note a link day:", err);
  }
}

/** Distinct local days each habit was done. */
export function habitDays(h: DbHandle, spaceId: string): Record<SoumayaSkill, number> {
  const zone = tz(h, spaceId);
  const days = (rows: { at: string }[], plain = false) => new Set(rows.map((r) => (plain ? r.at : dayOf(r.at, zone))));
  const thread = days(h.sqlite.prepare(`SELECT day AS at FROM soumaya_habit_days WHERE space_id = ? AND habit = 'thread'`).all(spaceId) as { at: string }[], true);
  // A recall graded in a review or from a seed pod: both go through the review grade record.
  const flare = days(h.sqlite.prepare(`SELECT created_at AS at FROM review_grade_attempts WHERE space_id = ?`).all(spaceId) as { at: string }[]);
  const echo = new Set([
    ...days(h.sqlite.prepare(`SELECT created_at AS at FROM nodes WHERE ${OWN_MEMORY} AND length(content) >= ?`).all(spaceId, ECHO_MIN_CHARS) as { at: string }[]),
    ...days(h.sqlite.prepare(`SELECT created_at AS at FROM daily_logs WHERE space_id = ?`).all(spaceId) as { at: string }[]),
    // Her daily question is stored by its local date already.
    ...days(h.sqlite.prepare(`SELECT date AS at FROM daily_contact WHERE space_id = ? AND answered = 1`).all(spaceId) as { at: string }[], true),
  ]);
  return { thread: thread.size, flare: flare.size, echo: echo.size };
}

interface RaiseRow {
  ref: string;
  created_at: string;
}

function lastRaise(h: DbHandle, spaceId: string): { stat: SoumayaStat; level: number; ref: string; atMs: number } | null {
  const r = h.sqlite
    .prepare(`SELECT ref, created_at FROM lumen_ledger WHERE space_id = ? AND reason = 'raise' ORDER BY created_at DESC, id DESC LIMIT 1`)
    .get(spaceId) as RaiseRow | undefined;
  if (!r) return null;
  const [stat, level] = r.ref.split(":");
  return { stat: stat as SoumayaStat, level: Number(level), ref: r.ref, atMs: Date.parse(r.created_at) };
}

export function growthView(h: DbHandle, spaceId: string, nowMs: number = Date.now()): GrowthView {
  settleLumen(h, spaceId, nowMs);
  const lv = levels(h, spaceId);
  const habits = habitDays(h, spaceId);
  const last = lastRaise(h, spaceId);
  const undoUntil = last ? last.atMs + STAT_UNDO_MS : 0;
  return {
    lumen: lumenBalance(h, spaceId),
    stats: SOUMAYA_STATS.map((stat) => ({
      stat,
      level: lv[stat],
      raisable: STAT_RAISABLE[stat],
      nextCost: STAT_RAISABLE[stat] && lv[stat] < STAT_MAX_LEVEL ? statCost(lv[stat]) : null,
      effect: statEffect(stat, lv[stat]),
    })),
    skills: SOUMAYA_SKILLS.map((skill) => ({ skill, days: habits[skill], rank: skillRank(habits[skill]), next: nextRankLine(skill, habits[skill]) })),
    // Only while that raise still stands at its level: an undone or overtaken raise offers nothing.
    undo: last && nowMs < undoUntil && lv[last.stat] === last.level ? { stat: last.stat, untilMs: undoUntil } : null,
    budget: { used: levelsUsed(lv), total: STAT_BUDGET },
  };
}

export type RaiseRefusal = "unknown" | "not-yet" | "top" | "stale" | "short" | "budget";

export function raiseStat(h: DbHandle, spaceId: string, stat: string, fromLevel: number, nowMs: number = Date.now()): RaiseRefusal | null {
  if (!(SOUMAYA_STATS as readonly string[]).includes(stat)) return "unknown";
  const s = stat as SoumayaStat;
  if (!STAT_RAISABLE[s]) return "not-yet";
  settleLumen(h, spaceId, nowMs);
  return h.sqlite
    .transaction((): RaiseRefusal | null => {
      const all = levels(h, spaceId);
      const level = all[s];
      if (level !== fromLevel) return "stale";
      if (level >= STAT_MAX_LEVEL) return "top";
      if (levelsUsed(all) >= STAT_BUDGET) return "budget";
      const cost = statCost(level);
      if (lumenBalance(h, spaceId) < cost) return "short";
      h.sqlite
        .prepare(`INSERT INTO lumen_ledger (space_id, delta, reason, ref, created_at) VALUES (?, ?, 'raise', ?, ?)`)
        .run(spaceId, -cost, `${s}:${level + 1}:${randomUUID()}`, iso(nowMs));
      h.sqlite
        .prepare(`INSERT INTO soumaya_stats (space_id, stat, level) VALUES (?, ?, ?) ON CONFLICT(space_id, stat) DO UPDATE SET level = excluded.level`)
        .run(spaceId, s, level + 1);
      return null;
    })
    .immediate();
}

/** Take back the last raise of this stat, within its window. False if there is none to take back. */
export function undoRaise(h: DbHandle, spaceId: string, stat: string, nowMs: number = Date.now()): boolean {
  return h.sqlite
    .transaction((): boolean => {
      const last = lastRaise(h, spaceId);
      if (!last || last.stat !== stat || nowMs >= last.atMs + STAT_UNDO_MS) return false;
      if (levels(h, spaceId)[last.stat] !== last.level) return false;
      h.sqlite.prepare(`DELETE FROM lumen_ledger WHERE space_id = ? AND reason = 'raise' AND ref = ?`).run(spaceId, last.ref);
      h.sqlite.prepare(`UPDATE soumaya_stats SET level = ? WHERE space_id = ? AND stat = ?`).run(last.level - 1, spaceId, last.stat);
      return true;
    })
    .immediate();
}
