/**
 * The Static, slice 1: swells that come on their own, at random, and the first Knot
 * (docs/specs/static-swells-and-first-knot-2027-01-01.md; owner, 2027-01-01: "The static tide needs to be autonomous and
 * random", then "Build with your picks"). One definition for the server (what rolls, what it costs her) and the web (what
 * it looks like and what it says). The Static touches only her trips and the game world, never a memory.
 */
import { hash01, type FactionId } from "./society.js";

export type StaticStrain = "siphon" | "haze" | "drag" | "crackle" | "greying";
export const STATIC_STRAINS: readonly StaticStrain[] = ["siphon", "haze", "drag", "crackle", "greying"];

/** Each swell carries the strain its world's governing faction fears (the plan's Knots: the Grip is the Wardens' fear, …). */
export const FACTION_FEAR_STRAIN: Readonly<Record<FactionId, StaticStrain>> = {
  wardens: "drag",
  ledger: "siphon",
  choir: "crackle",
  "open-hand": "greying",
  undertow: "haze",
};

export const STRAIN_NAMES: Readonly<Record<StaticStrain, string>> = {
  siphon: "Siphon",
  haze: "Haze",
  drag: "Drag",
  crackle: "Crackle",
  greying: "Greying",
};

/** The settled ring colours (docs/lore/scenes/strains-script.md I1). Always shown with the strain's name in words. */
export const STRAIN_COLOURS: Readonly<Record<StaticStrain, string>> = {
  siphon: "#b9c86a",
  haze: "#9a8fae",
  drag: "#d9713a",
  crackle: "#cfeff6",
  greying: "#9a9a9a",
};

/** What the strain looks like on her, in a line (the settled looks). */
export const STRAIN_LOOKS: Readonly<Record<StaticStrain, string>> = {
  siphon: "A green-gold ring that leaks her light away in sparks.",
  haze: "A violet-grey ring that won't focus, her light seen through fog.",
  drag: "An ember-orange ring that sags under her, so she moves as if pulling weight.",
  crackle: "A pale cyan-white ring broken into flickering pieces, like a signal breaking up.",
  greying: "A plain ash-grey ring with no glow, and the grey spreads to anyone near her.",
};

/** The five named Knots, one for each strain (docs/lore/scenes/knots-script.md G1). */
export const KNOT_OF_STRAIN: Readonly<Record<StaticStrain, { id: string; name: string; look: string }>> = {
  drag: { id: "grip", name: "the Grip", look: "A clenched knot of silver strands, pulled tight and closing like a fist." },
  siphon: { id: "unpaid", name: "the Unpaid", look: "A knot that never finishes, its strands looping like a chain that keeps counting itself." },
  crackle: { id: "shut-door", name: "the Shut Door", look: "Strands woven flat across a doorway shape, sealed shut." },
  haze: { id: "dark-corner", name: "the Dark Corner", look: "A knot dragged into the corner of the world, its strands trailing off into black." },
  greying: { id: "breach", name: "the Breach", look: "A knot torn open in the middle, fraying outward and still leaking." },
};

// ── The owner's picks (2027-01-01) ─────────────────────────────────────

/** About one world in three gets a swell on a given day: 1 − (2/3)^(1/24) per world per hour. */
export const SWELL_CHANCE_PER_HOUR = 1 - Math.pow(2 / 3, 1 / 24);
/** Never more than two worlds under Static at once. */
export const SWELL_MAX_AT_ONCE = 2;
export const SWELL_MIN_HOURS = 12;
export const SWELL_MAX_HOURS = 36;
/** Only the last this-many hours are rolled, so a long absence brings no more than a busy day and a half. */
export const SWELL_LOOKBACK_HOURS = SWELL_MAX_HOURS;
/** After this long away, the first visit back starts with no Static in the world you're in. */
export const STATIC_CALM_AFTER_MS = 3 * 24 * 60 * 60_000;
/** Recalls in a world under a swell that push it back; one recall is one push. */
export const SWELL_PUSHES_TO_CLEAR = 3;
/** A Knot takes this many days of recall in its world, at most one counted a day. */
export const KNOT_DAYS_TO_UNDO = 7;
/** The chance that a new swell wakes a Knot, when none is awake and none woke in the last week. */
export const KNOT_WAKE_CHANCE = 0.25;
export const KNOT_REST_MS = 7 * 24 * 60 * 60_000;
/** A trip you send into a swell runs this much longer (her stats still shorten it). Only her trips: never your warps. */
export const STATIC_TRIP_SLOW = 1.25;
export const LUMEN_SWELL_CLEARED = 3;
export const LUMEN_KNOT_UNDONE = 25;

const HOUR_MS = 3_600_000;

export interface SwellRoll {
  world: string;
  startMs: number;
  endMs: number;
}

/**
 * The swells that rise between two moments, in time order, for these worlds. Pure: the same brain, worlds and hours always
 * give the same answer, so a late or repeated look changes nothing. `busy` is the worlds already under Static.
 */
export function rollSwells(
  seed: string,
  worlds: readonly string[],
  fromMs: number,
  toMs: number,
  busy: ReadonlyMap<string, number> = new Map(),
): SwellRoll[] {
  const active = new Map(busy); // world → end
  const out: SwellRoll[] = [];
  const first = Math.max(Math.floor(fromMs / HOUR_MS), Math.floor(toMs / HOUR_MS) - SWELL_LOOKBACK_HOURS);
  const last = Math.floor(toMs / HOUR_MS);
  for (let hour = first; hour <= last; hour++) {
    const at = hour * HOUR_MS;
    if (at < fromMs || at > toMs) continue;
    for (const [w, end] of active) if (end <= at) active.delete(w);
    for (const world of [...worlds].sort()) {
      if (active.size >= SWELL_MAX_AT_ONCE) break;
      if (active.has(world)) continue;
      if (hash01(`${seed}|static|${world}|${hour}`) >= SWELL_CHANCE_PER_HOUR) continue;
      const hours = SWELL_MIN_HOURS + Math.floor(hash01(`${seed}|static-len|${world}|${hour}`) * (SWELL_MAX_HOURS - SWELL_MIN_HOURS + 1));
      const endMs = at + hours * HOUR_MS;
      active.set(world, endMs);
      out.push({ world, startMs: at, endMs });
    }
  }
  return out;
}

/** Whether this new swell wakes a Knot (the caller checks that none is awake and none woke in the last week). */
export const knotWakes = (seed: string, swellKey: string): boolean => hash01(`${seed}|knot|${swellKey}`) < KNOT_WAKE_CHANCE;

// ── What the server returns ─────────────────────────────────────────────

export interface StaticKnotView {
  id: string;
  knot: string;
  name: string;
  world: string;
  strain: StaticStrain;
  wokeAt: string;
  /** Days of recall counted in its world. */
  days: number;
  daysToUndo: number;
}

export interface StaticSwellView {
  id: string;
  world: string;
  strain: StaticStrain;
  startedAt: string;
  /** When it drifts off on its own. A swell a Knot holds stays past this until the Knot is undone. */
  endsAt: string;
  pushes: number;
  pushesToClear: number;
  heldBy: StaticKnotView | null;
}

export interface StaticView {
  swells: StaticSwellView[];
  knot: StaticKnotView | null;
}

export const NO_STATIC: StaticView = { swells: [], knot: null };

/** What a recall did to the Static, for the grade's answer. */
export interface StaticFlare {
  world: string;
  /** A swell pushed back, or cleared. */
  swell?: { pushes: number; pushesToClear: number; cleared: boolean };
  /** A day of recall counted against a Knot, or the Knot undone. */
  knot?: { name: string; days: number; daysToUndo: number; undone: boolean; countedToday: boolean };
  lumen: number;
}

/** The asset folder King's stills and clips drop into (public/panels/static/). Missing files fall back to drawn looks. */
export const STATIC_ART_BASE = "/panels/static";
export const strainArtBase = (s: StaticStrain): string => `${STATIC_ART_BASE}/strain-${s}`;
export const knotArtBase = (knot: string): string => `${STATIC_ART_BASE}/knot-${knot}`;
