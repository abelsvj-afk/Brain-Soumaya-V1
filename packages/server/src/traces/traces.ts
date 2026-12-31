/**
 * Traces of her (docs/specs/traces-of-her-2026-12-30.md). At most one new trace a local day and three waiting; they never
 * expire, and nothing is sent about them. Everything that keeps the scout from bringing back the wrong memory
 * (`memoryShortList`) applies here too. A trace never edits the memory it rests beside: rereading is a garden visit, and
 * the user's line becomes a memory of its own.
 */
import { EARN_TRACE_LINE, type MemoryTrace, type RecapRef, type TraceCollected, type TraceKept, type TraceLineKept } from "@brain/shared";
import { localDay, spaceTimezone } from "../agent/notify/policy.js";
import { tendGardenPlot } from "../analysis/garden.js";
import type { AppContext } from "../context.js";
import type { DbHandle } from "../db/client.js";
import { parseStoredMs } from "../economy.js";
import { coldMemoryIds, dailyQuests, questDay } from "../quests/daily.js";
import { EconomyRepo } from "../economy.js";
import { memoryShortList } from "../soumaya/knacks.js";
import { STREAK_DAY_BONUS, StreakRepo } from "../streak.js";

export const TRACES_WAITING_MAX = 3;
/** After this long away, no new trace on the day you come back: a return is not a task. */
export const TRACES_AWAY_MS = 3 * 86_400_000;

interface TraceRow {
  id: number;
  node_id: number;
  state: "waiting" | "collected" | "dismissed";
  line_node_id: number | null;
}

/** Notes this visit, and says whether traces hold off today because the user has just come back. */
function holdsOff(h: DbHandle, spaceId: string, day: string, nowMs: number): boolean {
  h.sqlite.prepare(`INSERT OR IGNORE INTO space_meta (space_id) VALUES (?)`).run(spaceId);
  const m = h.sqlite.prepare(`SELECT traces_seen_at AS seen, traces_hold_day AS hold FROM space_meta WHERE space_id = ?`).get(spaceId) as {
    seen: string | null;
    hold: string | null;
  };
  const hold = m.seen && nowMs - Date.parse(m.seen) >= TRACES_AWAY_MS ? day : m.hold;
  h.sqlite
    .prepare(`UPDATE space_meta SET traces_seen_at = ?, traces_hold_day = ? WHERE space_id = ?`)
    .run(new Date(nowMs).toISOString(), hold, spaceId);
  return hold === day;
}

/** The memory today's trace rests beside: a cooled one no other prompt is using today, this date in a past year first. */
function chooseFor(h: DbHandle, spaceId: string, day: string, nowMs: number): number | null {
  const cold = coldMemoryIds(h, spaceId, nowMs);
  if (cold.size === 0) return null;
  const spoken = new Set(
    h.sqlite
      .prepare(
        `SELECT node_id FROM memory_traces WHERE space_id = @space
         UNION SELECT CAST(target_ref AS INTEGER) FROM daily_quests
           WHERE space_id = @space AND created_date = @day AND quest_type IN ('warm', 'connect') AND target_ref IS NOT NULL`,
      )
      .pluck()
      .all({ space: spaceId, day }) as number[],
  );
  const list = memoryShortList(h, spaceId, nowMs, Infinity, (id) => cold.has(id) && !spoken.has(id));
  if (list.length === 0) return null;
  const tz = spaceTimezone(h.sqlite, spaceId);
  const when = h.sqlite.prepare(`SELECT COALESCE(occurred_at, created_at) FROM nodes WHERE id = ?`).pluck();
  const thisDate = list.find((m) => {
    const ms = parseStoredMs(when.get(m.id) as string);
    if (!Number.isFinite(ms)) return false;
    const d = localDay(new Date(ms), tz);
    return d.slice(5) === day.slice(5) && d < day;
  });
  return (thisDate ?? list[0]!).id;
}

const waiting = (h: DbHandle, spaceId: string): MemoryTrace[] =>
  h.sqlite
    .prepare(
      `SELECT t.id, t.node_id AS nodeId, n.label, n.content, COALESCE(n.occurred_at, n.created_at) AS createdAt
       FROM memory_traces t JOIN nodes n ON n.id = t.node_id AND n.space_id = t.space_id
       WHERE t.space_id = ? AND t.state = 'waiting' AND n.deleted_at IS NULL AND n.superseded_at IS NULL ORDER BY t.id`,
    )
    .all(spaceId) as MemoryTrace[];

/** The traces resting in this brain, after today's has had its chance to appear. */
export function tracesWaiting(h: DbHandle, spaceId: string, nowMs = Date.now()): MemoryTrace[] {
  return h.sqlite
    .transaction(() => {
      const day = questDay(h, spaceId, nowMs);
      const held = holdsOff(h, spaceId, day, nowMs);
      const now = waiting(h, spaceId);
      if (held || now.length >= TRACES_WAITING_MAX) return now;
      if (h.sqlite.prepare(`SELECT 1 FROM memory_traces WHERE space_id = ? AND day = ?`).get(spaceId, day)) return now;
      dailyQuests(h, spaceId, nowMs); // today's cards choose first, so the trace can keep clear of them
      const nodeId = chooseFor(h, spaceId, day, nowMs);
      if (nodeId === null) return now;
      h.sqlite
        .prepare(`INSERT INTO memory_traces (space_id, node_id, day, created_at) VALUES (?, ?, ?, ?)`)
        .run(spaceId, nodeId, day, new Date(nowMs).toISOString());
      return waiting(h, spaceId);
    })
    .immediate();
}

const find = (h: DbHandle, spaceId: string, id: number) =>
  h.sqlite.prepare(`SELECT id, node_id, state, line_node_id FROM memory_traces WHERE space_id = ? AND id = ?`).get(spaceId, id) as TraceRow | undefined;

/** Read to the end: the memory warms, the day counts, the trace is home. Safe to repeat. Null when there is no such trace. */
export async function collectTrace(ctx: AppContext, spaceId: string, id: number, nowMs = Date.now()): Promise<TraceCollected | null> {
  const h = ctx.handle;
  const row = find(h, spaceId, id);
  if (!row || row.state === "dismissed") return null;
  if (row.state === "waiting") {
    const visit = await tendGardenPlot(ctx, spaceId, { nodeId: row.node_id, mode: "visit", idempotencyKey: `trace:${id}` });
    if (!visit.ok) return null;
  }
  return h.sqlite.transaction((): TraceCollected => {
    const first =
      h.sqlite
        .prepare(`UPDATE memory_traces SET state = 'collected', collected_at = ?, collected_day = ? WHERE space_id = ? AND id = ? AND state = 'waiting'`)
        .run(new Date(nowMs).toISOString(), questDay(h, spaceId, nowMs), spaceId, id).changes === 1;
    // Reading earns nothing of its own; a new day's streak pays its usual bonus, as it does after a recall.
    const advanced = first && new StreakRepo(h, spaceId).touch().advanced;
    if (advanced) new EconomyRepo(h, spaceId).add(STREAK_DAY_BONUS);
    return { ok: true, nodeId: row.node_id, fuelEarned: advanced ? STREAK_DAY_BONUS : 0, streakAdvanced: advanced };
  })();
}

/** "How I see it now": one line per trace, kept as its own memory linked to the old one. */
export async function keepTraceLine(ctx: AppContext, spaceId: string, id: number, text: string): Promise<TraceLineKept | null> {
  const h = ctx.handle;
  const row = find(h, spaceId, id);
  if (!row || row.state !== "collected") return null;
  if (row.line_node_id !== null) return { ok: true, newNodeId: row.line_node_id, fuelEarned: 0 };
  const r = await tendGardenPlot(ctx, spaceId, { nodeId: row.node_id, mode: "line", text, idempotencyKey: `trace-line:${id}`, earn: EARN_TRACE_LINE });
  if (!r.ok) return null;
  h.sqlite
    .prepare(`UPDATE memory_traces SET line_node_id = ? WHERE space_id = ? AND id = ? AND line_node_id IS NULL`)
    .run(r.newNodeId ?? null, spaceId, id);
  return { ok: true, newNodeId: r.newNodeId ?? null, fuelEarned: r.fuelEarned };
}

/** "Not this one": this memory never carries a trace again, and her scout leaves it alone too. */
export function dismissTrace(h: DbHandle, spaceId: string, id: number): boolean {
  return h.sqlite.prepare(`UPDATE memory_traces SET state = 'dismissed' WHERE space_id = ? AND id = ? AND state = 'waiting'`).run(spaceId, id).changes === 1;
}

/** What has come home, newest first, for the Book. */
export const tracesKept = (h: DbHandle, spaceId: string): TraceKept[] =>
  h.sqlite
    .prepare(
      `SELECT t.id, t.node_id AS nodeId, n.label FROM memory_traces t JOIN nodes n ON n.id = t.node_id AND n.space_id = t.space_id
       WHERE t.space_id = ? AND t.state = 'collected' AND n.deleted_at IS NULL ORDER BY t.collected_at DESC, t.id DESC LIMIT 60`,
    )
    .all(spaceId) as TraceKept[];

/** The Sunday recap's part: memories reread for a trace that week, and the lines written beside them. */
export function tracesBetween(h: DbHandle, spaceId: string, fromDay: string, toDay: string): { traces: RecapRef[]; seenNow: RecapRef[] } {
  const refs = (col: "node_id" | "line_node_id") =>
    h.sqlite
      .prepare(
        `SELECT n.id, n.label FROM memory_traces t JOIN nodes n ON n.id = t.${col} AND n.space_id = t.space_id
         WHERE t.space_id = ? AND t.state = 'collected' AND t.collected_day BETWEEN ? AND ? AND n.deleted_at IS NULL ORDER BY t.collected_at`,
      )
      .all(spaceId, fromDay, toDay) as RecapRef[];
  return { traces: refs("node_id"), seenNow: refs("line_node_id") };
}
