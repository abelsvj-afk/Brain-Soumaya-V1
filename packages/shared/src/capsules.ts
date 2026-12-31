/**
 * Time capsules (docs/specs/time-capsules-2026-12-31.md). In the story, you set a thing down in the Quiet and the Archivist
 * keeps it unread until its day: a letter you write now, or a memory you give her for a while. A sealed letter is not a
 * memory (it lives in its own table, so nothing that reads memories can see it); it becomes one when you have read it.
 */

/** At least this many days ahead. */
export const CAPSULE_MIN_DAYS = 7;
/** At most this many years ahead. */
export const CAPSULE_MAX_YEARS = 10;
/** Set down at once, at most. */
export const CAPSULE_MAX_KEPT = 50;
/** Set down in one local day, at most: it is not a second inbox. */
export const CAPSULE_MAX_PER_DAY = 3;
/** A letter comes back from this local hour on its day. */
export const CAPSULE_OPENS_HOUR = 6;
export const CAPSULE_TAG = "capsule";
export const CAPSULE_BODY_MAX = 20_000;

/** letter: words written now. forward: a memory you already have, given to her for a while (it stays in view). */
export type CapsuleKind = "letter" | "forward";
export type CapsuleState = "sealed" | "waiting" | "read";

/** What the Book's "Set down" page shows: never a word of the letter. */
export interface CapsuleListed {
  id: number;
  kind: CapsuleKind;
  state: "sealed" | "waiting";
  sealedDay: string;
  /** Null when it waits for a Journey instead of a date. */
  opensDay: string | null;
  /** The Journey it waits for (its title only), if any. */
  journey: { id: number; title: string } | null;
}

/** One that has come back, for the reading sheet. */
export interface CapsuleWaiting {
  id: number;
  kind: CapsuleKind;
  sealedDay: string;
  label: string;
  content: string;
  /** When it was written (a letter) or when the memory happened (a memory sent forward). */
  createdAt: string;
  /** The memory a sent-forward capsule carries; null for a letter until it is read. */
  nodeId: number | null;
}

export interface CapsuleRead {
  ok: true;
  /** The memory it now is. */
  nodeId: number;
}

/** Where it opens: a local day, or when a Journey is marked done. */
export type CapsuleWhen = { day: string } | { journeyId: number };

export interface CapsuleSealBody {
  when: CapsuleWhen;
  /** A letter: its words. */
  text?: string;
  /** Send forward: the memory. */
  nodeId?: number;
}

export interface CapsuleSealed {
  ok: true;
  id: number;
  opensDay: string | null;
  fuelEarned: number;
  streakAdvanced: boolean;
}

export type CapsuleRefusal =
  | "too-soon"
  | "too-far"
  | "too-many"
  | "too-many-today"
  | "no-such-memory"
  | "no-such-journey"
  | "already-forward";

/** Plain words for a refusal, in the story's voice. */
export const CAPSULE_REFUSAL_WORDS: Record<CapsuleRefusal, string> = {
  "too-soon": `The Archivist keeps things for at least ${CAPSULE_MIN_DAYS} days.`,
  "too-far": `She keeps things for up to ${CAPSULE_MAX_YEARS} years.`,
  "too-many": "Her shelves for you are full. Ask for one back first.",
  "too-many-today": "That's enough set down for one day. She'll take more tomorrow.",
  "no-such-memory": "That memory isn't here any more.",
  "no-such-journey": "That Journey isn't here any more.",
  "already-forward": "She already has that memory for you.",
};

const DAY_MS = 86_400_000;

/** YYYY-MM-DD plus n days (calendar arithmetic, no time zone). */
export function capsuleAddDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d) + n * DAY_MS).toISOString().slice(0, 10);
}

/** The same date n years on (29 Feb falls back to 28 Feb). */
export function capsuleAddYears(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y + n, m, 0)).getUTCDate();
  return `${String(y + n).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** n calendar months on, clamped to the month's last day. */
export function capsuleAddMonths(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const idx = y * 12 + (m - 1) + n;
  const ny = Math.floor(idx / 12);
  const nm = (idx % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${String(ny).padStart(4, "0")}-${String(nm).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** The earliest and latest day a capsule set down on `today` may open. */
export function capsuleWindow(today: string): { min: string; max: string } {
  return { min: capsuleAddDays(today, CAPSULE_MIN_DAYS), max: capsuleAddYears(today, CAPSULE_MAX_YEARS) };
}

/** Null when `day` is an allowed opening day for something set down `today`. */
export function capsuleDayProblem(day: string, today: string): "too-soon" | "too-far" | null {
  const { min, max } = capsuleWindow(today);
  if (day < min) return "too-soon";
  if (day > max) return "too-far";
  return null;
}

/** The quick choices in Add (spec §1, §0): a month, six months, a year. "Pick a date" and "When this Journey ends" are separate. */
export function capsuleQuickDays(today: string): { key: "month" | "half" | "year"; label: string; day: string }[] {
  return [
    { key: "month", label: "In a month", day: capsuleAddMonths(today, 1) },
    { key: "half", label: "In six months", day: capsuleAddMonths(today, 6) },
    { key: "year", label: "This day next year", day: capsuleAddYears(today, 1) },
  ];
}

/** "4 July 2027" for a local day, written in UTC so the day never shifts. */
export function capsuleDayWords(day: string): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
