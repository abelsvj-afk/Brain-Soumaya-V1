/**
 * NPC mind — the shared contract (docs/specs/npc-mind-foundation-2026-12-28.md, Part A).
 *
 * One read view per NPC: what they're working toward, what they witnessed, what was passed on to them, and what they know
 * about THIS brain. The first three are world-level; the last is per brain only and is the one stored part
 * (`npc_knows_you`). This increment (A1) builds what needs no world events: the per-brain store, the read door, and the
 * captain mapping onto their existing stores. A2 (below) fills the cast's witnessed / passed-on lists from the stored
 * world-events record (docs/specs/npc-mind-a2-2026-12-28.md).
 */
import { z } from "zod";
import { CAPTAIN_DEFINITIONS, type CaptainMemoryKind } from "./captains.js";
import { NPC_TALK_BY_ID } from "./npcDialogue.js";
import { castMember } from "./npcs.js";
import { placeById } from "./places.js";
import { WORLD_NAMES } from "./societyLife.js";

/**
 * What an NPC can know about you. `traded` and promises are deliberately absent: nothing in the app is a trade or a
 * promise between you and an NPC today (captain commissions run on their own simulated board), so there is nothing true
 * to record. Each gets its own design if wanted.
 */
export type KnowsYouKind = "met" | "asked";
export const KNOWS_YOU_KINDS: readonly KnowsYouKind[] = ["met", "asked"] as const;

/** The "is there something I should look for?" choice, recorded as an ask. Thread steps use their own ids. */
export const KNOWS_YOU_LOOK_FOR = "look-for";

/** How long a talk must be on screen, page visible, before it counts as a meeting (scout spec amendment 2). */
export const KNOWS_YOU_MIN_VISIBLE_MS = 10_000;

export const KnowsYouReportSchema = z.object({
  kind: z.enum(["met", "asked"]),
  /** For `asked`: a thread step id of this NPC, or `look-for`. Ignored for `met`. */
  key: z.string().max(80).optional(),
});
export type KnowsYouReport = z.infer<typeof KnowsYouReportSchema>;

export interface KnowsYouEntry {
  kind: KnowsYouKind;
  /** `met`: the UTC day (YYYY-MM-DD) — one per day, however often you open the talk. `asked`: the step id. */
  key: string;
  createdAt: string;
}

/** One thing an NPC knows from the world. `via` names the teller for passed-on items; empty when they lived it. */
export interface MindItem {
  text: string;
  at: string;
  via: string[];
}

export interface NpcMindView {
  npcId: string;
  kind: "cast" | "captain";
  /** What they're working toward right now, in plain words; null when nothing is active. */
  intention: string | null;
  witnessed: MindItem[];
  passedOn: MindItem[];
  knowsYou: KnowsYouEntry[];
  /** False until the world event layer exists for this NPC kind: empty lists then mean "not known yet", not "nothing happened". */
  eventsAvailable: boolean;
}

/** Who has a mind view: the people you can talk to (NPC_TALK — the speaking cast bar Eternity and the controller) and the captains. */
export function mindKindOf(npcId: string): "cast" | "captain" | null {
  if (CAPTAIN_DEFINITIONS.some((c) => c.id === npcId)) return "captain";
  if (NPC_TALK_BY_ID.has(npcId)) return "cast";
  return null;
}

/** Whether `key` is something this NPC can actually be asked: a step of their thread, or the look-for choice. */
export function isAskableKey(npcId: string, key: string): boolean {
  if (key === KNOWS_YOU_LOOK_FOR) return NPC_TALK_BY_ID.has(npcId);
  return NPC_TALK_BY_ID.get(npcId)?.thread.some((s) => s.id === key) ?? false;
}

/**
 * Captain memory kinds that may be told. Outcomes and milestones are held back: a captain's find is drawn from a fixed
 * relic order per world, so telling it would say where a relic lies (spec "never know" rule 2). Summaries are her own
 * reflections over those same acts, held back for the same reason.
 */
export const TELLABLE_CAPTAIN_MEMORY: readonly CaptainMemoryKind[] = ["meeting", "observation", "session", "social"] as const;

/** How many items each list carries in the view. */
export const MIND_LIST_LIMIT = 10;

// ── A2: what the cast witnessed and was told (docs/specs/npc-mind-a2-2026-12-28.md) ──────────────────────────────
//
// Built only from the stored world-events record, gaps and all (owner ruling 2026-12-28): an NPC can never tell of a
// meeting the history doesn't hold. Everything below is a pure function of that record and the clock, so the same
// record always gives the same lists. Nothing here reads a memory, a caption or a topic: only who met whom, where, and
// whether they traded or talked.

const DAY_MS = 24 * 60 * 60_000;
/** How long a told meeting stays worth telling (D3). */
export const MIND_TELL_WINDOW_MS = 7 * DAY_MS;
/** A meeting is notable when its pair hasn't met in this long before it (E1). */
export const MIND_NOTABLE_GAP_MS = 7 * DAY_MS;
/** How far news travels from the people who were there (D3). */
export const MIND_MAX_HOPS = 2;
/** How much record to read: the notable look-back plus the tell window. */
export const MIND_READ_WINDOW_MS = MIND_NOTABLE_GAP_MS + MIND_TELL_WINDOW_MS;

/** One recorded meeting, as the world-events record holds it. */
export interface MeetingFact {
  key: string;
  atMs: number;
  world: string;
  placeId: string | null;
  actors: readonly [string, string];
  form: "trade" | "discuss";
}

/** Something an NPC holds: a meeting, and who told it to them (first teller first; empty when they were there). */
export interface CastMindItem {
  fact: MeetingFact;
  via: string[];
}

const byTime = (a: MeetingFact, b: MeetingFact) => a.atMs - b.atMs || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
const pairOfFact = (f: MeetingFact) => [...f.actors].sort().join("+");

/** Keys of the meetings whose pair hadn't met in the previous `MIND_NOTABLE_GAP_MS`, by the record. */
export function notableMeetingKeys(facts: readonly MeetingFact[]): Set<string> {
  const last = new Map<string, number>();
  const out = new Set<string>();
  const sorted = [...facts].sort(byTime);
  const start = sorted[0]?.atMs ?? 0;
  for (const f of sorted) {
    const pair = pairOfFact(f);
    const prev = last.get(pair);
    // A pair first seen less than a full gap into the record may have met just before it: not enough record to say.
    const notable = prev === undefined ? f.atMs - start >= MIND_NOTABLE_GAP_MS : f.atMs - prev >= MIND_NOTABLE_GAP_MS;
    if (notable) out.add(f.key);
    last.set(pair, f.atMs);
  }
  return out;
}

/**
 * What `npcId` holds at `nowMs`: notable meetings they were in, and notable meetings passed to them. At every recorded
 * meeting (notable or not) each side passes the other ONE item: the newest the other doesn't hold, fewer than
 * `MIND_MAX_HOPS` hops from the people who were there and younger than `MIND_TELL_WINDOW_MS` at that moment. Ties break
 * on the record key, so the result never depends on read order.
 */
export function castMindOf(facts: readonly MeetingFact[], npcId: string, nowMs: number): { witnessed: CastMindItem[]; passedOn: CastMindItem[] } {
  const sorted = [...facts].filter((f) => f.atMs <= nowMs).sort(byTime);
  const notable = notableMeetingKeys(sorted);
  const held = new Map<string, Map<string, CastMindItem>>();
  const of = (id: string) => {
    let m = held.get(id);
    if (!m) held.set(id, (m = new Map()));
    return m;
  };
  const pick = (from: string, to: string, atMs: number): CastMindItem | undefined => {
    const theirs = of(to);
    let best: CastMindItem | undefined;
    for (const item of of(from).values()) {
      if (item.via.length >= MIND_MAX_HOPS || atMs - item.fact.atMs >= MIND_TELL_WINDOW_MS || theirs.has(item.fact.key)) continue;
      if (!best || byTime(item.fact, best.fact) > 0) best = item;
    }
    return best;
  };
  for (const f of sorted) {
    const [a, b] = f.actors;
    const toB = pick(a, b, f.atMs);
    const toA = pick(b, a, f.atMs);
    if (toB) of(b).set(toB.fact.key, { fact: toB.fact, via: [...toB.via, a] });
    if (toA) of(a).set(toA.fact.key, { fact: toA.fact, via: [...toA.via, b] });
    if (notable.has(f.key)) for (const id of f.actors) of(id).set(f.key, { fact: f, via: [] });
  }
  const fresh = [...of(npcId).values()].filter((i) => nowMs - i.fact.atMs < MIND_TELL_WINDOW_MS).sort((x, y) => byTime(y.fact, x.fact));
  return { witnessed: fresh.filter((i) => i.via.length === 0), passedOn: fresh.filter((i) => i.via.length > 0) };
}

/** A person or place mid-sentence: "the Keeper", "the dockhand", "Calend". */
export type MindNamer = { person: (id: string) => string; place: (fact: MeetingFact) => string };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The line `speaker` says about an item. Hand-written templates, filled only with names, a place and the form (E2). */
export function tellLine(speaker: string, item: CastMindItem, names: MindNamer): string {
  const { fact, via } = item;
  const [a, b] = fact.actors;
  const place = names.place(fact);
  if (via.length === 0) {
    const other = a === speaker ? b : a;
    return `I ran into ${names.person(other)} at ${place}. We ${fact.form === "trade" ? "traded" : "talked a while"}.`;
  }
  const teller = via[via.length - 1]!;
  if (via.length >= 2) return `Word came round, through ${names.person(teller)}, that ${names.person(a)} and ${names.person(b)} met at ${place}.`;
  if (teller === a || teller === b) {
    const other = teller === a ? b : a;
    return `${cap(names.person(teller))} told me about running into ${names.person(other)} at ${place}.`;
  }
  return `${cap(names.person(teller))} says ${names.person(a)} and ${names.person(b)} met at ${place}.`;
}

/** How long ago, in words, by the viewer's own calendar. Never a number. */
export function whenPhrase(atMs: number, nowMs: number): string {
  const day = (ms: number) => {
    const d = new Date(ms);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  };
  const days = Math.round((day(nowMs) - day(atMs)) / DAY_MS);
  if (days <= 0) return "earlier today";
  if (days === 1) return "yesterday";
  return "a few days back";
}

/** "The Keeper" → "the Keeper"; a silent background worker ("Dockhand") → "the dockhand"; a name stays a name. */
function personMidSentence(id: string): string {
  const m = castMember(id);
  if (!m) return "someone";
  if (m.name.startsWith("The ")) return `the ${m.name.slice(4)}`;
  if (!m.speaks) return `the ${m.name.toLowerCase()}`;
  return m.name;
}

const theLower = (s: string) => (s.startsWith("The ") ? `the ${s.slice(4)}` : s);

/** The names every surface uses, so the server's words and the app's never differ. */
export const MIND_NAMES: MindNamer = {
  person: personMidSentence,
  place: (f) => theLower(placeById(f.placeId ?? "")?.name ?? WORLD_NAMES[f.world] ?? "somewhere"),
};

/** Said when every item has been told this conversation. */
export const MIND_NOTHING_NEW = "Nothing new since we spoke.";
