/**
 * The Sunday recap (docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §4). Built once per local week from records
 * the app already keeps, stored with the facts it showed, then delivered: the Inbox always, Telegram through the policy
 * boundary, and one push at 18:00 Sunday through the push outbox (shared daily cap, quiet hours). Reading pays nothing.
 */
import {
  CURRENT_KEYS,
  CURRENT_LABELS,
  FACTIONS,
  RECAP_PUSH_HOUR,
  RECAP_WEEKS_LISTED,
  STORY_ENTRY_BY_ID,
  beliefTide,
  factionStanding,
  moodForWeight,
  recapOpeningTemplate,
  scoreCurrentsDetailed,
  type MemoryLite,
  type RecapDay,
  type RecapLatest,
  type WeeklyRecap,
  type WeeklyRecapData,
} from "@brain/shared";
import type { AppContext } from "../context.js";
import type { DbHandle } from "../db/client.js";
import { localDay, localTime, spaceTimezone, type NotifyMeta } from "../agent/notify/policy.js";
import { moodPhrase } from "../agent/tools/weeklyReview.js";
import { getReflect } from "../society/society.js";
import { groundBetween } from "../station/ground.js";
import { checkinsBetween } from "../checkin/checkin.js";
import { NotificationsRepo } from "../repositories/notifications.repo.js";
import { dispatchPush, type PushDeliveryOptions } from "../push/outbox.js";
import { addDays, latestReadyWeek, nextReadyMs, recapWeek, type RecapWeek } from "./week.js";
import { tracesBetween } from "../traces/traces.js";
import { capsulesReadBetween } from "../capsules/capsules.js";

const iso = (ms: number) => new Date(ms).toISOString();
/** Timestamps written by CURRENT_TIMESTAMP use a space; ISO ones a T. Compare both as ISO. */
const T = (col: string) => `replace(${col}, ' ', 'T')`;
/** The user's own live memories (never the agent's, never actions or maps of content). */
const OWN = `space_id = @space AND deleted_at IS NULL AND merged_into IS NULL AND COALESCE(origin, '') <> 'agent'
  AND COALESCE(kind, '') NOT IN ('action', 'action_item') AND type <> 'moc'`;

interface Mem {
  id: number;
  label: string;
  content: string | null;
  w: number | null;
  importance: number | null;
  created_at: string;
  tags: string | null;
}

function memoriesIn(h: DbHandle, spaceId: string, fromMs: number, toMs: number): Mem[] {
  return h.sqlite
    .prepare(
      `SELECT id, label, content, emotional_weight AS w, importance, created_at, tags FROM nodes
       WHERE ${OWN} AND ${T("created_at")} >= @from AND ${T("created_at")} < @to ORDER BY created_at`,
    )
    .all({ space: spaceId, from: iso(fromMs), to: iso(toMs) }) as Mem[];
}

const isCheckin = (m: Mem) => (m.tags ?? "").includes('"check-in"');

function feel(h: DbHandle, spaceId: string, wk: RecapWeek, mems: Mem[], tz: string): WeeklyRecapData["feel"] {
  const chosen = checkinsBetween(h, spaceId, wk.weekStart, wk.weekEnd);
  const byDay = new Map<string, number[]>();
  for (const m of mems) {
    if (m.w === null) continue;
    const d = localDay(new Date(m.created_at.includes("T") ? m.created_at : `${m.created_at.replace(" ", "T")}Z`), tz);
    byDay.set(d, [...(byDay.get(d) ?? []), m.w]);
  }
  const days: RecapDay[] = [];
  for (let i = 0; i < 7; i++) {
    const day = addDays(wk.weekStart, i);
    const tap = chosen.get(day);
    if (tap) days.push({ day, mood: tap, chosen: true });
    else {
      const ws = byDay.get(day);
      days.push({ day, mood: ws?.length ? moodForWeight(ws.reduce((a, b) => a + b, 0) / ws.length) : null, chosen: false });
    }
  }
  const weighed = mems.filter((m) => m.w !== null);
  return { days, phrase: weighed.length ? moodPhrase(weighed) : null };
}

/** The older memory most of this week's new ones linked to: the part of the galaxy that grew most. */
function grewMost(h: DbHandle, spaceId: string, ids: number[], fromMs: number): WeeklyRecapData["kept"]["grewMost"] {
  if (ids.length < 2) return null;
  const marks = ids.map(() => "?").join(",");
  const row = h.sqlite
    .prepare(
      `SELECT n.id, n.label, COUNT(*) AS c FROM edges e
       JOIN nodes n ON n.id = CASE WHEN e.source IN (${marks}) THEN e.target ELSE e.source END
       WHERE e.space_id = ? AND (e.source IN (${marks}) OR e.target IN (${marks}))
         AND n.space_id = ? AND n.deleted_at IS NULL AND ${T("n.created_at")} < ?
       GROUP BY n.id ORDER BY c DESC, n.importance DESC LIMIT 1`,
    )
    .get(...ids, spaceId, ...ids, ...ids, spaceId, iso(fromMs)) as { id: number; label: string; c: number } | undefined;
  return row && row.c >= 2 ? { id: row.id, label: row.label } : null;
}

const count = (h: DbHandle, sql: string, args: unknown[]): number =>
  ((h.sqlite.prepare(sql).get(...args) as { n: number | null } | undefined)?.n ?? 0) || 0;

function society(h: DbHandle, spaceId: string, wk: RecapWeek, mems: Mem[]): WeeklyRecapData["society"] {
  if (!getReflect(h, spaceId)) return null;
  const before = memoriesIn(h, spaceId, wk.fromMs - 7 * 86_400_000, wk.fromMs);
  if (mems.length < 3 || before.length < 3) return null;
  const lite = (ms: Mem[]): MemoryLite[] => ms.map((m) => ({ text: `${m.label} ${(m.content ?? "").slice(0, 400)}`, weight: m.w }));
  const now = scoreCurrentsDetailed(lite(mems)).currents;
  const prev = scoreCurrentsDetailed(lite(before)).currents;
  const [bNow, bPrev] = [beliefTide(now), beliefTide(prev)];
  let best: { name: string; gain: number } | null = null;
  for (const f of FACTIONS) {
    const gain = factionStanding(f, now, bNow) - factionStanding(f, prev, bPrev);
    if (gain > 0.02 && (!best || gain > best.gain)) best = { name: f.name, gain };
  }
  if (!best) return null;
  const rose = [...CURRENT_KEYS].sort((a, b) => now[b] - prev[b] - (now[a] - prev[a]))[0]!;
  return { faction: best.name, why: `this week leaned toward ${CURRENT_LABELS[rose].name.toLowerCase()} (${CURRENT_LABELS[rose].blurb}).` };
}

function question(h: DbHandle, spaceId: string, standout: { id: number; label: string } | null): WeeklyRecapData["question"] {
  const open = h.sqlite
    .prepare(`SELECT question FROM inquiries WHERE space_id = ? AND status = 'open' ORDER BY id DESC LIMIT 1`)
    .get(spaceId) as { question: string } | undefined;
  if (open) return { text: open.question, nodeId: null };
  if (standout) return { text: `What do you want to carry forward from “${standout.label}” into this week?`, nodeId: standout.id };
  return { text: "What is one thing you'd like this week to hold?", nodeId: null };
}

/** The week's facts, read from records. Pure reads; never writes. */
export function gatherWeek(h: DbHandle, spaceId: string, wk: RecapWeek): WeeklyRecapData {
  const tz = spaceTimezone(h.sqlite, spaceId);
  const space = spaceId;
  const from = iso(wk.fromMs);
  const to = iso(wk.readyMs);
  const mems = memoriesIn(h, spaceId, wk.fromMs, wk.readyMs);
  const notTaps = mems.filter((m) => !isCheckin(m));
  const top = [...notTaps].sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0))[0];
  const standout = top ? { id: top.id, label: top.label } : null;

  const journeys = h.sqlite
    .prepare(
      `SELECT j.id, j.title, j.status, j.updated_at, COUNT(c.id) AS done FROM journeys j
       LEFT JOIN journey_mission_completions c ON c.journey_id = j.id AND c.space_id = j.space_id
         AND ${T("c.completed_at")} >= @from AND ${T("c.completed_at")} < @to
       WHERE j.space_id = @space GROUP BY j.id`,
    )
    .all({ space, from, to }) as { id: number; title: string; status: string; updated_at: string; done: number }[];
  const moved = journeys
    .map((j) => {
      const u = j.updated_at.replace(" ", "T");
      return { id: j.id, title: j.title, done: j.done, finished: j.status === "done" && u >= from && u < to };
    })
    .filter((j) => j.done > 0 || j.finished);

  const worlds = (
    h.sqlite
      .prepare(
        `SELECT DISTINCT destination FROM travel_journeys WHERE space_id = ? AND state = 'arrived' AND destination <> 'home'
         AND ${T("arrived_at")} >= ? AND ${T("arrived_at")} < ?`,
      )
      .all(spaceId, from, to) as { destination: string }[]
  ).map((r) => worldName(r.destination));
  const book = (
    h.sqlite
      .prepare(`SELECT entry_id FROM story_finds WHERE space_id = ? AND ${T("found_at")} >= ? AND ${T("found_at")} < ? ORDER BY found_at`)
      .all(spaceId, from, to) as { entry_id: string }[]
  )
    .map((r) => STORY_ENTRY_BY_ID.get(r.entry_id))
    .filter((e) => e && !e.retired)
    .map((e) => e!.title);

  return {
    weekStart: wk.weekStart,
    weekEnd: wk.weekEnd,
    feel: feel(h, spaceId, wk, mems, tz),
    kept: {
      count: mems.length,
      standout,
      grewMost: grewMost(h, spaceId, mems.map((m) => m.id), wk.fromMs),
      returned: capsulesReadBetween(h, spaceId, from, to),
    },
    lookingBack: {
      recalls: count(
        h,
        `SELECT COUNT(DISTINCT node_id) AS n FROM review_grade_attempts WHERE space_id = ? AND ${T("created_at")} >= ? AND ${T("created_at")} < ?`,
        [spaceId, from, to],
      ),
      links: count(
        h,
        `SELECT SUM(count) AS n FROM daily_earn_counts WHERE space_id = ? AND kind = 'link' AND day >= ? AND day <= ?`,
        [spaceId, wk.weekStart, wk.weekEnd],
      ),
      tended: count(
        h,
        `SELECT COUNT(*) AS n FROM nodes WHERE space_id = ? AND deleted_at IS NULL AND ${T("last_tended_at")} >= ? AND ${T("last_tended_at")} < ?`,
        [spaceId, from, to],
      ),
      ...tracesBetween(h, spaceId, wk.weekStart, wk.weekEnd),
    },
    moved: { journeys: moved },
    her: {
      trips: count(h, `SELECT COUNT(*) AS n FROM scout_trips WHERE space_id = ? AND ended_at >= ? AND ended_at < ?`, [spaceId, from, to]),
      finds: count(
        h,
        `SELECT COUNT(*) AS n FROM scout_finds WHERE space_id = ? AND dismissed = 0 AND found_at >= ? AND found_at < ?`,
        [spaceId, from, to],
      ),
      lumen: count(
        h,
        `SELECT SUM(delta) AS n FROM lumen_ledger WHERE space_id = ? AND delta > 0 AND created_at >= ? AND created_at < ?`,
        [spaceId, from, to],
      ),
      worlds,
      book,
    },
    society: society(h, spaceId, wk, notTaps),
    ground: groundBetween(h, spaceId, wk.fromMs, wk.readyMs),
    question: question(h, spaceId, standout),
  };
}

/** "great-station" → "the Great Station". Worlds named in prose. */
export function worldName(key: string): string {
  const special: Record<string, string> = { "quiet-archive": "Quiet/Archive", scale: "Scale", people: "the People world", eternity: "Eternity" };
  return special[key] ?? `the ${key.split("-").map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ")}`;
}

/** At most one model call: Soumaya's opening, from the week's facts and its standout memories. Falls back to the template. */
async function voiceOpening(ctx: AppContext, spaceId: string, data: WeeklyRecapData, mems: Mem[]): Promise<string> {
  const fallback = recapOpeningTemplate(data);
  if (!ctx.llm.available || ctx.usage?.overBudget?.()) return fallback;
  try {
    const highlights = [...mems]
      .filter((m) => !isCheckin(m))
      .sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0))
      .slice(0, 8)
      .map((m) => ({ label: m.label, content: m.content ?? "" }));
    const facts = [
      "Write the OPENING of the user's Sunday recap: two or three warm sentences in your own voice, looking back on their week.",
      "Only mention what is in these facts and memories. No numbers, no scores, no advice, no questions (the recap asks its own).",
      data.feel.phrase ? `How the week felt: ${data.feel.phrase}.` : "",
      data.moved.journeys.length ? `Journeys that moved: ${data.moved.journeys.map((j) => j.title).join(", ")}.` : "",
      data.kept.standout ? `The memory that stands out: ${data.kept.standout.label}.` : "",
    ].filter(Boolean);
    const voiced = await ctx.llm.generateDailyLog(highlights, facts);
    const text = voiced?.trim();
    return text && text.length > 0 && text.length < 900 ? text : fallback;
  } catch {
    return fallback;
  }
}

interface RecapRow {
  week_start: string;
  built_at: string;
  data: string;
  opening: string;
  seen_at: string | null;
}

const toRecap = (r: RecapRow): WeeklyRecap => ({
  weekStart: r.week_start,
  builtAt: r.built_at,
  seen: r.seen_at !== null,
  opening: r.opening,
  data: JSON.parse(r.data) as WeeklyRecapData,
});

export function getRecap(h: DbHandle, spaceId: string, weekStart: string): WeeklyRecap | null {
  const r = h.sqlite
    .prepare(`SELECT week_start, built_at, data, opening, seen_at FROM weekly_recaps WHERE space_id = ? AND week_start = ?`)
    .get(spaceId, weekStart) as RecapRow | undefined;
  return r ? toRecap(r) : null;
}

export function listRecapWeeks(h: DbHandle, spaceId: string): { weekStart: string; seen: boolean }[] {
  return (
    h.sqlite
      .prepare(`SELECT week_start, seen_at FROM weekly_recaps WHERE space_id = ? ORDER BY week_start DESC LIMIT ?`)
      .all(spaceId, RECAP_WEEKS_LISTED) as { week_start: string; seen_at: string | null }[]
  ).map((r) => ({ weekStart: r.week_start, seen: r.seen_at !== null }));
}

export function markRecapSeen(h: DbHandle, spaceId: string, weekStart: string): boolean {
  return (
    h.sqlite
      .prepare(`UPDATE weekly_recaps SET seen_at = COALESCE(seen_at, ?) WHERE space_id = ? AND week_start = ?`)
      .run(iso(Date.now()), spaceId, weekStart).changes > 0
  );
}

/** In-flight builds, so a request and the tick never build the same week twice (and never pay for two model calls). */
const building = new Map<string, Promise<WeeklyRecap>>();

/** The latest ready week's recap, built now if it has not been. Built once; later reads use the stored copy. */
export async function ensureRecap(ctx: AppContext, spaceId: string, nowMs = Date.now()): Promise<WeeklyRecap> {
  const h = ctx.handle;
  const tz = spaceTimezone(h.sqlite, spaceId);
  const wk = latestReadyWeek(nowMs, tz);
  const have = getRecap(h, spaceId, wk.weekStart);
  if (have) return have;
  const key = `${spaceId}:${wk.weekStart}`;
  const inFlight = building.get(key);
  if (inFlight) return inFlight;
  const job = (async () => {
    const data = gatherWeek(h, spaceId, wk);
    const opening = await voiceOpening(ctx, spaceId, data, memoriesIn(h, spaceId, wk.fromMs, wk.readyMs));
    h.sqlite
      .prepare(`INSERT OR IGNORE INTO weekly_recaps (space_id, week_start, data, opening) VALUES (?, ?, ?, ?)`)
      .run(spaceId, wk.weekStart, JSON.stringify(data), opening);
    return getRecap(h, spaceId, wk.weekStart)!;
  })().finally(() => building.delete(key));
  building.set(key, job);
  return job;
}

/** For GET /api/recap/latest: the latest built recap if its week is ready (building it lazily), else when the next is ready. */
export async function latestRecap(ctx: AppContext, spaceId: string, nowMs = Date.now()): Promise<RecapLatest> {
  const tz = spaceTimezone(ctx.handle.sqlite, spaceId);
  // A brain with no memories at all before the week ended has nothing to look back on yet.
  const wk = latestReadyWeek(nowMs, tz);
  const any = count(ctx.handle, `SELECT COUNT(*) AS n FROM nodes WHERE space_id = ? AND ${T("created_at")} < ?`, [spaceId, iso(wk.readyMs)]);
  if (any === 0) return { ready: false, readyAt: iso(nextReadyMs(nowMs, tz)), recap: null };
  return { ready: true, recap: await ensureRecap(ctx, spaceId, nowMs) };
}

export interface RecapDeliveryDeps {
  /** Telegram through the policy boundary (absent without a bot token). */
  notify?: (spaceId: string, text: string, meta: NotifyMeta) => Promise<unknown>;
  push?: PushDeliveryOptions;
}

/**
 * Run from the minute tick. From Sunday 17:00 local: build the week's recap (once) and put it in the Inbox (once, deduped)
 * and on Telegram. From 18:00: one push, if push is on (the outbox dedups it per local day). Before Sunday 17:00: nothing.
 */
export async function runSundayRecap(ctx: AppContext, spaceId: string, deps: RecapDeliveryDeps = {}, nowMs = Date.now()): Promise<string | null> {
  const h = ctx.handle;
  const tz = spaceTimezone(h.sqlite, spaceId);
  const wk = recapWeek(latestReadyWeek(nowMs, tz).weekStart, tz);
  // Only on the Sunday evening itself (and the day after, if the server was down): never a late recap a week on.
  if (nowMs - wk.readyMs > 36 * 3_600_000) return null;
  const latest = await latestRecap(ctx, spaceId, nowMs);
  if (!latest.ready) return null;
  const recap = latest.recap;
  const inbox = new NotificationsRepo(h, spaceId);
  const text = `🗓️ Your week is ready. ${recap.opening}`;
  const rec = inbox.record({ source: "recap", text, icon: "🗓️", dedupeKey: `recap:${recap.weekStart}` });
  if (rec && deps.notify) {
    try {
      await deps.notify(spaceId, text, { tool: "sunday_recap", occurrenceId: `week:${recap.weekStart}` });
    } catch {
      /* no linked chat: the Inbox has it */
    }
  }
  const sunday = localDay(new Date(nowMs), tz) === wk.weekEnd;
  if (sunday && Number(localTime(new Date(nowMs), tz).slice(0, 2)) >= RECAP_PUSH_HOUR && !recap.seen) {
    try {
      await dispatchPush(
        h,
        spaceId,
        { title: "Your week is ready", body: "How it felt, what you kept, and one question for the week ahead.", url: "/" },
        { tool: "sunday_recap", occurrenceId: `week:${recap.weekStart}` },
        { ...deps.push, now: new Date(nowMs) },
      );
    } catch {
      /* push is best-effort */
    }
  }
  return rec ? "delivered" : "already delivered";
}
