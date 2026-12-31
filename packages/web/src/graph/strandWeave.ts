import * as THREE from "three";
import { strandFor, type StrandWeave } from "@brain/shared";

/**
 * The eight weaves on the galaxy's lines (docs/specs/lore-strands-plan-2026-12-31.md §5, step 3), drawn from King's
 * clean sheets (docs/lore/art/strands/ on the art branch): a Line is braided, a Provenance beaded, an Echo beats four
 * times, an Account is a two-tone twist, a Latch carries one closed knot, an Untied Knot one loose loop with a frayed
 * end, a Thread is plain, an Ink Line is dashes and dots.
 *
 * How it is drawn, and why:
 * - ONE ShaderMaterial program for all eight. The weave is a uniform, not a define, so three.js compiles the shader
 *   once and every strand shares it: no recompile when a different memory is selected.
 * - The pattern rides on the tube's own uv (`linkTube.ts` keeps THREE.TubeGeometry's layout: u runs source→target,
 *   v around). Lines are a few pixels wide on screen, so every weave reads ALONG its length first (beads, beats,
 *   knots, dashes) and only adds the around-the-tube twist where the tube is wide enough to show it. Shape, never
 *   colour alone, tells them apart (the accessibility rule); the two tones of an Account are a second cue only.
 * - Only the strands of the selected memory are woven (Graph3D's `linkMaterial`); every other line keeps the plain
 *   calm line. That bounds the cost by one memory's degree.
 * - One shared clock uniform, written once a frame with no allocation (PERF-6). Reduced motion stops the clock:
 *   each weave holds still, the Echo shows its four beats steadily.
 * - Soft, warm, fibrous: never the Static's silver crackle (the look rule against King's Knots).
 *
 * `weaveProfile` mirrors the fragment shader in plain TypeScript so the shapes can be measured in tests; keep the
 * two in step.
 */

export const WEAVE_INDEX: Record<StrandWeave, number> = {
  plain: 0,
  braid: 1,
  beads: 2,
  "four-beat-pulse": 3,
  "two-tone-twist": 4,
  "closed-knot": 5,
  "loose-loop": 6,
  dotted: 7,
};

/** Along-the-strand counts, fixed per weave so each reads the same at any length (the Echo is always four beats). */
export const WEAVE_COUNTS = { braid: 24, beads: 9, twist: 6, dotted: 18 } as const;
/** The Echo's four beats: one beat each in 2.4 s, then 3 s of rest (spec §5). */
export const ECHO_BEATS_S = 2.4;
export const ECHO_REST_S = 3;
/**
 * Where the Latch's knot and the Untied Knot's loop sit. Not at the very end, as on King's sheets: a line runs centre
 * to centre, so its last stretch is inside the memory's body, and a knot there was hidden (measured in the real app).
 */
/** A woven strand is drawn this much thicker than its plain line, so the weave can be read (Graph3D linkWidth). */
export const WOVEN_WIDTH = 1.8;
export const KNOT_AT = 0.7;
export const LOOP_AT = 0.66;
/** The Line's slow flow toward the heir (the source end): one crossing every ~6 s. */
const LINE_FLOW = 1 / 6;

const smooth = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const fract = (x: number): number => x - Math.floor(x);
/** A soft bump of half-width w centred on 0. */
const bump = (d: number, w: number): number => 1 - smooth(0, w, Math.abs(d));

/** Which bead of a Provenance is the missing one ("one is always missing"): fixed per strand. */
export function missingBead(seed: number): number {
  return Math.abs(Math.floor(seed)) % WEAVE_COUNTS.beads;
}

/**
 * Brightness and alpha multipliers of a weave at u (0 = source, 1 = target) and time t (seconds; frozen under
 * reduced motion). `v` is the angle round the tube (0..1). Mirrors the fragment shader below.
 */
export function weaveProfile(
  weave: StrandWeave,
  u: number,
  t = 0,
  v = 0,
  seed = 0,
): { b: number; a: number } {
  switch (weave) {
    case "braid": {
      // Three cords plaited: a tight, even ripple with a dark notch at every over-under, flowing toward the heir.
      const x = fract(u * WEAVE_COUNTS.braid + t * LINE_FLOW + v / 3);
      const ridge = Math.sin(Math.PI * x);
      return { b: 0.55 + 0.75 * Math.sqrt(ridge), a: 0.7 + 0.3 * ridge };
    }
    case "beads": {
      const k = WEAVE_COUNTS.beads;
      const i = Math.min(k - 1, Math.floor(u * k));
      const bead = i === missingBead(seed) ? 0 : bump(fract(u * k) - 0.5, 0.2);
      return { b: 0.35 + 1.3 * bead, a: 0.4 + 0.6 * bead };
    }
    case "four-beat-pulse": {
      let glow = 0;
      for (let k = 0; k < 4; k++) {
        const centre = 0.2 + 0.2 * k;
        glow = Math.max(glow, bump(u - centre, 0.045) * echoBeat(k, t));
      }
      return { b: 0.3 + 1.4 * glow, a: 0.45 + 0.55 * glow };
    }
    case "two-tone-twist": {
      // Two strands winding: long swells with a dark waist at every crossing.
      const w = Math.abs(Math.sin(Math.PI * u * WEAVE_COUNTS.twist * 2));
      return { b: 0.5 + 0.7 * w, a: 0.45 + 0.55 * w };
    }
    case "closed-knot": {
      // One compact, solid knot toward the far end, pulled tight.
      const knot = bump(u - KNOT_AT, 0.045);
      return { b: 0.85 + 1.3 * knot, a: 0.85 + 0.15 * knot };
    }
    case "loose-loop": {
      // One slack open loop (bright rim, hollow middle), then the end frays.
      const rim = Math.max(bump(u - (LOOP_AT - 0.06), 0.018), bump(u - (LOOP_AT + 0.06), 0.018));
      const hollow = bump(u - LOOP_AT, 0.045);
      // Past the loop the strand frays: thinner, ragged, never quite tied on.
      const end = smooth(LOOP_AT + 0.08, 1, u);
      const fray = 1 - end * (0.55 + 0.25 * (0.5 + 0.5 * Math.sin(u * 180)));
      return { b: (0.8 + 0.9 * rim) * (1 - 0.55 * hollow), a: Math.max(0, fray) * (1 - 0.5 * hollow) };
    }
    case "dotted": {
      // Written: dash, gap, dot, gap.
      const x = fract(u * WEAVE_COUNTS.dotted);
      const on = (x < 0.45 ? 1 : 0) + (x >= 0.6 && x < 0.72 ? 1 : 0);
      return { b: 1.15 * on, a: on };
    }
    default:
      return { b: 1, a: 1 };
  }
}

/** How bright the Echo's k-th beat is at time t: each lights in turn, then all rest softly. */
export function echoBeat(k: number, t: number): number {
  const cycle = ECHO_BEATS_S + ECHO_REST_S;
  const s = ((t % cycle) + cycle) % cycle;
  const rest = 0.5;
  if (s >= ECHO_BEATS_S) return rest;
  const beatLen = ECHO_BEATS_S / 4;
  const d = s - k * beatLen;
  if (d < 0 || d > beatLen) return rest;
  return rest + (1 - rest) * Math.sin((Math.PI * d) / beatLen);
}

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform int uWeave;
uniform float uTime;
uniform float uSeed;
varying vec2 vUv;
const vec3 GOLD = vec3(0.953, 0.851, 0.643);
const vec3 CYAN = vec3(0.70, 0.90, 1.0);
float bump(float d, float w) { return 1.0 - smoothstep(0.0, w, abs(d)); }
float echoBeat(float k, float t) {
  float cycle = ${(ECHO_BEATS_S + ECHO_REST_S).toFixed(2)};
  float s = mod(t, cycle);
  float beatLen = ${(ECHO_BEATS_S / 4).toFixed(2)};
  float d = s - k * beatLen;
  if (s >= ${ECHO_BEATS_S.toFixed(2)} || d < 0.0 || d > beatLen) return 0.5;
  return 0.5 + 0.5 * sin(3.14159265 * d / beatLen);
}
void main() {
  float u = vUv.x, v = vUv.y, t = uTime;
  float b = 1.0, a = 1.0;
  vec3 tint = uColor;
  if (uWeave == 1) {
    float x = fract(u * ${WEAVE_COUNTS.braid.toFixed(1)} + t * ${LINE_FLOW.toFixed(4)} + v / 3.0);
    float ridge = sin(3.14159265 * x);
    b = 0.55 + 0.75 * sqrt(ridge); a = 0.7 + 0.3 * ridge;
    // The three cords: every third crossing leans gold, the next cyan (a second cue; the ripple is the shape).
    float cord = mod(floor(u * ${WEAVE_COUNTS.braid.toFixed(1)} + t * ${LINE_FLOW.toFixed(4)} + v / 3.0), 3.0);
    tint = mix(uColor, cord < 1.0 ? GOLD : (cord < 2.0 ? CYAN : uColor), 0.3);
  } else if (uWeave == 2) {
    float k = ${WEAVE_COUNTS.beads.toFixed(1)};
    float i = min(k - 1.0, floor(u * k));
    float missing = mod(abs(floor(uSeed)), k);
    float bead = i == missing ? 0.0 : bump(fract(u * k) - 0.5, 0.2);
    b = 0.35 + 1.3 * bead; a = 0.4 + 0.6 * bead;
    tint = mix(uColor, mod(i, 2.0) < 1.0 ? GOLD : CYAN, 0.25 * bead);
  } else if (uWeave == 3) {
    float glow = 0.0;
    for (int k = 0; k < 4; k++) {
      float fk = float(k);
      glow = max(glow, bump(u - (0.2 + 0.2 * fk), 0.045) * echoBeat(fk, t));
    }
    b = 0.3 + 1.4 * glow; a = 0.45 + 0.55 * glow;
  } else if (uWeave == 4) {
    float w = abs(sin(3.14159265 * u * ${(WEAVE_COUNTS.twist * 2).toFixed(1)}));
    b = 0.5 + 0.7 * w; a = 0.45 + 0.55 * w;
    // Two tellers, one cord: the tones trade sides at every crossing and round the tube.
    float side = sin(6.2831853 * (u * ${WEAVE_COUNTS.twist.toFixed(1)} + v));
    tint = mix(uColor, side > 0.0 ? GOLD : CYAN, 0.35);
  } else if (uWeave == 5) {
    float knot = bump(u - ${KNOT_AT.toFixed(2)}, 0.045);
    b = 0.85 + 1.3 * knot; a = 0.85 + 0.15 * knot;
    tint = mix(uColor, GOLD, 0.35 * knot);
  } else if (uWeave == 6) {
    float rim = max(bump(u - ${(LOOP_AT - 0.06).toFixed(2)}, 0.018), bump(u - ${(LOOP_AT + 0.06).toFixed(2)}, 0.018));
    float hollow = bump(u - ${LOOP_AT.toFixed(2)}, 0.045);
    float frayEnd = smoothstep(${(LOOP_AT + 0.08).toFixed(2)}, 1.0, u);
    float fray = 1.0 - frayEnd * (0.55 + 0.25 * (0.5 + 0.5 * sin(u * 180.0)));
    b = (0.8 + 0.9 * rim) * (1.0 - 0.55 * hollow); a = max(0.0, fray) * (1.0 - 0.5 * hollow);
    tint = mix(uColor, GOLD, 0.25 * rim);
  } else if (uWeave == 7) {
    float x = fract(u * ${WEAVE_COUNTS.dotted.toFixed(1)});
    float on = (x < 0.45 ? 1.0 : 0.0) + ((x >= 0.6 && x < 0.72) ? 1.0 : 0.0);
    if (on < 0.5) discard;
    b = 1.15;
  }
  float alpha = uOpacity * a;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(min(vec3(1.0), tint * b), alpha);
}`;

/** The one clock every weave reads. Written once a frame by the galaxy tick. */
const clock = { value: 0 };

/** Advance the weave clock; under reduced motion it holds still (each weave rests on a fixed frame). */
export function setWeaveClock(seconds: number, still: boolean): void {
  clock.value = still ? 1.5 : seconds;
}

export interface WeaveColor {
  r: number; // 0..255
  g: number;
  b: number;
  a: number; // 0..1
}

/**
 * One material per woven link, cached by the link object itself (a WeakMap, so it goes when the link does). The
 * program is shared; only the uniforms differ.
 */
export class StrandWeaves {
  private readonly byLink = new WeakMap<object, THREE.ShaderMaterial>();

  materialFor(link: object, relationship: string, color: WeaveColor, seed: number): THREE.ShaderMaterial {
    let mat = this.byLink.get(link);
    if (!mat) {
      mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          uColor: { value: new THREE.Color() },
          uOpacity: { value: 1 },
          uWeave: { value: 0 },
          uTime: clock,
          uSeed: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
      });
      // three-forcegraph disposes whatever material a link holds when its own accessor hands the link back to a
      // plain line. This material is cached and comes back the next time the memory is selected, and it shares the
      // one weave program with every other strand, so that dispose must not tear it down.
      mat.dispose = () => {};
      this.byLink.set(link, mat);
    }
    const u = mat.uniforms as Record<"uColor" | "uOpacity" | "uWeave" | "uSeed", THREE.IUniform>;
    (u.uColor.value as THREE.Color).setRGB(color.r / 255, color.g / 255, color.b / 255, THREE.SRGBColorSpace);
    u.uOpacity.value = Math.min(1, color.a + 0.2);
    u.uWeave.value = WEAVE_INDEX[strandFor(relationship).weave];
    u.uSeed.value = seed;
    return mat;
  }
}
