/**
 * Calm lines (docs/specs/calm-lines-2026-12-29.md): which galaxy connections are drawn FULL, which only as a FAINT
 * thread, and which are HIDDEN, decided by where your attention is rather than by zoom. Pure and dependency-free so
 * the rule is unit-tested and measured (scripts/measure-lines.ts) without WebGL. Graph3D computes it at its digests
 * (a settled camera, a selection, a data change), never per frame, and its colour/width accessors only read the
 * result. Nothing here deletes a connection: it only says how one is drawn right now.
 */

export type LineTier = "full" | "faint" | "hidden";
/** Calm (the default), All (the galaxy's earlier rules exactly), Off (no lines). Stored per device. */
export type LinesMode = "calm" | "all" | "off";

export interface Vec { x: number; y: number; z: number }
export interface CalmLink { key: string; source: number; target: number; /** weight + recent activity */ strength: number }

/** Faint threads: owner default F1 (2026-12-29). */
export const FAINT_OPACITY = 0.08;
/** The thinnest drawn width (the resting formula's floor is 0.7). */
export const FAINT_WIDTH = 0.35;
/** Owner default F2: each body's strongest lines kept full at rest. */
export const TOP_PER_BODY = 3;
/** Past this camera distance the view is the whole galaxy, which keeps its earlier look (it reads well). */
export const CALM_MAX_DIST = 2600;
/** Hard caps per screen shape (spec targets: ≤ 40 full on a laptop, ≤ 25 on a phone). */
export const CAPS = { phone: { full: 25, faint: 150 }, laptop: { full: 40, faint: 300 } } as const;

/** Lines within this many units of an end are "about what you're looking at". */
export function attentionRadius(dist: number): number {
  return Math.max(80, dist * 0.4);
}
/** A line passing this close to the camera cuts across the lens and is hidden. */
export function lensRadius(dist: number): number {
  return Math.max(20, dist * 0.5);
}

/** Each body's TOP_PER_BODY strongest lines (ties broken by key, so the set never depends on input order). */
export function topLinesPerBody(links: readonly CalmLink[], n = TOP_PER_BODY): Set<string> {
  const per = new Map<number, CalmLink[]>();
  for (const l of links) for (const e of [l.source, l.target]) {
    const list = per.get(e);
    if (list) list.push(l);
    else per.set(e, [l]);
  }
  const out = new Set<string>();
  for (const list of per.values()) {
    list.sort((a, b) => b.strength - a.strength || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    for (const l of list.slice(0, n)) out.add(l.key);
  }
  return out;
}

const dist2 = (a: Vec, b: Vec) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
/** Distance from point p to the segment a–b. */
export function segmentDistance(p: Vec, a: Vec, b: Vec): number {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const len2 = abx * abx + aby * aby + abz * abz;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / len2)) : 0;
  return Math.sqrt(dist2(p, { x: a.x + abx * t, y: a.y + aby * t, z: a.z + abz * t }));
}

export interface CalmInput {
  links: readonly CalmLink[];
  pos: (id: number) => Vec | undefined;
  /** What the camera looks at (the orbit target). */
  attention: Vec;
  camera: Vec;
  /** Camera to attention point. */
  dist: number;
  /** The selected or hovered body, if any. */
  activeId: number | null;
  /** Bodies lit by the selection (the active body and its neighbours). */
  lit: (id: number) => boolean;
  top: ReadonlySet<string>;
  screen: "phone" | "laptop";
  /** Is any part of the line on screen? Off-screen lines never use up a cap. Defaults to yes. */
  inView?: (a: Vec, b: Vec) => boolean;
}

/**
 * The tier of every line. A line is a candidate for FULL when, with something selected, both its ends are lit by the
 * selection; or, with nothing selected, it touches a body within the attention radius AND is one of that end's
 * strongest lines. A line cutting across the lens is hidden. Full is capped per screen shape (strongest first, then
 * closest to the attention point); everything else on screen is faint, also capped; the rest are hidden.
 */
export function calmTiers(input: CalmInput): Map<string, LineTier> {
  const R2 = attentionRadius(input.dist) ** 2;
  const lens = lensRadius(input.dist);
  const caps = CAPS[input.screen];
  const out = new Map<string, LineTier>();
  const fullC: { key: string; strength: number; near: number }[] = [];
  const faintC: { key: string; strength: number; near: number }[] = [];
  for (const l of input.links) {
    const a = input.pos(l.source), b = input.pos(l.target);
    if (!a || !b || (input.inView && !input.inView(a, b))) {
      out.set(l.key, "hidden");
      continue;
    }
    if (segmentDistance(input.camera, a, b) < lens) {
      out.set(l.key, "hidden");
      continue;
    }
    const da = dist2(a, input.attention), db = dist2(b, input.attention);
    const near = Math.min(da, db);
    const full =
      input.activeId != null
        ? input.lit(l.source) && input.lit(l.target)
        : input.top.has(l.key) && ((da < R2) || (db < R2));
    (full ? fullC : faintC).push({ key: l.key, strength: l.strength, near });
  }
  const rank = (x: { key: string; strength: number; near: number }, y: typeof x) =>
    y.strength - x.strength || x.near - y.near || (x.key < y.key ? -1 : x.key > y.key ? 1 : 0);
  fullC.sort(rank);
  fullC.slice(caps.full).forEach((c) => faintC.push(c));
  for (const c of fullC.slice(0, caps.full)) out.set(c.key, "full");
  faintC.sort(rank);
  faintC.forEach((c, i) => out.set(c.key, i < caps.faint ? "faint" : "hidden"));
  return out;
}

/** "phone" for a narrow screen, like the rest of the galaxy's layout (flyTo uses the same 720 px line). */
export function screenShape(width: number): "phone" | "laptop" {
  return width <= 720 ? "phone" : "laptop";
}

/** On-screen thickness caps in Calm, in CSS pixels. Measured 2026-12-29: close up (≈115 units) a lit, active line was
 *  drawn ≈50 px wide, a slab the size of the planet, so thickness is clutter too, not only count. */
export const FULL_MAX_PX = 4;
/**
 * The selected memory's woven strands (strandWeave.ts), owner 2026-12-31: "the lines need to be big enough to see".
 * At most a handful of lines (one memory's), so they get their own sizes: at least WOVEN_MIN_PX wide at their middle,
 * at most WOVEN_MAX_PX where they come nearest the camera (judged every frame, like every line), and still hidden when
 * one passes through the camera.
 */
export const WOVEN_MIN_PX = 7;
export const WOVEN_MAX_PX = 12;
/** World width that shows as WOVEN_MIN_PX, given world units per screen pixel at the strand's middle. */
export function wovenMinWidth(unitsPerPx: number): number {
  return WOVEN_MIN_PX * Math.max(0, unitsPerPx);
}
export const FAINT_MAX_PX = 1.5;

/** The world-unit width that shows as `px` pixels at `dist` units, for a vertical field of view `fovDeg` on a
 *  screen `heightPx` tall. Floored so a line never collapses to nothing (the tube cache's hidden width is 0.001). */
export function widthForPixels(px: number, dist: number, fovDeg: number, heightPx: number): number {
  return Math.max(0.02, (px * 2 * Math.max(dist, 1) * Math.tan((fovDeg * Math.PI) / 360)) / Math.max(heightPx, 1));
}

/** A line passing closer than this to the camera is not drawn: from inside it, any width fills the screen. */
export const LINE_NEAR_HIDE = 2;
/** The chord under-reads how close a curved line comes, so the per-frame cap is judged a little nearer than measured. */
const CURVE_SLACK = 0.7;

/**
 * Smooth frames, round 2 (owner's phone, 2026-12-30): the 4 px cap was decided once per digest, from where the camera
 * was then. A camera that moves without a gesture ending (orbiting close, a follow, the fly-in) could come right up to a
 * line that still had its far-away width — drawn as a flat band across the screen, or, passing through the camera, a
 * whole-screen colour wash. This caps a line every frame from its nearest point to the camera now.
 * `near` is the camera's distance to the line's chord.
 */
export function frameLineWidth(
  width: number,
  near: number,
  fovDeg: number,
  heightPx: number,
  maxPx: number = FULL_MAX_PX,
): { width: number; hide: boolean } {
  if (near < LINE_NEAR_HIDE) return { width, hide: true };
  return { width: Math.min(width, widthForPixels(maxPx, near * CURVE_SLACK, fovDeg, heightPx)), hide: false };
}

/**
 * Startup speed (docs/specs/startup-speed-2026-12-30.md): every packet on a line is its own mesh and its own draw call.
 * Measured on a brain whose memories were all recent: ≈900 packet meshes (two on every line) out of ≈1,400 draw calls,
 * most of them sub-pixel at the whole-galaxy view. In Calm, packets ride only on full lines, at most PACKET_LINK_CAP of
 * them (the most active first), and none at the whole-galaxy view. All keeps the earlier look.
 */
export const PACKET_LINK_CAP = 24;

/** The lines allowed to carry packets: active enough to carry them at all (> 0.45), full tier, most active first. */
export function packetLinks(candidates: { key: string; activity: number }[], cap: number = PACKET_LINK_CAP): Set<string> {
  return new Set(
    candidates
      .filter((c) => c.activity > 0.45)
      .sort((a, b) => b.activity - a.activity || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
      .slice(0, cap)
      .map((c) => c.key),
  );
}

/** On-screen width below which a line drawn from the whole-galaxy view is skipped: it cannot be seen. */
export const FAR_MIN_PX = 0.25;

/**
 * The whole-galaxy view keeps the earlier look (every line, full), except lines thinner than FAR_MIN_PX on screen,
 * which are hidden. Smooth frames (docs/specs/smooth-frames-2026-12-30.md): measured, at the resting view every one of
 * 230 tubes was a small fraction of a pixel wide — invisible, yet each was a draw call and a per-frame refit.
 */
export function farViewTiers(
  lines: readonly { key: string; a: Vec; b: Vec; width: number }[],
  camera: Vec,
  fovDeg: number,
  heightPx: number,
): Map<string, LineTier> {
  const k = heightPx / (2 * Math.tan((fovDeg * Math.PI) / 360));
  const out = new Map<string, LineTier>();
  for (const l of lines) {
    const mx = (l.a.x + l.b.x) / 2 - camera.x;
    const my = (l.a.y + l.b.y) / 2 - camera.y;
    const mz = (l.a.z + l.b.z) / 2 - camera.z;
    const d = Math.max(1e-6, Math.sqrt(mx * mx + my * my + mz * mz));
    out.set(l.key, (l.width * k) / d < FAR_MIN_PX ? "hidden" : "full");
  }
  return out;
}
