/**
 * Pacing the loading video by real progress (docs/specs/opening-sequence-2026-12-30.md §3, revised 2026-12-30 after
 * the owner's first look: "no rotation at all … it hits out of nowhere when it's ready").
 *
 * The clip (the ring turning, then the push into the core) plays once, never loops. While loading, the ring always
 * turns at a pace you can see: the pace is set so the turning part lasts about as long as the load is expected to take,
 * so a long load turns slower and a short one faster, but never slower than CRUISE_MIN and never faster than
 * CRUISE_MAX. Only if loading runs past the whole turning part does it ease down and hold (the art then breathes).
 * Once the galaxy is ready the rest plays out in about FINISH_S. The rate never jumps: it moves toward its target at
 * most RATE_SLEW per second, so the speed-up into the core builds instead of hitting.
 *
 * The rate is steered every PACE_TICK_MS rather than the time seeked, because seeking a video stutters.
 */
export const CRUISE_MIN = 0.25;
export const CRUISE_MAX = 1.6;
export const FINISH_MAX = 3;
export const HOLD_BACK = 0.22;
export const FINISH_S = 1.6;
/** How fast the rate may change, per second. */
export const RATE_SLEW = 1.2;
export const PACE_TICK_MS = 200;
/** A first guess at the whole load, before progress says anything (measured: about 10 s on a phone). */
const TYPICAL_LOAD_S = 10;
/** The part of the clip kept back even through a long stall, so the push into the core is still there to play. */
const KEEP_S = 0.6;
/** Over the last stretch before the kept-back part, an unfinished load eases the ring down instead of stopping dead. */
const EASE_S = 1.2;

/** Where the turning part ends and the push into the core begins. */
export function spinEnd(duration: number): number {
  return duration * (1 - HOLD_BACK);
}

/** How much longer loading is likely to take, from how far it has got in how long. */
export function expectedRemaining(progress: number, elapsed: number): number {
  const p = Math.max(0, Math.min(1, progress));
  if (p < 0.02 || elapsed < 0.5) return Math.max(0.4, TYPICAL_LOAD_S - elapsed);
  return Math.max(0.4, Math.min(40, (elapsed * (1 - p)) / p));
}

/**
 * The rate to aim for now; 0 means hold. `readyFor` is how long the galaxy has been ready, in seconds (null while it
 * is still loading); `elapsed` is how long loading has taken so far; `prevRate` is the rate it is playing at now.
 */
export function paceRate(
  current: number,
  duration: number,
  progress: number,
  readyFor: number | null,
  elapsed: number,
  prevRate = 0,
): number {
  if (!(duration > 0)) return 1;
  const left = Math.max(0, duration - current);
  if (readyFor !== null) {
    if (left <= 0) return 0;
    return Math.max(1, Math.min(FINISH_MAX, left / Math.max(0.3, FINISH_S - readyFor)));
  }
  // Aim to arrive where the slow-down before the hold would begin just as loading is expected to end, so the hand-over
  // then plays at about its natural speed. As the expected end nears the pace rises by itself, and once the galaxy is
  // drawing and expected within a few seconds it is never allowed to fall back: the speed-up builds into the core.
  const aim = duration - KEEP_S - EASE_S - current;
  const remaining = expectedRemaining(progress, elapsed);
  let cruise = Math.max(CRUISE_MIN, Math.min(CRUISE_MAX, aim / remaining));
  if (progress >= 0.55 && remaining < 3) cruise = Math.max(cruise, Math.min(CRUISE_MAX, prevRate));
  const room = duration - KEEP_S - current;
  if (room <= 0) return 0;
  // Past the turning part and still loading: slow gently toward the hold instead of stopping dead.
  return room < EASE_S ? Math.min(cruise, Math.max(0.08, (cruise * room) / EASE_S)) : cruise;
}

/** Move from the current rate toward the target by at most RATE_SLEW per second (no sudden jumps). */
export function slewRate(prev: number, target: number, dtS: number): number {
  const step = RATE_SLEW * dtS;
  if (target > prev) return Math.min(target, prev + step);
  return Math.max(target, prev - step);
}

/** Each load picks one of the clips at random, never the one shown last time. */
export function pickClip(count: number, last: number | null, rand: () => number = Math.random): number {
  if (count <= 1) return 0;
  if (last === null || last < 0 || last >= count) return Math.floor(rand() * count);
  const r = Math.floor(rand() * (count - 1));
  return r >= last ? r + 1 : r;
}
