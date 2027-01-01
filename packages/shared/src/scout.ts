import { WARP_COST_MIN, WORLD_COORDS, warpCost } from "./worlds.js";

/**
 * On her own the scout is small and slow: hours to cross what the ship warps
 * in seconds. Time follows chart distance, so near and far worlds differ.
 */
export const SCOUT_UNITS_PER_HOUR = 120;

/** One way from Home, in milliseconds. A tired scout (empty reserve) goes at half pace. `factor` is her Swift
 *  (soumayaStats.ts `scoutNumbers().travelFactor`): 1 today, never below 0.6. */
export function scoutTravelMs(destination: string, tired = false, factor = 1): number {
  const a = WORLD_COORDS.home!;
  const b = WORLD_COORDS[destination];
  const f = Math.min(1, Math.max(0.6, factor));
  if (!b) return Math.round(2 * 3_600_000 * f);
  const hours = Math.hypot(a.x - b.x, a.y - b.y) / SCOUT_UNITS_PER_HOUR;
  return Math.round(hours * (tired ? 2 : 1) * f * 3_600_000);
}

/** "2 h 25 min", "45 min". */
export function durationWords(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Fuel to teleport her aboard from `at` of the way out: your warp price for that distance. */
export function scoutTeleportCost(destination: string, at: number): number {
  return Math.max(WARP_COST_MIN, Math.ceil(warpCost("home", destination) * Math.min(1, Math.max(0, at))));
}

export type ScoutPhase = "out" | "there" | "back" | "home";

/** Where an unfinished trip has got to. `at` is the distance from Home, 0 to 1. */
export function scoutPhase(t: ScoutTrip, nowMs: number): { phase: ScoutPhase; at: number; msLeft: number } {
  if (t.endedAt) return { phase: "home", at: 0, msLeft: 0 };
  const left = Date.parse(t.departedAt);
  const arrive = Date.parse(t.arrivesAt);
  const leave = Date.parse(t.leavesAt);
  const home = Date.parse(t.homeAt);
  if (!t.turnedBack) {
    if (nowMs < arrive) return { phase: "out", at: Math.max(0, (nowMs - left) / (arrive - left)), msLeft: arrive - nowMs };
    if (nowMs < leave) return { phase: "there", at: 1, msLeft: leave - nowMs };
  }
  // Her speed is the same both ways, so time left is distance left.
  if (nowMs < home) return { phase: "back", at: Math.min(1, (home - nowMs) / (arrive - left)), msLeft: home - nowMs };
  return { phase: "home", at: 0, msLeft: 0 };
}

/** Soumaya's scout trips, as the app sees them. */
/** What came of an errand. Both null until she is home. */
export interface ErrandResult {
  question: string;
  npcName: string;
  reply: string | null;
  /** Why it failed, in words. */
  failed: string | null;
}

export interface ScoutTrip {
  /** Set when you sent her into a swell of the Static: the strain she met there (her trip ran slower). */
  staticStrain?: import("./staticSwells.js").StaticStrain;
  id: string;
  errand?: ErrandResult;
  destination: string;
  destinationName: string;
  reason: string;
  departedAt: string;
  arrivesAt: string;
  leavesAt: string;
  /** When she is due back aboard. */
  homeAt: string;
  /** You called her back and she is flying home on her own. */
  turnedBack: boolean;
  endedAt: string | null;
  reached: boolean;
  /** How far along the way out she got, 0 to 1. */
  progress: number;
  /** What she recorded there, as she saw it. */
  saw: string[];
}

/** Something she saw while aboard with the user. */
export interface ScoutSighting {
  worldName: string;
  line: string;
  seenAt: string;
}

/** Something her reading of the strata brought back. */
export interface KnackFind {
  tripId: string;
  kind: "rubbing" | "memory" | "plot" | "journey" | "note";
  /** Part of a story line, or the name of one of the user's memories. */
  line: string;
  /** Why she brought it, in her words. */
  why: string;
  foundAt: string;
  nodeId?: number;
  layer?: string;
  belongs?: string;
}

export interface ScoutView {
  /** Questions she can carry now. destinationName is null when the character is somewhere you have not been. */
  errands: { id: string; npcName: string; question: string; destinationName: string | null }[];
  finds: KnackFind[];
  /** How practised her reading is: 0 before the first. Shown as shape and words, never a number. */
  reading: 0 | 1 | 2 | 3;
  stopped: boolean;
  /** False until the user has been to a world she may follow them into. */
  hasSomewhereToGo: boolean;
  /** The worlds she may visit, and how long she would take to reach each now. */
  worlds: { key: string; name: string; travelMs: number }[];
  out: ScoutTrip | null;
  /** Fuel to teleport her back right now; null when she is aboard. */
  teleportCost: number | null;
  trips: ScoutTrip[];
  together: ScoutSighting[];
  /** The last background check since the server started, if there has been one. */
  lastCheck: { at: string; failed: boolean } | null;
}
