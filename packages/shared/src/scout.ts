import { WORLD_COORDS } from "./worlds.js";

/**
 * On her own the scout is small and slow: hours to cross what the ship warps
 * in seconds. Time follows chart distance, so near and far worlds differ.
 */
export const SCOUT_UNITS_PER_HOUR = 120;

/** One way from Home, in milliseconds. A tired scout (empty reserve) goes at half pace. */
export function scoutTravelMs(destination: string, tired = false): number {
  const a = WORLD_COORDS.home!;
  const b = WORLD_COORDS[destination];
  if (!b) return 2 * 3_600_000;
  const hours = Math.hypot(a.x - b.x, a.y - b.y) / SCOUT_UNITS_PER_HOUR;
  return Math.round(hours * (tired ? 2 : 1) * 3_600_000);
}

/** "2 h 25 min", "45 min". */
export function durationWords(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Soumaya's scout trips, as the app sees them. */
export interface ScoutTrip {
  destination: string;
  destinationName: string;
  reason: string;
  departedAt: string;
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

export interface ScoutView {
  stopped: boolean;
  /** False until the user has been to a world she may follow them into. */
  hasSomewhereToGo: boolean;
  out: ScoutTrip | null;
  trips: ScoutTrip[];
  together: ScoutSighting[];
  /** The last background check since the server started, if there has been one. */
  lastCheck: { at: string; failed: boolean } | null;
}
