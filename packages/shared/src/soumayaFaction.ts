/**
 * Soumaya's faction and its gift (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §2, §2b, §2c).
 *
 * She stands with the faction the brain's own currents lean to most (the society's reading), stays at least 21 days,
 * and moves only when another faction has led hers by a clear margin on seven observed days in a row. While she stands
 * with one, its gift is on; a gift she leaves fades out over three weeks. Everything here is pure: the server keeps an
 * append-only log of what she did and works the strength of a gift out from it on every read. Nothing buffed is stored.
 */
import type { FactionId } from "./society.js";

export const FACTION_MIN_STAY_DAYS = 21;
export const FACTION_SWITCH_LEAD = 0.1;
export const FACTION_SWITCH_STREAK_DAYS = 7;
/** The society reading's confidence needed to join: about eight theme words across recent memories. */
export const FACTION_JOIN_CONFIDENCE = 0.5;

/** One gift, at full strength. Every field adds to the relic buff sum except `linkMultiplier`, which is "pays ×(1+x)". */
export interface FactionGift {
  reviewDelta?: number;
  linkMultiplier?: number;
  fuelCapDelta?: number;
  fuelRegenDelta?: number;
  discoveryDelta?: number;
  actionDoneDelta?: number;
  driftDelta?: number;
  /** Credits sell this much better (0.1 = 10%). Applied by the Society economy's `marketDay()`, never here. */
  creditsSellBonus?: number;
}

export const FACTION_GIFTS: Readonly<Record<FactionId, { gift: FactionGift; words: string }>> = {
  choir: { gift: { reviewDelta: 2 }, words: "Looking back pays 2 more" },
  "open-hand": { gift: { linkMultiplier: 1 }, words: "Each link you make pays double" },
  ledger: { gift: { fuelCapDelta: 25, fuelRegenDelta: 0.5, creditsSellBonus: 0.1 }, words: "Your tank holds 25 more and fills a little faster" },
  undertow: { gift: { discoveryDelta: 2 }, words: "Her finds pay 2 more" },
  wardens: { gift: { actionDoneDelta: 3, driftDelta: 1 }, words: "Clearing a task pays 3 more, a drift 1 more" },
};

/** Whole days from one brain-local day ("YYYY-MM-DD") to another. */
export function dayDiff(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** How strong a gift she has LEFT still is, by days since she switched (the plan's fade table). */
export function fadeStrength(daysSinceSwitch: number): number {
  if (daysSinceSwitch < 0) return 1;
  if (daysSinceSwitch < 7) return 2 / 3;
  if (daysSinceSwitch < 14) return 1 / 3;
  if (daysSinceSwitch < FACTION_MIN_STAY_DAYS) return 1 / 6;
  return 0;
}

/** Days left before a fading gift is gone (0 = gone). */
export const fadeDaysLeft = (daysSinceSwitch: number): number => Math.max(0, FACTION_MIN_STAY_DAYS - daysSinceSwitch);

/** The combined gift of her current faction (full) and the one she left (fading). The larger value wins per field. */
export function combinedGift(current: FactionId | null, previous: FactionId | null, daysSinceSwitch: number): Required<FactionGift> {
  const out: Required<FactionGift> = {
    reviewDelta: 0, linkMultiplier: 0, fuelCapDelta: 0, fuelRegenDelta: 0, discoveryDelta: 0, actionDoneDelta: 0, driftDelta: 0, creditsSellBonus: 0,
  };
  const take = (id: FactionId | null, s: number) => {
    if (!id || s <= 0) return;
    for (const [k, v] of Object.entries(FACTION_GIFTS[id].gift) as [keyof FactionGift, number][]) out[k] = Math.max(out[k], v * s);
  };
  take(current, 1);
  if (previous && previous !== current) take(previous, fadeStrength(daysSinceSwitch));
  // Whole-fuel gifts are paid in whole fuel; regen and multipliers keep their fraction.
  out.reviewDelta = Math.round(out.reviewDelta);
  out.fuelCapDelta = Math.round(out.fuelCapDelta);
  out.discoveryDelta = Math.round(out.discoveryDelta);
  out.actionDoneDelta = Math.round(out.actionDoneDelta);
  out.driftDelta = Math.round(out.driftDelta);
  out.fuelRegenDelta = Math.round(out.fuelRegenDelta * 100) / 100;
  return out;
}

export interface Standing {
  id: FactionId;
  standing: number;
}
export interface FactionWatch {
  day: string;
  challenger: FactionId | null;
  lead: number;
}

/** The faction that leads today; a tie goes to the one listed first (the society's own order). */
export function leaderOf(standings: readonly Standing[]): Standing | null {
  let best: Standing | null = null;
  for (const s of standings) if (!best || s.standing > best.standing) best = s;
  return best;
}

export type FactionDecision =
  | { kind: "join"; faction: FactionId }
  | { kind: "switch"; faction: FactionId }
  | { kind: "stay"; watch: FactionWatch }
  | { kind: "none" };

/**
 * What she does today. `recent` is her watch days so far (any order), not including today. A day with low confidence
 * never counts toward a switch: she stays put when the reading is unsure.
 */
export function decideFaction(input: {
  current: FactionId | null;
  sinceDay: string | null;
  today: string;
  standings: readonly Standing[];
  confidence: number;
  recent: readonly FactionWatch[];
}): FactionDecision {
  const lead = leaderOf(input.standings);
  if (!input.current) {
    if (lead && input.confidence >= FACTION_JOIN_CONFIDENCE) return { kind: "join", faction: lead.id };
    return { kind: "none" };
  }
  const mine = input.standings.find((s) => s.id === input.current)?.standing ?? 0;
  const sure = input.confidence >= FACTION_JOIN_CONFIDENCE;
  const challenger = sure && lead && lead.id !== input.current ? lead.id : null;
  const watch: FactionWatch = { day: input.today, challenger, lead: challenger && lead ? Math.round((lead.standing - mine) * 1000) / 1000 : 0 };
  if (!challenger || watch.lead < FACTION_SWITCH_LEAD) return { kind: "stay", watch };
  if (input.sinceDay && dayDiff(input.sinceDay, input.today) < FACTION_MIN_STAY_DAYS) return { kind: "stay", watch };
  // Seven observed days in a row by the calendar, today included, all led by the same faction by the margin.
  const byDay = new Map(input.recent.map((w) => [w.day, w]));
  for (let back = 1; back < FACTION_SWITCH_STREAK_DAYS; back++) {
    const d = new Date(Date.parse(`${input.today}T00:00:00Z`) - back * 86_400_000).toISOString().slice(0, 10);
    const w = byDay.get(d);
    if (!w || w.challenger !== challenger || w.lead < FACTION_SWITCH_LEAD) return { kind: "stay", watch };
  }
  return { kind: "switch", faction: challenger };
}

/** GET /api/soumaya/faction (the route contract). */
export interface FactionGiftView {
  faction: FactionId;
  name: string;
  words: string;
  /** null = full; otherwise days left before it is gone. */
  fadingDaysLeft: number | null;
}
export interface SoumayaFactionView {
  /** False when the Society's reflection is off: she is then unaligned by choice. */
  reflect: boolean;
  faction: { id: FactionId; name: string; since: string } | null;
  gifts: FactionGiftView[];
}
