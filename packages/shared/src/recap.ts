import { capsuleDayWords } from "./capsules.js";
import { groundRecapLines } from "./factionGround.js";
import type { FactionId } from "./society.js";
/**
 * The Sunday recap (docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §4). The data is the facts the recap showed,
 * stored with it so an old week reads as it was. Words come from `recapSectionLines` (offline, always) and an optional
 * opening paragraph in Soumaya's voice (one model call at most, made when it is built).
 */
import { CHECKIN_WORD, type CheckinMood } from "./checkin.js";

/** Ready from Sunday 17:00 in the brain's own time zone; its push (if push is on) from 18:00. */
export const RECAP_READY_HOUR = 17;
export const RECAP_PUSH_HOUR = 18;
/** How many past weeks the list keeps offering. */
export const RECAP_WEEKS_LISTED = 52;

export interface RecapDay {
  /** Local day, YYYY-MM-DD (Monday first). */
  day: string;
  /** The day's feeling, or null for a day with nothing at all. */
  mood: CheckinMood | null;
  /** True when it was chosen with the mood tap; false when read from that day's memories (drawn outlined). */
  chosen: boolean;
}

export interface RecapRef {
  id: number;
  label: string;
}

export interface WeeklyRecapData {
  weekStart: string;
  weekEnd: string;
  feel: { days: RecapDay[]; phrase: string | null };
  /** `returned` (days things set down in the Quiet were written, for those that came back this week) came later. */
  kept: { count: number; standout: RecapRef | null; grewMost: RecapRef | null; returned?: string[] };
  /** `traces` and `seenNow` came later, so weeks recorded before them have neither. */
  lookingBack: { recalls: number; links: number; tended: number; traces?: RecapRef[]; seenNow?: RecapRef[] };
  moved: { journeys: { id: number; title: string; done: number; finished: boolean }[] };
  her: { trips: number; finds: number; lumen: number; worlds: string[]; book: string[] };
  society: { faction: string; why: string } | null;
  /** Faction ground gained this week (what you did, not what you wrote). Absent on a recap built before it existed. */
  ground?: { faction: FactionId; times: number }[];
  question: { text: string; nodeId: number | null } | null;
}

export interface WeeklyRecap {
  weekStart: string;
  builtAt: string;
  seen: boolean;
  /** Soumaya's opening paragraph: her own words when a model wrote it, else the offline template. */
  opening: string;
  data: WeeklyRecapData;
}

export type RecapLatest = { ready: true; recap: WeeklyRecap } | { ready: false; readyAt: string; recap: null };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The seven marks' words, Monday to Sunday (a day with nothing has none). */
export const recapDayWord = (d: RecapDay): string => (d.mood ? CHECKIN_WORD[d.mood] : "");

/** Each section as plain lines; a section with nothing to say returns no lines and is left out (never a zero). */
export function recapSectionLines(d: WeeklyRecapData): Record<"kept" | "lookingBack" | "moved" | "her" | "society", string[]> {
  const kept: string[] = [];
  if (d.kept.count > 0) kept.push(`You kept ${plural(d.kept.count, "new memory", "new memories")}.`);
  if (d.kept.standout) kept.push(`The one that stands out: “${d.kept.standout.label}”.`);
  if (d.kept.grewMost) kept.push(`The part of your galaxy that grew most is around “${d.kept.grewMost.label}”.`);
  for (const day of d.kept.returned ?? []) kept.push(`The Archivist returned what you set down on ${capsuleDayWords(day)}.`);

  const lookingBack: string[] = [];
  if (d.lookingBack.recalls > 0) lookingBack.push(`You came back to ${plural(d.lookingBack.recalls, "memory", "memories")} to recall them.`);
  if (d.lookingBack.links > 0) lookingBack.push(`You joined ${plural(d.lookingBack.links, "pair")} of memories yourself.`);
  if (d.lookingBack.tended > 0) lookingBack.push(`You tended ${plural(d.lookingBack.tended, "memory", "memories")} in the garden.`);
  for (const t of d.lookingBack.traces ?? []) lookingBack.push(`You reread “${t.label}”, and something of hers came home.`);
  for (const l of d.lookingBack.seenNow ?? []) lookingBack.push(`How you see it now: “${l.label}”`);

  const moved = d.moved.journeys.map((j) =>
    j.finished ? `♛ ${j.title}: finished this week.` : `${j.title}: ${plural(j.done, "step")} done.`,
  );

  const her: string[] = [];
  if (d.her.trips > 0) her.push(`She went scouting ${d.her.trips === 1 ? "once" : `${d.her.trips} times`}${d.her.finds > 0 ? ` and brought back ${plural(d.her.finds, "find")}` : ""}.`);
  if (d.her.lumen > 0) her.push(`Her light grew by ${d.her.lumen} Lumen.`);
  if (d.her.worlds.length) her.push(`You travelled to ${listWords(d.her.worlds)}.`);
  // The Book never counts: entries are named, never numbered.
  if (d.her.book.length) her.push(`The Book gained ${listWords(d.her.book.map((t) => `“${t}”`))}.`);

  // "Ground" is kept for what you did (step 3 §4); the reading of your memories only draws a faction nearer.
  const society = d.society ? [`${d.society.faction} drew nearer: ${d.society.why}`] : [];
  society.push(...groundRecapLines(d.ground ?? []));
  return { kept, lookingBack, moved, her, society };
}

export function listWords(xs: readonly string[]): string {
  if (xs.length <= 1) return xs[0] ?? "";
  return `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

/** The offline opening, chosen from a few wordings by the week (so weeks don't read the same). */
export function recapOpeningTemplate(d: WeeklyRecapData): string {
  const n = d.kept.count;
  const seed = [...d.weekStart].reduce((a, c) => a + c.charCodeAt(0), 0) % 3;
  if (n === 0) {
    return [
      "A quiet week. Nothing needs catching up on. Here is what did happen.",
      "You kept to yourself this week, and that is fine. A few things still moved.",
      "No new memories this week. The galaxy kept your place.",
    ][seed]!;
  }
  const feel = d.feel.phrase ? ` ${d.feel.phrase}.` : "";
  return [
    `Here is your week.${feel}`,
    `Looking back over the last seven days.${feel}`,
    `Your week, gathered up.${feel}`,
  ][seed]!;
}
