/**
 * Faction ground (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §4): a lasting record of what you chose to do for a
 * faction. It only ever grows — never while you are away, never from what you wrote — so it is a record, not a mood or a verdict.
 * The server keeps the rows; everything the Society panel, the Chronicle and the Sunday recap say is worded here, from one count.
 */
import { FACTIONS, faction, type FactionId } from "./society.js";
import type { FavourKind } from "./stationVisitors.js";

/** Where a piece of ground came from. Only favours for now; fleet defence and the Commission Board come later. */
export type GroundSource = "favour";

export interface FactionGround {
  faction: FactionId;
  /** Every time, ever. */
  times: number;
  /** In the last seven days. */
  thisWeek: number;
  /** The newest, or null if never. */
  lastAt: string | null;
}

/** A small mark per faction (shape, so the name never rides on colour alone). One copy, for every screen. */
export const FACTION_MARK: Readonly<Record<FactionId, string>> = { choir: "♪", "open-hand": "✋", ledger: "◈", undertow: "≈", wardens: "⛨" };

/** "The Open Hand" → "the Open Hand", for mid-sentence. */
export const factionMid = (id: FactionId): string => (faction(id)?.name ?? id).replace(/^The /, "the ");

export function timesWords(n: number): string {
  if (n === 1) return "once";
  if (n === 2) return "twice";
  return `${n} times`;
}

/** The Society panel's line for one faction. Words beside a mark, never a bar alone. */
export function groundWords(g: Pick<FactionGround, "faction" | "times">): string {
  if (g.times <= 0) return `You haven't stood with ${factionMid(g.faction)} yet.`;
  return `You've stood with ${factionMid(g.faction)} ${timesWords(g.times)}.`;
}

/** Every faction, in the canon order, with no ground yet. */
export const NO_GROUND: readonly FactionGround[] = FACTIONS.map((f) => ({ faction: f.id, times: 0, thisWeek: 0, lastAt: null }));

/** What you did, for the Chronicle's cause line. */
export const GROUND_DEED: Readonly<Record<FavourKind, string>> = {
  recall: "You looked back at the memory that drew them.",
  warm: "You warmed the memory that drew them.",
  connect: "You linked the memory that drew them to another.",
  write: "You wrote a line about the memory that drew them.",
};

/** The Chronicle's line for one kept favour. */
export const groundChronicleLine = (id: FactionId): string => `You kept their favour. ${factionMid(id).replace(/^the/, "The")} has a little more ground in your galaxy.`;

/** The Sunday recap's line for the week (empty when nothing moved: a section never says zero). */
export function groundRecapLines(week: readonly { faction: FactionId; times: number }[]): string[] {
  return week.filter((g) => g.times > 0).map((g) => `You stood with ${factionMid(g.faction)} ${timesWords(g.times)} this week.`);
}
