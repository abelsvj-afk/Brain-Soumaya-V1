/**
 * NPC mind — the shared contract (docs/specs/npc-mind-foundation-2026-12-28.md, Part A).
 *
 * One read view per NPC: what they're working toward, what they witnessed, what was passed on to them, and what they know
 * about THIS brain. The first three are world-level; the last is per brain only and is the one stored part
 * (`npc_knows_you`). This increment (A1) builds what needs no world events: the per-brain store, the read door, and the
 * captain mapping onto their existing stores. The cast's witnessed / passed-on lists arrive with King's event layer; until
 * then `eventsAvailable` is false and those lists are empty, never guessed.
 */
import { z } from "zod";
import { CAPTAIN_DEFINITIONS, type CaptainMemoryKind } from "./captains.js";
import { NPC_TALK_BY_ID } from "./npcDialogue.js";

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
