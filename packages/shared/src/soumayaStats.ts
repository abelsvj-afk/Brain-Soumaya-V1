/**
 * Lumen and her stats: the first playable slice (spec docs/specs/lumen-and-her-stats-2026-12-31.md, from the Dec 30
 * gamification plan). One definition for the server (what a level costs, what it changes in her scout trips) and the web
 * (what her stat screen says). Nothing here touches the ship: these stats shape her light when she goes out alone.
 */

export type SoumayaStat = "swift" | "hold" | "reach" | "rekindle" | "sense";
export type SoumayaSkill = "thread" | "flare" | "echo";

export const SOUMAYA_STATS: readonly SoumayaStat[] = ["swift", "hold", "reach", "rekindle", "sense"];
export const SOUMAYA_SKILLS: readonly SoumayaSkill[] = ["thread", "flare", "echo"];

export const STAT_MAX_LEVEL = 10;
/** Each level moves its number this share of today's value. */
export const STAT_STEP = 0.04;
/** The plan's cap that keeps her small and slow: no stat, from any source, moves its number further than this. */
export const STAT_CAP = 0.4;
/**
 * Her build (owner, 2027-01-01: builds must differ). Her light holds this many levels across all her stats, half of the
 * 40 the four open stats could take, so raising one means leaving another low. Levels already bought stay; a brain that
 * is somehow over the budget keeps its levels and simply can't raise more. When Sense opens with expeditions, the
 * budget grows with it (plan: respec comes later, not in this slice).
 */
export const STAT_BUDGET = 20;

/** How many levels her build has placed. */
export function levelsUsed(levels: Readonly<Partial<Record<SoumayaStat, number>>>): number {
  return SOUMAYA_STATS.reduce((n, s) => n + Math.max(0, Math.floor(levels[s] ?? 0)), 0);
}

/**
 * Stats that have something real to change today. Sense raises her odds of a find, but her finds are not chance yet
 * (they follow the world she visits), so it waits for expeditions rather than taking Lumen for nothing.
 */
export const STAT_RAISABLE: Readonly<Record<SoumayaStat, boolean>> = { swift: true, hold: true, reach: true, rekindle: true, sense: false };

export const STAT_NAMES: Readonly<Record<SoumayaStat, string>> = { swift: "Swift", hold: "Hold", reach: "Reach", rekindle: "Rekindle", sense: "Sense" };
export const STAT_ABOUT: Readonly<Record<SoumayaStat, string>> = {
  swift: "How fast her light flies between worlds.",
  hold: "How long she holds together out there.",
  reach: "How far she can go before she tires into a drift.",
  rekindle: "How fast she brightens again back aboard.",
  sense: "Her odds of bringing something back. Opens with expeditions.",
};

/** Lumen to go from `level` to `level + 1`. */
export function statCost(level: number): number {
  return 5 * (Math.max(0, Math.floor(level)) + 1);
}

/** How far a stat at this level moves its number (0 to STAT_CAP). Later sources (faction, stance, Keeps) add here, under the cap. */
export function statShare(level: number, extra = 0): number {
  const l = Math.min(STAT_MAX_LEVEL, Math.max(0, Math.floor(level)));
  return Math.min(STAT_CAP, Math.max(0, l * STAT_STEP + extra));
}

/** Today's scout numbers (server/src/soumaya/scout.ts and shared/src/scout.ts), so the effect lines can name real units. */
export const SCOUT_BASE = { stayMs: 60 * 60_000, restMs: 30 * 60_000, reserveMax: 30, reservePerHour: 1 } as const;

export interface ScoutNumbers {
  /** Multiplies trip time: 1 today, 0.6 at the cap. */
  travelFactor: number;
  stayMs: number;
  restMs: number;
  reserveMax: number;
  reservePerHour: number;
}

export type StatLevels = Readonly<Record<SoumayaStat, number>>;
export const NO_LEVELS: StatLevels = { swift: 0, hold: 0, reach: 0, rekindle: 0, sense: 0 };

/** Her scout numbers for these levels. Trips already under way keep the numbers they started with. */
export function scoutNumbers(levels: StatLevels): ScoutNumbers {
  const s = (k: SoumayaStat) => statShare(levels[k] ?? 0);
  return {
    travelFactor: 1 - s("swift"),
    stayMs: Math.round(SCOUT_BASE.stayMs * (1 + s("hold"))),
    restMs: Math.round(SCOUT_BASE.restMs * (1 - s("rekindle"))),
    reserveMax: Math.round(SCOUT_BASE.reserveMax * (1 + s("reach"))),
    reservePerHour: SCOUT_BASE.reservePerHour * (1 + s("rekindle")),
  };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const mins = (ms: number) => {
  const m = Math.round(ms / 60_000);
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;
};

/** One plain line on what the stat does at this level, in real units. */
export function statEffect(stat: SoumayaStat, level: number): string {
  const share = statShare(level);
  const n = scoutNumbers({ ...NO_LEVELS, [stat]: level });
  switch (stat) {
    case "swift":
      return share === 0 ? "Trips take their usual time." : `Trips ${pct(share)} shorter.`;
    case "hold":
      return `She stays ${mins(n.stayMs)} in a world.`;
    case "reach":
      return `Her reserve holds ${n.reserveMax}.`;
    case "rekindle":
      return `She rests ${mins(n.restMs)} between trips and refills ${n.reservePerHour.toFixed(n.reservePerHour % 1 ? 2 : 0)} an hour.`;
    case "sense":
      return "Waits for expeditions.";
  }
}

// ── Lumen earnings (spec §3) ────────────────────────────────────────────

/** Nothing before this is paid, so an old brain doesn't start with a pile it never played for. */
export const LUMEN_START_ISO = "2026-12-31T00:00:00.000Z";
export const LUMEN_FIRST_MEMORY = 1;
export const LUMEN_TRIP_HOME = 3;
export const LUMEN_TRIP_FIND = 2;
export const LUMEN_STREAK_MILESTONES: readonly { days: number; lumen: number }[] = [
  { days: 7, lumen: 10 },
  { days: 30, lumen: 25 },
  { days: 100, lumen: 60 },
  { days: 365, lumen: 150 },
];

/** How long after a raise it can still be undone. */
export const STAT_UNDO_MS = 10_000;

// ── Skills (spec §5): ranks from habits on distinct days; Lumen never buys one ──

export const SKILL_RANK_DAYS: readonly number[] = [3, 7, 15, 30, 60];
export const SKILL_NAMES: Readonly<Record<SoumayaSkill, string>> = { thread: "Thread", flare: "Flare", echo: "Echo" };
export const SKILL_HABIT: Readonly<Record<SoumayaSkill, string>> = {
  thread: "link memories yourself",
  flare: "recall a memory",
  echo: "write in depth",
};
const ROMAN = ["", "I", "II", "III", "IV", "V"];

export function skillRank(days: number): number {
  return SKILL_RANK_DAYS.filter((d) => days >= d).length;
}
export const rankName = (rank: number): string => (rank <= 0 ? "Not yet learned" : `Rank ${ROMAN[rank]}`);

/** "link memories yourself on 4 more days", or the top rank's line. */
export function nextRankLine(skill: SoumayaSkill, days: number): string {
  const next = SKILL_RANK_DAYS.find((d) => d > days);
  if (next === undefined) return "Her highest rank.";
  const left = next - days;
  return `${SKILL_HABIT[skill][0]!.toUpperCase()}${SKILL_HABIT[skill].slice(1)} on ${left} more ${left === 1 ? "day" : "days"}.`;
}

/** A long entry counts toward Echo. */
export const ECHO_MIN_CHARS = 400;

// ── The growth view the server returns ──────────────────────────────────

export interface GrowthStat {
  stat: SoumayaStat;
  level: number;
  raisable: boolean;
  /** Lumen for the next level; null at the top or when it can't be raised yet. */
  nextCost: number | null;
  effect: string;
}

export interface GrowthSkill {
  skill: SoumayaSkill;
  days: number;
  rank: number;
  next: string;
}

export interface GrowthView {
  lumen: number;
  stats: GrowthStat[];
  skills: GrowthSkill[];
  /** The last raise, while it can still be undone. */
  undo: { stat: SoumayaStat; untilMs: number } | null;
  /** Levels her build has placed, of the STAT_BUDGET her light can hold. */
  budget: { used: number; total: number };
}
