/**
 * Pacing the loading video by real progress (docs/specs/opening-sequence-2026-12-30.md §3).
 *
 * The clip (spin, then the push into the core) plays once, never loops. Until the galaxy is ready its position tracks
 * the load progress, held back from the end (HOLD_BACK of the clip is kept for the hand-over), never stopping dead
 * (MIN_RATE) and never racing (MAX_RATE). Once ready, it plays out the rest in about FINISH_S, which is the loading
 * screen's fade, so the push ends as the galaxy arrives.
 *
 * The rate is steered every PACE_TICK_MS rather than the time seeked, because seeking a video stutters.
 */
export const MIN_RATE = 0.12;
export const MAX_RATE = 4;
export const HOLD_BACK = 0.22;
export const FINISH_S = 1.6;
/** How far ahead the steering looks: rate = distance to target / this. */
const HORIZON_S = 0.8;
export const PACE_TICK_MS = 200;

export function targetTime(progress: number, duration: number): number {
  const p = Math.max(0, Math.min(1, progress));
  return p * duration * (1 - HOLD_BACK);
}

/** Browsers play no slower than this (Chrome's floor); below it the video is paused instead (rate 0). */
export const BROWSER_MIN_RATE = 0.0625;
/** The part of the clip kept back even through a long stall, so the push into the core is still there to play. */
const KEEP_S = 0.6;

/**
 * The playback rate to steer by now; 0 means pause. `readyFor` is how long the galaxy has been ready, in seconds
 * (null while it is still loading): once ready, the rest of the clip plays out at a steady rate that ends FINISH_S
 * after the moment it became ready.
 */
export function paceRate(current: number, duration: number, progress: number, readyFor: number | null): number {
  if (!(duration > 0)) return 1;
  const left = Math.max(0, duration - current);
  if (readyFor !== null) {
    if (left <= 0) return 0;
    const timeLeft = Math.max(0.15, FINISH_S - readyFor);
    return Math.max(1, Math.min(16, left / timeLeft));
  }
  const ahead = targetTime(progress, duration) - current;
  if (ahead > 0) return Math.max(MIN_RATE, Math.min(MAX_RATE, ahead / HORIZON_S));
  // Ahead of the real progress: crawl, slower and slower as the kept-back part nears, then hold.
  const room = duration - KEEP_S - current;
  if (room <= 0) return 0;
  return Math.max(BROWSER_MIN_RATE, Math.min(MIN_RATE, room / 20));
}

/** Each load picks one of the clips at random, never the one shown last time. */
export function pickClip(count: number, last: number | null, rand: () => number = Math.random): number {
  if (count <= 1) return 0;
  if (last === null || last < 0 || last >= count) return Math.floor(rand() * count);
  const r = Math.floor(rand() * (count - 1));
  return r >= last ? r + 1 : r;
}
