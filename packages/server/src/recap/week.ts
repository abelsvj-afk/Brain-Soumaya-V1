/** Local-week arithmetic for the Sunday recap, in the brain's own time zone. Pure. */
import { RECAP_READY_HOUR } from "@brain/shared";
import { localDay } from "../agent/notify/policy.js";

const DAY_MS = 86_400_000;

/** The UTC instant of a local wall-clock time (day YYYY-MM-DD, hour) in `tz`. Exact across DST (two corrections). */
export function zonedInstant(day: string, hour: number, tz: string): number {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const wall = Date.UTC(y, m - 1, d, hour);
  let t = wall;
  for (let i = 0; i < 2; i++) t = wall - (asUtc(t, tz) - t);
  return t;
}

function asUtc(ms: number, tz: string): number {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ms));
  const g = (k: string) => Number(p.find((x) => x.type === k)?.value);
  return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"));
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d) + n * DAY_MS).toISOString().slice(0, 10);
}

/** The Monday (local) of the week holding `nowMs`. */
export function weekStartOf(nowMs: number, tz: string): string {
  const today = localDay(new Date(nowMs), tz);
  const [y, m, d] = today.split("-").map(Number) as [number, number, number];
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return addDays(today, -((dow + 6) % 7));
}

export interface RecapWeek {
  weekStart: string;
  /** That week's Sunday. */
  weekEnd: string;
  /** Monday 00:00 local, as an instant. */
  fromMs: number;
  /** Sunday 17:00 local: the recap covers up to here and is ready from here. */
  readyMs: number;
}

export function recapWeek(weekStart: string, tz: string): RecapWeek {
  const weekEnd = addDays(weekStart, 6);
  return { weekStart, weekEnd, fromMs: zonedInstant(weekStart, 0, tz), readyMs: zonedInstant(weekEnd, RECAP_READY_HOUR, tz) };
}

/** The latest week whose recap is ready at `nowMs` (this week from Sunday 17:00, otherwise last week). */
export function latestReadyWeek(nowMs: number, tz: string): RecapWeek {
  const thisWeek = recapWeek(weekStartOf(nowMs, tz), tz);
  return nowMs >= thisWeek.readyMs ? thisWeek : recapWeek(addDays(thisWeek.weekStart, -7), tz);
}

/** When the next recap becomes ready. */
export function nextReadyMs(nowMs: number, tz: string): number {
  const thisWeek = recapWeek(weekStartOf(nowMs, tz), tz);
  return nowMs < thisWeek.readyMs ? thisWeek.readyMs : recapWeek(addDays(thisWeek.weekStart, 7), tz).readyMs;
}
