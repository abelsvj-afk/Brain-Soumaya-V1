import { CURRENT_KEYS, CURRENT_LABELS, FACTIONS, type CurrentKey, type Currents, type FactionId, type SocietyDay } from "./society.js";

/**
 * What the Society panel says (docs/specs/society-upgrade-2026-12-31.md §3). Pure words from the day's numbers, shared so it is
 * unit-tested and the server could say the same. A MIRROR, NOT A VERDICT: none of it scores the person.
 */

// --- Standing, ranked (M1/M2): absolute standing is almost always "low", so the panel compares the factions to each other ---

export type RankWord = "leads" | "close behind" | "in the middle" | "faint here" | "evenly felt";

export interface RankedFaction {
  id: FactionId;
  standing: number;
  word: RankWord;
}

/** Gap to the leader under which a faction is "close behind". */
export const CLOSE_BEHIND = 0.06;
/** A spread smaller than this across all five and nobody leads. */
export const EVEN_SPREAD = 0.02;

export function rankFactions(s: SocietyDay): RankedFaction[] {
  const sorted = [...s.factions].sort((a, b) => b.standing - a.standing || FACTIONS.findIndex((f) => f.id === a.id) - FACTIONS.findIndex((f) => f.id === b.id));
  const top = sorted[0]?.standing ?? 0;
  const low = sorted[sorted.length - 1]?.standing ?? 0;
  if (top - low < EVEN_SPREAD) return sorted.map((f) => ({ id: f.id, standing: f.standing, word: "evenly felt" as const }));
  const mid = (top + low) / 2;
  return sorted.map((f, i) => ({
    id: f.id,
    standing: f.standing,
    word: i === 0 ? "leads" : top - f.standing <= CLOSE_BEHIND ? "close behind" : f.standing >= mid ? "in the middle" : "faint here",
  }));
}

export const factionName = (id: FactionId): string => FACTIONS.find((f) => f.id === id)?.name ?? id;

// --- The currents in words ---

export const currentWord = (v: number): string => (v >= 0.7 ? "strong" : v >= 0.45 ? "present" : v >= 0.25 ? "faint" : "quiet");

/** The two currents most present today, strongest first (only those at least faint). */
export function topCurrents(c: Currents, n = 2): CurrentKey[] {
  return [...CURRENT_KEYS].filter((k) => c[k] >= 0.25).sort((a, b) => c[b] - c[a]).slice(0, n);
}

const lower = (k: CurrentKey) => CURRENT_LABELS[k].name.toLowerCase();
const andList = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** The headline (Today page, first line). */
export function societyHeadline(s: SocietyDay): string {
  const ranked = rankFactions(s);
  const lead = ranked[0];
  const who = lead && lead.word === "leads" ? `${factionName(lead.id)} leads${ranked[1]?.word === "close behind" ? `, ${factionName(ranked[1].id)} close behind` : ""}.` : "No faction leads today.";
  if (!s.reflects) return `A neutral day across the worlds. ${who}`;
  const tops = topCurrents(s.currents);
  if (tops.length === 0) return `Your galaxy has been quiet on these themes lately. ${who}`;
  return `Your galaxy has carried ${andList(tops.map(lower))} lately. ${who}`;
}

/** M3: the colour swatch, captioned with what made it. */
export function colourCaption(s: SocietyDay): string {
  if (!s.reflects) return "A neutral colour: nothing of yours is being read.";
  const tops = topCurrents(s.currents);
  return tops.length === 0 ? "A pale colour today: no theme runs strong." : `Your galaxy's colour today comes mostly from ${andList(tops.map(lower))}.`;
}

/** M2: faith is the worlds' belief, worded apart from any faction's standing. */
export function faithLine(belief: number): string {
  return belief >= 0.65 ? "Across the worlds, most believe in Eternity today." : belief >= 0.45 ? "Across the worlds, faith in Eternity wavers today." : "Across the worlds, doubt is in the air today.";
}

// --- Change over time (M4) ---

export type Trend = "rising" | "easing";

/** How far the last week must sit from the 90-day reading to count, so one note cannot flip it. */
export const TREND_DEAD_BAND = 0.15;
/** Fewer memories than this in the week and nothing is said about change. */
export const TREND_MIN_WEEK = 4;

export function currentTrends(week: Currents, season: Currents, weekCount: number): Partial<Record<CurrentKey, Trend>> {
  const out: Partial<Record<CurrentKey, Trend>> = {};
  if (weekCount < TREND_MIN_WEEK) return out;
  for (const k of CURRENT_KEYS) {
    const d = week[k] - season[k];
    if (d >= TREND_DEAD_BAND) out[k] = "rising";
    else if (d <= -TREND_DEAD_BAND) out[k] = "easing";
  }
  return out;
}

/** At most two change lines: rising before easing, then in the currents' own order. */
export function trendLines(t: Partial<Record<CurrentKey, Trend>>, max = 2): { key: CurrentKey; trend: Trend; text: string }[] {
  const keys = [...CURRENT_KEYS].filter((k) => t[k]);
  keys.sort((a, b) => (t[a] === t[b] ? 0 : t[a] === "rising" ? -1 : 1));
  return keys.slice(0, max).map((k) => ({ key: k, trend: t[k]!, text: `${CURRENT_LABELS[k].name} has been ${t[k] === "rising" ? "rising" : "easing"} this week.` }));
}

// --- The factions' history (L1): paragraphs that open as the Book does. Drafted from the locked lore; owner approves line by line. ---

export interface LorePara {
  /** Finding any one of these opens the paragraph. */
  entries: readonly string[];
  text: string;
}

export const FACTION_LORE: Readonly<Record<FactionId, readonly LorePara[]>> = {
  choir: [
    { entries: ["echo.hymnal-gap", "obj.choirmasters-breath"], text: "The Choir sings every line of the hymn but one: near its end it holds a breath, always the same length, and no singer will say whose it is." },
    { entries: ["sight.aldous-at-rest"], text: "Before the last choirmaster there was Aldous Fenn. He refused the Choir once, and the Choir sang him into silence: the first Silence." },
    { entries: ["sight.ysmerels-hum", "sight.ysmerel-at-the-edge"], text: "Ysmerel is the last choirmaster. She keeps the hymnal with one page gone, and has never asked who took it." },
  ],
  "open-hand": [
    { entries: ["sight.empty-chair"], text: "Nuaré founded the Open Hand. In every home its people lay the table for one more than the family holds." },
    { entries: ["sight.tamsins-ward"], text: "Tamsin of the Open Hand keeps a ward of narrow cots, and counts the sleepers aloud every evening." },
  ],
  ledger: [
    { entries: ["obj.dorrows-page"], text: "Dorrow Quint, the Ledger's Grandmaster, keeps the Great Book. One page holds a single line, owed to one unrecorded, and its ink is the freshest in the Book." },
    { entries: ["obj.anonymous-payments"], text: "Some of the Ledger's debts are paid by hands that are never written down." },
  ],
  undertow: [
    { entries: ["obj.dissenters-chart"], text: "The Undertow has no founder anyone will name. The Dissenter charts the one place no one has charted, and argues the hymn was never cut, only withdrawn." },
  ],
  wardens: [
    { entries: ["sight.locked-room", "obj.tin-soldier"], text: "Hesk, the Warden-General, keeps a locked room no one has seen opened, and polishes a tin soldier he says he has never seen before." },
  ],
};

/** The paragraphs a brain may read, and whether more is held back (never how much: the Book's own rule). */
export function factionLore(id: FactionId, found: ReadonlySet<string>): { open: string[]; more: boolean } {
  const paras = FACTION_LORE[id] ?? [];
  const open = paras.filter((p) => p.entries.some((e) => found.has(e))).map((p) => p.text);
  return { open, more: open.length < paras.length };
}
