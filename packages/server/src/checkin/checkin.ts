/**
 * The evening mood tap (docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §3). A check-in IS a memory: it goes
 * through the same capture as Add (`captureMemory`), so it pays once as any capture does, and the user's tap sets the
 * memory's emotional weight (they said how it felt). One per local day; tapping again the same day updates that memory.
 */
import {
  CHECKIN_MOODS,
  CHECKIN_OPENS_HOUR,
  CHECKIN_TAG,
  CHECKIN_TAP_IMPORTANCE,
  CHECKIN_WEIGHT,
  checkinDefaultText,
  type CheckinMood,
  type CheckinKept,
  type CheckinToday,
} from "@brain/shared";
import type { AppContext } from "../context.js";
import type { DbHandle } from "../db/client.js";
import { localDay, localTime, spaceTimezone } from "../agent/notify/policy.js";
import { captureMemory } from "../api/routes/ingest.js";

interface Row {
  day: string;
  mood: string;
  line: string | null;
  node_ids: string;
}

const isMood = (m: string): m is CheckinMood => (CHECKIN_MOODS as readonly string[]).includes(m);

/** Inside 18:00 up to midnight in the brain's own time zone. */
export function checkinOpen(nowMs: number, tz: string): boolean {
  return Number(localTime(new Date(nowMs), tz).slice(0, 2)) >= CHECKIN_OPENS_HOUR;
}

function liveIds(h: DbHandle, spaceId: string, ids: number[]): number[] {
  if (ids.length === 0) return [];
  const rows = h.sqlite
    .prepare(`SELECT id FROM nodes WHERE space_id = ? AND deleted_at IS NULL AND id IN (${ids.map(() => "?").join(",")})`)
    .all(spaceId, ...ids) as { id: number }[];
  return rows.map((r) => r.id);
}

/** Today's row, if its memory still exists. A check-in whose memory was deleted is gone too (removed here, lazily). */
function todayRow(h: DbHandle, spaceId: string, day: string): (Row & { ids: number[] }) | null {
  const row = h.sqlite
    .prepare(`SELECT day, mood, line, node_ids FROM mood_checkins WHERE space_id = ? AND day = ?`)
    .get(spaceId, day) as Row | undefined;
  if (!row) return null;
  const ids = liveIds(h, spaceId, JSON.parse(row.node_ids) as number[]);
  if (ids.length === 0) {
    h.sqlite.prepare(`DELETE FROM mood_checkins WHERE space_id = ? AND day = ?`).run(spaceId, day);
    return null;
  }
  return { ...row, ids };
}

export function checkinToday(h: DbHandle, spaceId: string, nowMs = Date.now()): CheckinToday {
  const tz = spaceTimezone(h.sqlite, spaceId);
  const day = localDay(new Date(nowMs), tz);
  const row = todayRow(h, spaceId, day);
  return {
    day,
    open: checkinOpen(nowMs, tz),
    mood: row && isMood(row.mood) ? row.mood : null,
    line: row?.line ?? null,
  };
}

/** Set the feeling (and, for a tap with no line, the small size) on the memory the check-in saved. */
function stamp(h: DbHandle, spaceId: string, ids: number[], mood: CheckinMood, tapOnly: boolean): void {
  const w = CHECKIN_WEIGHT[mood];
  const set = h.sqlite.prepare(
    tapOnly
      ? `UPDATE nodes SET emotional_weight = @w, importance = @imp, content = @text, label = @text WHERE id = @id AND space_id = @space`
      : `UPDATE nodes SET emotional_weight = @w WHERE id = @id AND space_id = @space`,
  );
  for (const id of ids) set.run({ w, imp: CHECKIN_TAP_IMPORTANCE, text: checkinDefaultText(mood), id, space: spaceId });
}

/**
 * Record today's check-in. The first one of the day captures a memory (and pays as capture); later ones the same day
 * update that memory in place and pay nothing. A line given later replaces the default text but never adds a memory.
 */
export async function setCheckin(
  ctx: AppContext,
  spaceId: string,
  mood: CheckinMood,
  line: string | undefined,
  nowMs = Date.now(),
): Promise<CheckinKept> {
  const h = ctx.handle;
  const tz = spaceTimezone(h.sqlite, spaceId);
  const day = localDay(new Date(nowMs), tz);
  const text = line?.trim() || null;
  const prior = todayRow(h, spaceId, day);

  if (prior) {
    const keepLine = text ?? prior.line;
    if (text && text !== prior.line) {
      h.sqlite
        .prepare(`UPDATE nodes SET content = @text WHERE id = @id AND space_id = @space`)
        .run({ text, id: prior.ids[0], space: spaceId });
    }
    stamp(h, spaceId, prior.ids, mood, !keepLine);
    h.sqlite
      .prepare(
        `UPDATE mood_checkins SET mood = ?, line = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE space_id = ? AND day = ?`,
      )
      .run(mood, keepLine, spaceId, day);
    return { day, open: checkinOpen(nowMs, tz), mood, line: keepLine, created: false, nodeIds: prior.ids, fuelEarned: 0 };
  }

  const out = await captureMemory(ctx, spaceId, text ?? checkinDefaultText(mood), {
    tags: [CHECKIN_TAG],
    countsForCard: false,
  });
  const ids = (out.nodes as { id: number }[]).map((n) => n.id);
  stamp(h, spaceId, ids, mood, !text);
  h.sqlite
    .prepare(
      `INSERT INTO mood_checkins (space_id, day, mood, line, node_ids) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(space_id, day) DO UPDATE SET mood = excluded.mood, line = excluded.line, node_ids = excluded.node_ids,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
    )
    .run(spaceId, day, mood, text, JSON.stringify(ids));
  return { day, open: checkinOpen(nowMs, tz), mood, line: text, created: true, nodeIds: ids, fuelEarned: out.fuelEarned };
}

/** The week's check-ins by local day (for the Sunday recap), only those whose memory still exists. */
export function checkinsBetween(h: DbHandle, spaceId: string, fromDay: string, toDay: string): Map<string, CheckinMood> {
  const rows = h.sqlite
    .prepare(`SELECT day, mood, node_ids FROM mood_checkins WHERE space_id = ? AND day >= ? AND day <= ?`)
    .all(spaceId, fromDay, toDay) as Row[];
  const out = new Map<string, CheckinMood>();
  for (const r of rows) {
    if (isMood(r.mood) && liveIds(h, spaceId, JSON.parse(r.node_ids) as number[]).length) out.set(r.day, r.mood);
  }
  return out;
}
