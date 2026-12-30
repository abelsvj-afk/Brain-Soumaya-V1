/**
 * The opening fly-in (docs/specs/opening-sequence-2026-12-30.md §2).
 *
 * Before, the fly-in was react-force-graph's camera tween, which runs on the wall clock: a 300 ms stall while a model
 * compiled jumped the camera ~10 % of the way, which read as a "skipped" cinematic. This flight advances by the frame
 * time, clamped to MAX_STEP_S, so a stall slows it for an instant instead. It still lands within WALL_CAP× its
 * planned length, so a device that stalls all the way through is not held in it.
 *
 * The shot (owner: the loading video's push into the core "fades into the galaxy"): it starts close on the sun, which
 * sits where the video's core was, and pulls back along an arc to the whole-galaxy view. The pivot the camera circles
 * moves from the sun to the galaxy's centre, and the distance grows geometrically (equal ratios in equal times), so the
 * pull-back reads as one continuous move out. Pure maths, no three.js import.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Most a single frame can advance the flight: one frame at 30 fps. */
export const MAX_STEP_S = 1 / 30;
/** The flight lands no later than this many times its planned length on the wall clock. */
export const WALL_CAP = 3;
/** The HUD starts fading in this long before the flight lands. */
export const HUD_LEAD_MS = 600;
/** The sun fills this share of the screen's width at the start, matching the loading video's last frame (its core). */
export const START_SUN_SHARE = 0.34;
/** The start pose swings this far round from the resting view, so the pull-back is an arc, not a straight line. */
export const START_SWING = 0.5;

interface Spherical {
  r: number;
  az: number;
  el: number;
}

export interface IntroFlight {
  pivotFrom: Vec3;
  pivotTo: Vec3;
  from: Spherical;
  to: Spherical;
  durMs: number;
  /** Frame-time progress, ms. */
  t: number;
  /** Wall-clock start, ms. */
  wall0: number;
  hudRevealed: boolean;
  done: boolean;
}

function toSpherical(p: Vec3, c: Vec3): Spherical {
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  const dz = p.z - c.z;
  const r = Math.hypot(dx, dy, dz) || 1;
  return { r, az: Math.atan2(dx, dz), el: Math.asin(Math.max(-1, Math.min(1, dy / r))) };
}

function fromSpherical(s: Spherical, c: Vec3): Vec3 {
  const h = Math.cos(s.el) * s.r;
  return { x: c.x + Math.sin(s.az) * h, y: c.y + Math.sin(s.el) * s.r, z: c.z + Math.cos(s.az) * h };
}

/** Smootherstep: zero velocity and acceleration at both ends, so the start and the landing never jolt. */
export function ease(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** `start` is relative to `pivotFrom` (the sun), `rest` to `pivotTo` (the galaxy's centre). */
export function makeIntroFlight(pivotFrom: Vec3, pivotTo: Vec3, start: Vec3, rest: Vec3, durMs: number, wallNow: number): IntroFlight {
  const from = toSpherical(start, pivotFrom);
  const to = toSpherical(rest, pivotTo);
  // Turn the short way round.
  let d = to.az - from.az;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  to.az = from.az + d;
  return { pivotFrom, pivotTo, from, to, durMs: Math.max(0, durMs), t: 0, wall0: wallNow, hudRevealed: false, done: durMs <= 0 };
}

/** Distance from the sun's centre at which it fills `share` of the screen's width. */
export function sunStartDistance(sunRadius: number, vFovDeg: number, aspect: number, share = START_SUN_SHARE): number {
  const halfH = Math.atan(Math.tan(((vFovDeg * Math.PI) / 180) / 2) * Math.max(0.1, aspect));
  return sunRadius / Math.tan(halfH * share);
}

const lerp = (a: number, b: number, e: number) => a + (b - a) * e;
const lerpV = (a: Vec3, b: Vec3, e: number): Vec3 => ({ x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), z: lerp(a.z, b.z, e) });

export interface FlightStep {
  pos: Vec3;
  /** Where the camera looks: the moving pivot. */
  look: Vec3;
  /** True on the one step where the HUD should start fading in. */
  revealHud: boolean;
  /** True on the step that lands. */
  landed: boolean;
}

/** Advance by one frame. `frameGapS` is the real time since the last frame; it is clamped to MAX_STEP_S. */
export function stepIntroFlight(f: IntroFlight, frameGapS: number, wallNow: number): FlightStep {
  if (!f.done) {
    const gapMs = Math.max(0, frameGapS) * 1000;
    let step = Math.min(gapMs, MAX_STEP_S * 1000);
    // Behind schedule: spread what is left evenly over what is left of the wall-clock budget, so the flight still lands
    // by the cap without ever snapping the rest of the way in one frame.
    const budgetLeft = f.wall0 + f.durMs * WALL_CAP - (wallNow - gapMs);
    const left = f.durMs - f.t;
    // "Behind" = less than twice the remaining flight left in the budget. Until then a stall only ever costs one frame.
    if (budgetLeft <= gapMs) step = left;
    else if (budgetLeft < 2 * left) step = Math.max(step, (left * gapMs) / budgetLeft);
    f.t = Math.min(f.durMs, f.t + step);
  }
  const p = f.durMs > 0 ? Math.min(1, f.t / f.durMs) : 1;
  const e = ease(p);
  const look = p >= 1 ? f.pivotTo : lerpV(f.pivotFrom, f.pivotTo, e);
  const s: Spherical = {
    r: f.from.r * Math.pow(f.to.r / f.from.r, e),
    az: lerp(f.from.az, f.to.az, e),
    el: lerp(f.from.el, f.to.el, e),
  };
  let revealHud = false;
  if (!f.hudRevealed && (p >= 1 || f.durMs - f.t <= HUD_LEAD_MS)) {
    f.hudRevealed = true;
    revealHud = true;
  }
  const landed = !f.done && p >= 1;
  if (p >= 1) f.done = true;
  return {
    pos: p >= 1 ? fromSpherical(f.to, f.pivotTo) : fromSpherical(s, look),
    look,
    revealHud,
    landed: landed || (f.durMs <= 0 && revealHud),
  };
}
