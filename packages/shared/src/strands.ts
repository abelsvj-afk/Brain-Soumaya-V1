import type { RelationshipType } from "./types.js";
import { entropyFrom } from "./celestial.js";

/**
 * The Strands of the Mirror: the lore of the lines between memories
 * (docs/specs/lore-strands-plan-2026-12-31.md; owner rulings in
 * docs/specs/tending-strands-rulings-2026-12-31.md).
 *
 * When the Mirror tore, whatever a witness remembers together came to be held
 * together; each link is a stitch. This module is CONTENT ONLY: which strand
 * each edge type is, its locked name and description, its weave (the shape a
 * renderer draws, never colour alone), and the pure rest derivation. Nothing
 * here is stored; walked/resting is derived from the memories' tended times.
 *
 * Names and description lines are LOCKED by the owner (Q3, 2026-12-31) — the
 * consistency test pins them verbatim. Ids are permanent; never rename one.
 */

export type StrandKind =
  | "line"
  | "provenance"
  | "echo"
  | "account"
  | "latch"
  | "untied-knot"
  | "thread"
  | "ink-line";

/** The shape a renderer gives the strand. Each is distinct by form, so meaning never rests on colour. */
export type StrandWeave = "braid" | "beads" | "four-beat-pulse" | "two-tone-twist" | "closed-knot" | "loose-loop" | "plain" | "dotted";

export interface Strand {
  kind: StrandKind;
  /** The name as the player reads it, with its article ("a Line", "an Echo"). */
  name: string;
  /** The item-style description line, in-world and oblique. */
  description: string;
  weave: StrandWeave;
  /** The locked lore it grows from (for authors; never shown as an explanation). */
  root: string;
}

export const STRANDS: Readonly<Record<StrandKind, Strand>> = {
  line: { kind: "line", name: "a Line", weave: "braid", root: "the Lines of keeping (Draft 7 §4)", description: "Teacher to student to heir. What is built on is never alone." },
  provenance: { kind: "provenance", name: "a Provenance", weave: "beads", root: "provenance chains (Draft 5 §2.3)", description: "Every bead a hand it passed through. Count them; one is always missing." },
  echo: { kind: "echo", name: "an Echo", weave: "four-beat-pulse", root: "echo, four beats (Draft 5 §2.3)", description: "Two things that share a shape. Sethane measured them and stopped." },
  account: { kind: "account", name: "an Account", weave: "two-tone-twist", root: "one event, many tellers (Draft 7 §5)", description: "Both are true. The Ledger keeps one; the Choir hummed the other." },
  latch: { kind: "latch", name: "a Latch", weave: "closed-knot", root: "Calend, the Doorkeeper", description: "A door shut gently. Calend says some doors are kindest closed." },
  "untied-knot": { kind: "untied-knot", name: "an Untied Knot", weave: "loose-loop", root: "Sethane's cord, the last knot untied", description: "She tied every knot but the last. She says it is not finished." },
  thread: { kind: "thread", name: "a Thread", weave: "plain", root: "the Loom's spiral (Draft 6 §1)", description: "Plain thread. Most of the Mirror is held by plain thread." },
  "ink-line": { kind: "ink-line", name: "an Ink Line", weave: "dotted", root: "the Ledger, Dorrow's book", description: "Written down. The Ledger does not forget; it only fails to read." },
};

/** The eight extractable edge types, each with its own strand (owner Q3). */
/** The edge types the owner named a strand for (everything but the structural two below). */
export type StrandedRelationship = Exclude<RelationshipType, "summarizes" | "supports">;

export const STRAND_OF: Readonly<Record<StrandedRelationship, StrandKind>> = {
  builds_on: "line",
  caused_by: "provenance",
  is_analogous_to: "echo",
  contradicts: "account",
  resolves: "latch",
  complicates: "untied-knot",
  relates_to: "thread",
  documentation: "ink-line",
};

/**
 * Structural edges (constellation hub → member, memory → anchor) are not one of
 * the eight the owner named; they read as plain Thread until the owner gives
 * them their own. Listed explicitly so a NEW edge type fails the test instead
 * of silently falling back.
 */
export const STRUCTURAL_THREAD_TYPES: readonly RelationshipType[] = ["summarizes", "supports"];

/** The strand for an edge's relationship. Unknown or structural types read as a Thread. */
export function strandFor(relationship: string | null | undefined): Strand {
  const kind = (STRAND_OF as Record<string, StrandKind | undefined>)[relationship ?? ""];
  return STRANDS[kind ?? "thread"];
}

/** Rest at or above this is "resting": the strand greys and the Hush's mist lies on it. */
export const STRAND_RESTING_AT = 0.7;

/**
 * How rested a strand is, 0 (just walked) .. 1 (long rested). Uses the stars'
 * own cooling curve: the more rested end decides, and only the less connected
 * end's hub resistance counts (a strand is as held as its weaker side). Never
 * destroys anything; one walk (tending both ends) brings it back to 0.
 */
export function strandRest(
  a: { daysSinceTended: number; degree?: number },
  b: { daysSinceTended: number; degree?: number },
): number {
  const days = Math.max(a.daysSinceTended || 0, b.daysSinceTended || 0);
  const degree = Math.min(a.degree ?? 0, b.degree ?? 0);
  return entropyFrom(days, degree);
}

export function isStrandResting(rest: number): boolean {
  return rest >= STRAND_RESTING_AT;
}

/**
 * Earned-once moments, recorded in the per-brain progress record
 * (`space_progress.earned`, CONT-9: union merge, the first timestamp wins).
 * Ids are permanent.
 */
export const STRAND_EARNED = {
  firstStitch: "strand.first-stitch",
  circle: "strand.circle",
  mirrorHolds: "strand.mirror-holds",
  hushSeen: "strand.hush-seen",
  firstOf: (kind: StrandKind) => `strand.first.${kind}`,
} as const;

/** Every earned id this module can write (for census tests and the Book). */
export function allStrandEarnedIds(): string[] {
  return [
    STRAND_EARNED.firstStitch,
    STRAND_EARNED.circle,
    STRAND_EARNED.mirrorHolds,
    STRAND_EARNED.hushSeen,
    ...(Object.keys(STRANDS) as StrandKind[]).map(STRAND_EARNED.firstOf),
  ];
}

/** C8 "The Mirror holds" and C9 "The Hush on the strands" thresholds (spec §6). */
export const MIRROR_HOLDS = { minMemories: 30, heldShare: 0.6 } as const;
export const HUSH_SEEN = { minStrands: 20, minResting: 12 } as const;

/** C8: enough memories, and most held by at least one awake strand. Pure; the caller counts. */
export function mirrorHolds(memories: number, heldByAwakeStrand: number): boolean {
  return memories >= MIRROR_HOLDS.minMemories && heldByAwakeStrand / memories >= MIRROR_HOLDS.heldShare;
}

/** C9: a web large enough, with many strands resting at once. A reveal, never a penalty. */
export function hushSeen(strands: number, resting: number): boolean {
  return strands >= HUSH_SEEN.minStrands && resting >= HUSH_SEEN.minResting;
}

/**
 * The strands this brain has found: every kind that at least one of its links already is. Derived from the brain's own
 * links, so it is per-brain by construction and nothing is stored (pitfalls CONT-8/9). The Help menu's Strands page
 * reveals a pattern's meaning only once it is found; this never decreases while the links stand (a strand never
 * breaks, guardrail 1).
 */
export function strandsFound(relationships: Iterable<string | null | undefined>): Set<StrandKind> {
  const found = new Set<StrandKind>();
  for (const r of relationships) found.add(strandFor(r).kind);
  return found;
}
