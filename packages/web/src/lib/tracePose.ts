/**
 * How a trace of her moves while you read (docs/specs/traces-of-her-2026-12-30.md). One number, 0 to 1, drives the light,
 * the star and the sound, and it comes only from the reading: there is no timeline here that could play on its own.
 */
export interface TracePose {
  /** 0 resting on the star, 1 free of it. */
  lift: number;
  /** Degrees it leans while it works loose; upright again by the time it is free. */
  lean: number;
  /** How far the star has warmed, 0 to 1. */
  star: number;
  /** The held breath's level, 0 to 1. */
  breath: number;
}

const clamp01 = (n: number) => (n > 0 ? Math.min(1, n) : 0);

/** Loosens over the first tenth, rises with the page, and comes free over the last tenth. */
export function tracePose(progress: number): TracePose {
  const p = clamp01(progress);
  const lift = p < 0.1 ? p * 0.4 : p < 0.9 ? 0.04 + ((p - 0.1) / 0.8) * 0.76 : 0.8 + ((p - 0.9) / 0.1) * 0.2;
  return { lift, lean: p < 0.1 ? p * 140 : 14 * (1 - (p - 0.1) / 0.9), star: p, breath: p >= 1 ? 0 : p };
}

/** Below this much hidden text (px) there is nothing to scroll, and a calm reading pace stands in. */
export const SCROLL_MIN_PX = 24;

/** How far down the page the reader is. Null when the memory fits on screen. */
export function scrollProgress(el: { scrollTop: number; scrollHeight: number; clientHeight: number }): number | null {
  const hidden = el.scrollHeight - el.clientHeight;
  if (hidden <= SCROLL_MIN_PX) return null;
  // Phones round scroll positions, so the last pixel can be out of reach.
  return hidden - el.scrollTop <= 2 ? 1 : clamp01(el.scrollTop / hidden);
}

/** A calm reading time for a memory that fits on screen: about four words a second, 2 to 8 seconds. */
export function readingMs(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(8000, Math.max(2000, (words / 4) * 1000));
}
