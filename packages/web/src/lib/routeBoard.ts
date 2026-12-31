import { ORDINANCE_BY_ID, ETERNITY_WORLD_KEY, FADED_WARD_WORLD_KEY, ROAD_WORLD_KEY, FOLDED_LETTER_WORLD_KEY, LONG_MORNING_WORLD_KEY, SIEGE_WORLD_KEY, UNMADE_WORLD_KEY, YARD_WORLD_KEY, VILLAGE_WORLD_KEY, warpFare, type TravelKind, type WorldOrdinances } from "@brain/shared";
import type { TravelState } from "../api/travel.js";

/**
 * The route board (Phase 2, P2-3): what the Station offers, derived
 * purely from the server's travel state. Journeys and routes only —
 * never memories (D-5).
 *
 * The chart below mirrors the server's travel allow-list
 * (TravelRepo.TRAVEL_WORLD_KEYS). The server remains the authority —
 * it rejects anything off-list; this chart only decides what the board
 * offers. When discovery lands in Phase 3, the chart moves into the
 * state response and this mirror goes away.
 *
 * Eternity's world is on the chart as a GATED world (B-01): the board
 * offers it only when the server's state says the gate stands open
 * for this traveller (`eternityReachable`). Until then the world is
 * not offered at all — the board never shows a journey the server
 * would refuse, and the gate's key stays a discovery, not a menu item.
 */
export const WORLD_CHART: readonly {
  key: string;
  name: string;
  blurb: string;
  gated?: boolean;
  /** For a world the board shows while its gate is closed (People, job 16):
   *  the plain rule that opens it, printed on the locked row. */
  lockedNote?: string;
}[] = [
  { key: "home", name: "Home", blurb: "Your galaxy — every memory, always here." },
  {
    key: "great-station",
    name: "The Great Station",
    blurb: "The home port: journeys and routes begin here.",
  },
  {
    key: "growing-place",
    name: "The Growing Place",
    blurb: "The garden where your becoming is kept — memories resting as evidence, paths between them.",
  },
  {
    key: "deep-past",
    name: "The Deep Past",
    blurb: "Where your earlier life is kept — descend gently to what has waited longest.",
  },
  {
    key: "people",
    name: "The People",
    blurb: "The people of your life, gathered warm — who is with you, and what do you owe each other.",
    // The server's rule (TravelRepo.peopleGateOpen): ≥3 people with ≥2
    // linked memories each, plus ≥1 memory shared between two of them.
    lockedNote:
      "Opens when three people in your galaxy each have two or more linked memories, and one memory is shared between two of them.",
  },
  {
    key: FADED_WARD_WORLD_KEY,
    name: "The Faded Ward",
    blurb: "A long hall of narrow cots, ember lanterns down its length, and the far end lost in fog. It opens for those who have found the ward in the People.",
  },
  {
    key: VILLAGE_WORLD_KEY,
    name: "The Village",
    blurb: "A hillside village at night with every window lit, and a path of small gold hooks climbing to a tall doorway. It opens for those who have found the thread that was passed hand to hand.",
  },
  {
    key: FOLDED_LETTER_WORLD_KEY,
    name: "The Folded Letter",
    blurb: "A small bare room with a letter on the floor, still folded. There is no reason to go. You may go, and you may leave when you like.",
  },
  {
    key: LONG_MORNING_WORLD_KEY,
    name: "The Long Morning",
    blurb: "A world of warm light with no horizon, a ring of ruled leaves with no gap in it, and tall soft columns that lean toward a visitor. It opens for those who have held a fragment of a record from before.",
  },
  {
    key: YARD_WORLD_KEY,
    name: "The Unlit Hulls",
    blurb: "A vast, dim shipyard where six long hulls lie unlit on their slips and a seventh stands as ribs. It opens for those who have seen a plate that carries no name.",
  },
  {
    key: SIEGE_WORLD_KEY,
    name: "The Siege of the First Light",
    blurb: "A broad pale field of crescent edges that lean toward a small bead of light, and a table that holds the whole of it. It opens for those who have been given a bead of the first morning.",
  },
  {
    key: UNMADE_WORLD_KEY,
    name: "The Unmade Hour",
    blurb: "A wide pale floor that remembers nothing, where shallow hollows lead to a ring and stop. It opens for those who have found the hollow along a certain hull.",
  },
  {
    key: ROAD_WORLD_KEY,
    name: "The Road to the Seam",
    blurb: "A long road under the Station, lamps at even spacing and a nail in the wall at every stride. It opens for those who have found the nail a traveller set in the harbor door.",
  },
  {
    key: "quiet-archive",
    name: "Quiet/Archive",
    blurb: "The resting place — where what you put away rests, whole, for a deliberate visit.",
  },
  {
    key: "scale",
    name: "Scale",
    blurb: "The actual station, actual size — the real ISS beside your ship, so the size is felt, not stated.",
  },
  {
    key: ETERNITY_WORLD_KEY,
    name: "Eternity's World",
    blurb: "The furthest world — a white void where Eternity himself stands. The way there runs through two other worlds, and the gate opens only for those carrying the Witness and two other relics, one of them found among your People.",
    gated: true,
  },
];

export interface RouteOption {
  kind: TravelKind;
  label: string;
  /** Fuel the server will charge, by its own rules (travel home and
   *  drift are always free). Display only — the server settles. */
  cost: number;
  affordable: boolean;
  /** Why today's price differs from the usual one (an ordinance at the destination), in words; absent when it doesn't. */
  note?: string;
}

export interface RouteEntry {
  world: string;
  name: string;
  blurb: string;
  isCurrent: boolean;
  options: RouteOption[];
  /** Job 16: shown on the board while its gate is closed (People only) —
   *  the row carries the opening rule and NO travel options, so a new
   *  player learns how it opens before ever being refused. The secret
   *  story worlds and Eternity stay unlisted until their gates open. */
  locked?: boolean;
  lockNote?: string;
}

/** Fuel the server charges for one leg of this kind from `origin` to `destination` — the shared `warpFare` (distance, eased or
 *  tolled by today's ordinance at the destination), displayed only; the server settles with the same function. Warp home and
 *  drift are always free. The board, the world map and the tours all read this, so they can never disagree. */
export function routeLegCost(kind: TravelKind, origin: string, destination: string, ordinances?: WorldOrdinances | null): number {
  return kind === "drift" ? 0 : warpFare(origin, destination, ordinances);
}

/** What today's ordinance at a destination does to this kind of leg, in words (absent when it does nothing to it). */
export function ordinanceNote(kind: TravelKind, destination: string, ordinances?: WorldOrdinances | null): string | undefined {
  const o = ordinances?.[destination] ? ORDINANCE_BY_ID.get(ordinances[destination]!) : undefined;
  if (!o || destination === "home") return undefined;
  const e = o.effect;
  const name = o.text.split(" — ")[0];
  if (kind === "warp" && (e.warpFuelDelta || e.warpArrivalExtra)) return `${name}: ${o.effectWords}`;
  if (kind === "drift" && e.driftMs) return `${name}: ${o.effectWords}`;
  return undefined;
}

function option(kind: TravelKind, origin: string, world: string, balance: number, ordinances?: WorldOrdinances): RouteOption {
  const cost = routeLegCost(kind, origin, world, ordinances);
  const note = ordinanceNote(kind, world, ordinances);
  return {
    kind,
    label: kind === "warp" ? "Warp" : "Drift",
    cost,
    affordable: balance >= cost,
    ...(note ? { note } : {}),
  };
}

export function buildRouteBoard(state: TravelState): RouteEntry[] {
  // The People gate (P3-3, Q1) is the server's verdict, read from its
  // travel state — never the client's own guess. A missing flag (an
  // older server) reads as closed. Job 16 changed what "closed" means
  // on the board: People now stays listed as a LOCKED row carrying the
  // opening rule (and no travel options) instead of vanishing, so a new
  // player can learn how it opens without first flying into a refusal.
  // Being there still keeps the entry, as before. The secret story
  // worlds and Eternity keep the old behavior — unlisted until open.
  // Eternity's world is GATED (B-01): the board offers it only when the
  // server says the gate stands open (eternityReachable) — the board
  // never offers a journey the server would refuse.
  const chart = WORLD_CHART.filter((w) => {
    if (w.key === "people") return true;
    if (w.key === FOLDED_LETTER_WORLD_KEY) return state.foldedLetterGateOpen === true || state.currentWorld === FOLDED_LETTER_WORLD_KEY;
    if (w.key === LONG_MORNING_WORLD_KEY) return state.longMorningGateOpen === true || state.currentWorld === LONG_MORNING_WORLD_KEY;
    if (w.key === YARD_WORLD_KEY) return state.yardGateOpen === true || state.currentWorld === YARD_WORLD_KEY;
    if (w.key === SIEGE_WORLD_KEY) return state.siegeGateOpen === true || state.currentWorld === SIEGE_WORLD_KEY;
    if (w.key === UNMADE_WORLD_KEY) return state.unmadeGateOpen === true || state.currentWorld === UNMADE_WORLD_KEY;
    if (w.key === VILLAGE_WORLD_KEY) return state.villageGateOpen === true || state.currentWorld === VILLAGE_WORLD_KEY;
    if (w.key === ROAD_WORLD_KEY) return state.roadGateOpen === true || state.currentWorld === ROAD_WORLD_KEY;
    if (w.key === FADED_WARD_WORLD_KEY) return state.wardGateOpen === true || state.currentWorld === FADED_WARD_WORLD_KEY;
    if (w.gated) return state.eternityReachable === true;
    return true;
  });
  return chart.map((w) => {
    const isCurrent = state.currentWorld === w.key;
    const locked = w.key === "people" && !isCurrent && state.peopleGateOpen !== true;
    return {
      world: w.key,
      name: w.name,
      blurb: w.blurb,
      isCurrent,
      ...(locked ? { locked: true, lockNote: w.lockedNote } : {}),
      options:
        isCurrent || locked
          ? []
          : [option("warp", state.currentWorld, w.key, state.fuel.fuel, state.ordinances), option("drift", state.currentWorld, w.key, state.fuel.fuel, state.ordinances)],
    };
  });
}
