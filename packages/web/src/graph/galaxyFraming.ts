/**
 * Camera framing for the home galaxy (docs/specs/rendering-by-distance-2026-12-30.md, R1–R3; owner-approved 2026-12-30).
 * Pure maths, so it is unit-tested without WebGL; Graph3D wires it in.
 *
 * R1: the whole-galaxy view fits MOST memories (a percentile of their distances from the sun), not the single farthest
 *     one, and looks at the sun, so a few outliers no longer shrink everyone else to dots and pinch-zoom heads into the
 *     galaxy instead of empty space beside the sun.
 * R2: tapping a memory stops where it fills the same share of the screen whatever its size, on its sunlit side.
 * R3: a memory's name never draws taller than a set number of pixels, and names right beside the camera fade out.
 */

/** R1: the share of memories the whole-galaxy view fits (owner's pick: the 90th percentile). */
export const GALAXY_FIT_PERCENTILE = 0.9;

/** The p-th percentile (0..1) of `values`, linearly interpolated. 0 for an empty list. */
export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const i = Math.min(s.length - 1, Math.max(0, p * (s.length - 1)));
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  const a = s[lo] ?? 0;
  const b = s[hi] ?? a;
  return a + (b - a) * (i - lo);
}

/**
 * R1: the radius the whole-galaxy view must enclose, centred on the sun (the world origin). `distances` are each
 * memory's distance from the sun; `minRadius` keeps a tiny or empty galaxy from framing closer than the sun itself.
 */
export function galaxyFitRadius(distances: number[], minRadius: number, p = GALAXY_FIT_PERCENTILE): number {
  return Math.max(minRadius, percentile(distances, p));
}

/** R2: a tapped body's diameter as a share of the screen height (owner's pick: about a fifth)… */
export const FOCUS_HEIGHT_SHARE = 0.2;
/** …but never wider than this share of the screen width (a phone is tall and narrow). */
export const FOCUS_WIDTH_SHARE = 0.4;
/** Closest the camera stops, in world units, so the smallest asteroid is never inside the near zone. */
export const FOCUS_MIN_DIST = 28;

/**
 * R2: how far from a body of `radius` (world units) the camera stops so its diameter covers FOCUS_HEIGHT_SHARE of the
 * screen height (capped at FOCUS_WIDTH_SHARE of the width). `fovDeg` is the camera's vertical field of view.
 * Projected radius in px = radius / (dist · tan(fov/2)) · viewH / 2, solved for dist.
 */
export function focusDistance(radius: number, fovDeg: number, viewW: number, viewH: number): number {
  const w = viewW > 0 ? viewW : 1;
  const h = viewH > 0 ? viewH : 1;
  const targetPx = Math.min(FOCUS_HEIGHT_SHARE * h, FOCUS_WIDTH_SHARE * w);
  const tanHalf = Math.tan(((fovDeg > 0 ? fovDeg : 50) * Math.PI) / 360);
  return Math.max(FOCUS_MIN_DIST, (radius * h) / (targetPx * tanHalf));
}

/** R5: following her ship, her hull's bounding sphere (her full length) spans this share of the screen height — seen from behind she reads about a third of that… */
export const SHIP_HEIGHT_SHARE = 0.4;
/** …but never more than this share of the width (a phone is narrow). */
export const SHIP_WIDTH_SHARE = 0.75;
/** Closest the follow camera sits, in world units. */
export const SHIP_MIN_DIST = 8;

/** R5: follow distance for a hull of bounding `radius`, so she reads the same size on any screen shape. */
export function shipFollowDistance(radius: number, fovDeg: number, viewW: number, viewH: number): number {
  const w = viewW > 0 ? viewW : 1;
  const h = viewH > 0 ? viewH : 1;
  const targetPx = Math.min(SHIP_HEIGHT_SHARE * h, SHIP_WIDTH_SHARE * w);
  const tanHalf = Math.tan(((fovDeg > 0 ? fovDeg : 50) * Math.PI) / 360);
  return Math.max(SHIP_MIN_DIST, (radius * h) / (targetPx * tanHalf));
}

type V3 = { x: number; y: number; z: number };

/** R2: how sunlit the arrival view must be: cos of the angle between "camera from body" and "sun from body". */
export const FOCUS_MIN_SUNLIT = 0.35;

/**
 * R2: the direction (unit vector, from the body towards the camera) to arrive from. Keeps `from` (the camera's current
 * direction, so the flight stays short) when it already sees enough of the lit side; otherwise swings it towards the
 * sun just far enough. The sun sits at the world origin. A body at the origin has no lit side and keeps `from`.
 */
export function sunlitDirection(from: V3, body: V3, minDot = FOCUS_MIN_SUNLIT): V3 {
  const norm = (v: V3): V3 => {
    const l = Math.hypot(v.x, v.y, v.z);
    return l > 1e-9 ? { x: v.x / l, y: v.y / l, z: v.z / l } : { x: 0, y: 0, z: 1 };
  };
  const d = norm(from);
  const bl = Math.hypot(body.x, body.y, body.z);
  if (bl < 1e-6) return d;
  const s = { x: -body.x / bl, y: -body.y / bl, z: -body.z / bl };
  const dot = (a: V3) => a.x * s.x + a.y * s.y + a.z * s.z;
  if (dot(d) >= minDot) return d;
  // Walk from `from` towards the sun in small steps; the first step past minDot wins (at most 20 steps; t=1 is the sun).
  for (let i = 1; i <= 20; i++) {
    const t = i / 20;
    const c = norm({ x: d.x * (1 - t) + s.x * t, y: d.y * (1 - t) + s.y * t, z: d.z * (1 - t) + s.z * t });
    if (dot(c) >= minDot) return c;
  }
  return s;
}

/** R3: tallest a memory's name may draw, in CSS pixels. */
export const LABEL_MAX_PX = 28;
/** R3: names of bodies closer to the camera than NEAR_IN are hidden, fading back in by NEAR_OUT (world units). */
export const LABEL_NEAR_IN = 18;
export const LABEL_NEAR_OUT = 40;

/**
 * R3: the factor (0..1] to scale a name by so its on-screen height stays at most LABEL_MAX_PX. `worldH` is the
 * sprite's height in world units, `dist` its distance from the camera, `fovDeg` the vertical field of view.
 */
export function labelCapFactor(worldH: number, dist: number, fovDeg: number, viewH: number, maxPx = LABEL_MAX_PX): number {
  if (!(worldH > 0) || !(dist > 0) || !(viewH > 0)) return 1;
  const px = (worldH / (2 * dist * Math.tan(((fovDeg > 0 ? fovDeg : 50) * Math.PI) / 360))) * viewH;
  return px > maxPx ? maxPx / px : 1;
}

/** R3: opacity multiplier for a name by how close its body is to the camera (0 inside NEAR_IN, 1 past NEAR_OUT). */
export function labelNearFade(dist: number): number {
  return Math.min(1, Math.max(0, (dist - LABEL_NEAR_IN) / (LABEL_NEAR_OUT - LABEL_NEAR_IN)));
}
