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

/**
 * The Hush on resting strands (H1; spec §3, §5): pale grey mist, never the Static's silver crackle. It begins to gather
 * a little before a strand counts as resting (STRAND_RESTING_AT = 0.7) and is full by 0.85, so it arrives gently.
 * Walking the strand (tending either memory) lifts it over HUSH_LIFT_S.
 */
export const HUSH_FROM = 0.55;
export const HUSH_FULL = 0.85;
export const HUSH_LIFT_S = 1.2;
/** How much mist lies on a strand at this rest (0 none .. 1 full). */
export function hushMist(rest: number): number {
  return smooth(HUSH_FROM, HUSH_FULL, Number.isFinite(rest) ? rest : 0);
}

/**
 * A3 resonance (docs/specs/strands-resonance-2027-01-01.md): touch a memory and each of its strands shivers once,
 * spreading outward from that memory and dying away, nearest strands first, within ~0.6 s. A tremble all along the
 * reached stretch, never one bump running down the line, so it never reads as an arrow.
 */
export const TREMBLE_SPREAD_S = 0.25; // from the touched end to the far end
export const TREMBLE_RING_S = 0.25; // how long each point shivers before it settles
export const TREMBLE_HZ = 14;
export const TREMBLE_PX = 3; // how far the shiver swells the strand, in screen px
export const TREMBLE_DELAY_MAX_S = 0.1; // the longest of a memory's strands starts this much after the shortest
/** The shiver's envelope at a point u of a strand (TS mirror of the shader, for tests): 0 when still. */
export function trembleEnvelope(u: number, t: number, at: number, fromEnd: number, delay: number): number {
  const s = t - (at + delay + Math.abs(u - fromEnd) * TREMBLE_SPREAD_S);
  if (s < 0 || s > TREMBLE_RING_S) return 0;
  const k = 1 - s / TREMBLE_RING_S;
  return k * k;
}

const VERT = /* glsl */ `
uniform float uTime;
uniform float uTrembleAt;
uniform float uTrembleFrom;
uniform float uTrembleDelay;
uniform float uPxScale;
varying vec2 vUv;
varying vec3 vWorld;
varying float vTremble;
void main() {
  vUv = uv;
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float s = uTime - (uTrembleAt + uTrembleDelay + abs(uv.x - uTrembleFrom) * ${TREMBLE_SPREAD_S.toFixed(3)});
  float env = (s < 0.0 || s > ${TREMBLE_RING_S.toFixed(3)}) ? 0.0 : pow(1.0 - s / ${TREMBLE_RING_S.toFixed(3)}, 2.0);
  vTremble = env;
  if (env > 0.0) {
    float shiver = env * sin(6.2831853 * ${TREMBLE_HZ.toFixed(1)} * s);
    mv.xyz += normalize(normalMatrix * normal) * shiver * ${TREMBLE_PX.toFixed(1)} * max(-mv.z, 1.0) * uPxScale;
  }
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform int uWeave;
uniform float uTime;
uniform float uSeed;
uniform float uMistFrom;
uniform float uMistTo;
uniform float uMistAt;
uniform sampler2D uMistTex;
uniform float uMistTexOn;
varying vec2 vUv;
uniform vec3 uShipPos;
uniform float uShipR;
uniform float uWalkU;
uniform float uDrawU;
varying vec3 vWorld;
varying float vTremble;
// A2 (strands-fly-the-line spec): the Hush parts within about two hull-lengths of her ship, and on a strand the
// player asked her to fly, it stays lifted behind her (u below how far she has come) while the strand brightens.
float hushPart() { return 1.0 - smoothstep(uShipR, uShipR * 2.2, distance(vWorld, uShipPos)); }
float walkedBehind(float u) { return uWalkU < 0.0 ? 0.0 : 1.0 - smoothstep(uWalkU - 0.1, uWalkU, u); }
const vec3 HUSH = vec3(0.80, 0.82, 0.86);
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
  // A1: a new strand threads itself from its first memory; nothing past the tip yet.
  if (u > uDrawU) discard;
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
  // The Hush: drifting banks of pale mist lie on a resting strand, softening its weave (never hiding its shape).
  float mist = mix(uMistFrom, uMistTo, smoothstep(uMistAt, uMistAt + ${HUSH_LIFT_S.toFixed(2)}, t));
  // A3: the shiver brightens the strand where it passes.
  b += 0.8 * vTremble;
  // The draw-on's leading tip: a soft bright knot of light where the strand is being woven.
  float tip = uDrawU < 1.0 ? bump(u - uDrawU, 0.035) : 0.0;
  b += 1.4 * tip;
  tint = mix(tint, vec3(1.0), 0.5 * tip);
  float walked = walkedBehind(u);
  mist *= (1.0 - hushPart()) * (1.0 - walked);
  b *= 1.0 + 0.45 * walked; // re-woven: the strand brightens down its length behind her
  if (mist > 0.001) {
    // The fog banks are King's H1 art (public/strands/hush-mist.webp: the sheet's main view, greyscale, seamless),
    // drifting along the strand over ~8 s; a drawn fog stands in until it has loaded, or if it cannot.
    float bank = uMistTexOn > 0.5
      ? texture2D(uMistTex, vec2(u * 1.5 - t / 8.0, 0.32 + 0.36 * v)).r
      : 0.5 + 0.5 * sin(6.2831853 * (u * 2.3 - t / 8.0)) * sin(6.2831853 * (u * 0.9 + t / 13.0));
    b = mix(b, 0.45 + 0.85 * bank, 0.6 * mist);
    tint = mix(tint, HUSH, 0.7 * mist);
    a *= 1.0 - 0.45 * mist * (1.0 - bank);
  }
  float alpha = uOpacity * a;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(min(vec3(1.0), tint * b), alpha);
}`;

/**
 * The Hush's fog layer (owner 2026-12-31: "the mist needs to be hovering, fogging around the lines themselves"): a soft
 * shell around each resting woven strand. It draws the strand's own tube a second time, pushed out along its normals
 * by FOG_PX on screen (in the vertex shader), so it costs no geometry work: the tube is already refit each frame. Dense where the shell faces the camera and fading to nothing at its edge, so it reads as fog lying on
 * the line, not a fat tube. Its banks are King's H1 art drifting slowly; the weave inside keeps its own patterns and
 * pulses untouched. It shares the strand's mist timing, so walking the strand clears the fog with the mist.
 */
const FOG_VERT = /* glsl */ `
uniform float uFogPx;
uniform float uPxScale;
varying vec2 vUv;
varying vec3 vWorld;
varying float vTremble;
varying vec3 vN;
varying vec3 vV;
void main() {
  vUv = uv;
  vTremble = 0.0;
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  // Pushed out by the same number of screen pixels all along the strand (its depth times one pixel's size), so the
  // fog hangs equally thick near the camera and far from it, and never balloons as a strand passes close.
  mv.xyz += vN * uFogPx * max(-mv.z, 1.0) * uPxScale;
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const FOG_FRAG = /* glsl */ `
uniform float uTime;
uniform float uMistFrom;
uniform float uMistTo;
uniform float uMistAt;
uniform sampler2D uMistTex;
uniform float uMistTexOn;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
uniform vec3 uShipPos;
uniform float uShipR;
uniform float uWalkU;
uniform float uDrawU;
varying vec3 vWorld;
varying float vTremble;
// A2 (strands-fly-the-line spec): the Hush parts within about two hull-lengths of her ship, and on a strand the
// player asked her to fly, it stays lifted behind her (u below how far she has come) while the strand brightens.
float hushPart() { return 1.0 - smoothstep(uShipR, uShipR * 2.2, distance(vWorld, uShipPos)); }
float walkedBehind(float u) { return uWalkU < 0.0 ? 0.0 : 1.0 - smoothstep(uWalkU - 0.1, uWalkU, u); }
const vec3 HUSH = vec3(0.80, 0.82, 0.86);
void main() {
  float t = uTime;
  if (vUv.x > uDrawU) discard;
  float mist = mix(uMistFrom, uMistTo, smoothstep(uMistAt, uMistAt + ${HUSH_LIFT_S.toFixed(2)}, t));
  mist *= (1.0 - hushPart()) * (1.0 - walkedBehind(vUv.x));
  if (mist < 0.01) discard;
  float bank = uMistTexOn > 0.5
    ? texture2D(uMistTex, vec2(vUv.x * 1.2 - t / 9.0, 0.5 + 0.2 * sin(6.2831853 * (vUv.y + t / 23.0)))).r
    : 0.5 + 0.5 * sin(6.2831853 * (vUv.x * 2.0 - t / 9.0)) * sin(6.2831853 * (vUv.y + t / 23.0));
  float face = abs(dot(normalize(vN), normalize(vV)));
  // The tube has six sides, so its shell's outer facets still face the camera by about half: fade from there, and let
  // the art's banks break the edge so the outline is wispy, never a band.
  float body = smoothstep(0.25 + 0.3 * (1.0 - bank), 0.9, face);
  // Fade where the strand meets its memories, so the fog lies on the line, not on the bodies.
  float ends = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
  float alpha = mist * body * ends * (0.35 + 0.65 * bank) * 0.8;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(HUSH * (0.75 + 0.35 * bank), alpha);
}`;
/** How far the fog reaches out from the strand, in screen px. */
export const FOG_PX = 30;
/** One screen pixel's size per unit of depth (2·tan(fov/2)/height): shared by every fog, written once a frame. */
const pxScale = { value: 0.0012 };
export function setFogPixelScale(fovDeg: number, heightPx: number): void {
  pxScale.value = (2 * Math.tan((fovDeg * Math.PI) / 360)) / Math.max(1, heightPx);
}
const skipRaycast = (): void => {};

/** The one clock every weave reads. Written once a frame by the galaxy tick. */
const clock = { value: 0 };

/** Her ship, for the Hush to part around (A2): one shared position and radius, written once a frame. */
const shipPos = { value: new THREE.Vector3(1e9, 1e9, 1e9) };
const shipR = { value: 1 };
export function setShipForMist(x: number, y: number, z: number, radius: number): void {
  shipPos.value.set(x, y, z);
  shipR.value = Math.max(1, radius);
}
/** No ship in the galaxy (or hidden): the mist parts for nothing. */
export function clearShipForMist(): void {
  shipPos.value.set(1e9, 1e9, 1e9);
}

/** King's Hush art as the mist's fog banks: one shared texture, loaded once, the first time a strand is woven. */
export const HUSH_MIST_URL = "/strands/hush-mist.webp";
const mistTex = { value: null as THREE.Texture | null };
const mistTexOn = { value: 0 };
let mistRequested = false;
function requestMistTexture(): void {
  if (mistRequested || typeof document === "undefined") return;
  mistRequested = true;
  new THREE.TextureLoader().load(
    HUSH_MIST_URL,
    (tex) => {
      tex.wrapS = THREE.RepeatWrapping; // the strip is seamless along the strand
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.colorSpace = THREE.NoColorSpace; // read as fog density, not shown as colour
      mistTex.value = tex;
      mistTexOn.value = 1;
    },
    undefined,
    () => { /* no asset / decode failed: the drawn fog stays, never throw */ },
  );
}

/** Advance the weave clock; under reduced motion it holds still (each weave rests on a fixed frame). */
let clockStill = false;
export function setWeaveClock(seconds: number, still: boolean): void {
  clockStill = still;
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
  private readonly fogByLink = new WeakMap<object, THREE.Mesh>();

  /**
   * The fog shell for a woven strand while mist lies on it (or is still lifting), else null. Cached per link, so a
   * frame only reads it. Graph3D parents it to the link's object, gives it the link's geometry and sets its radius.
   */
  fogFor(link: object): THREE.Mesh | null {
    const weave = this.byLink.get(link);
    if (!weave) return null;
    const wu = weave.uniforms;
    if ((wu.uMistTo!.value as number) <= 0.001 && (wu.uMistFrom!.value as number) <= 0.001) return null;
    let fog = this.fogByLink.get(link);
    if (!fog) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: FOG_VERT,
        fragmentShader: FOG_FRAG,
        uniforms: {
          uFogPx: { value: FOG_PX },
          uPxScale: pxScale,
          uTime: clock,
          // The same uniform objects as the strand's weave: one mist, one lift.
          uMistFrom: wu.uMistFrom!,
          uMistTo: wu.uMistTo!,
          uMistAt: wu.uMistAt!,
          uMistTex: mistTex,
          uMistTexOn: mistTexOn,
          uShipPos: shipPos,
          uShipR: shipR,
          uWalkU: wu.uWalkU!,
          uDrawU: wu.uDrawU!,
        },
        transparent: true,
        depthWrite: false,
      });
      fog = new THREE.Mesh(undefined, mat);
      fog.raycast = skipRaycast; // taps go to the strand, never its fog
      fog.frustumCulled = false; // shares a tube whose bounds lag its refits; only a handful are ever shown
      fog.renderOrder = 9; // before the strand (10): the weave and its pulses always draw crisp over the fog
      fog.name = "strand-hush-fog";
      this.fogByLink.set(link, fog);
    }
    return fog;
  }

  /**
   * How far her ship has come down a strand the player asked her to fly (0..1 along it, source to target). Only ever
   * grows during a walk, so a wobble of her flight never lets the mist creep back behind her. No-op for a strand
   * that is not woven yet.
   */
  walkTo(link: object, u: number): void {
    const w = this.byLink.get(link)?.uniforms.uWalkU;
    if (w && u > (w.value as number)) w.value = Math.min(1.06, u);
  }

  /**
   * A3: start this strand's shiver from one end (0 = its source end, 1 = its target end), once per touch serial.
   * Nothing under reduced motion (the clock is still).
   */
  trembleFrom(link: object, serial: number, fromEnd: number, delay: number): void {
    const mat = this.byLink.get(link);
    if (!mat || clockStill || mat.userData.trembleSerial === serial) return;
    mat.userData.trembleSerial = serial;
    mat.uniforms.uTrembleAt!.value = clock.value;
    mat.uniforms.uTrembleFrom!.value = fromEnd;
    mat.uniforms.uTrembleDelay!.value = delay;
  }

  /** A1: how much of a new strand has threaded itself (0..1); 1 or more draws it whole. */
  drawTo(link: object, p: number): void {
    const d = this.byLink.get(link)?.uniforms.uDrawU;
    if (d) d.value = p >= 1 ? 2 : Math.max(0, p);
  }

  /** End a walk's trail early (the walk was dropped). */
  endWalk(link: object): void {
    const w = this.byLink.get(link)?.uniforms.uWalkU;
    if (w) w.value = -1;
  }

  /** The fog of a link that has one, without making it (to hide it when the strand stops being woven). */
  existingFog(link: object): THREE.Mesh | undefined {
    return this.fogByLink.get(link);
  }

  materialFor(link: object, relationship: string, color: WeaveColor, seed: number, rest = 0): THREE.ShaderMaterial {
    let mat = this.byLink.get(link);
    const fresh = !mat;
    if (!mat) {
      requestMistTexture();
      mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          uColor: { value: new THREE.Color() },
          uOpacity: { value: 1 },
          uWeave: { value: 0 },
          uTime: clock,
          uSeed: { value: 0 },
          uMistFrom: { value: 0 },
          uMistTo: { value: 0 },
          uMistAt: { value: -1e6 },
          uMistTex: mistTex,
          uMistTexOn: mistTexOn,
          uShipPos: shipPos,
          uShipR: shipR,
          uWalkU: { value: -1 },
          uDrawU: { value: 2 },
          uTrembleAt: { value: -1e6 },
          uTrembleFrom: { value: 0 },
          uTrembleDelay: { value: 0 },
          uPxScale: pxScale,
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
    const u = mat.uniforms as Record<
      "uColor" | "uOpacity" | "uWeave" | "uSeed" | "uMistFrom" | "uMistTo" | "uMistAt",
      THREE.IUniform
    >;
    (u.uColor.value as THREE.Color).setRGB(color.r / 255, color.g / 255, color.b / 255, THREE.SRGBColorSpace);
    u.uOpacity.value = Math.min(1, color.a + 0.2);
    u.uWeave.value = WEAVE_INDEX[strandFor(relationship).weave];
    u.uSeed.value = seed;
    // The mist eases from where it is now to where the strand's rest puts it (lifting over HUSH_LIFT_S when the
    // strand is walked). Set only when the target changes, so the shader does the easing with no per-frame work.
    const to = hushMist(rest);
    if (fresh) {
      // A strand that first appears is simply as rested as it is: no easing in from clear.
      u.uMistFrom.value = to;
      u.uMistTo.value = to;
    } else if (to !== u.uMistTo.value) {
      const now = clock.value;
      const k = Math.min(1, Math.max(0, (now - u.uMistAt.value) / HUSH_LIFT_S));
      u.uMistFrom.value = clockStill ? to : u.uMistFrom.value + (u.uMistTo.value - u.uMistFrom.value) * (k * k * (3 - 2 * k));
      u.uMistTo.value = to;
      u.uMistAt.value = clockStill ? -1e6 : now;
      // The tend landed (or the strand rested further): the walk's trail has done its work; the lift takes over.
      mat.uniforms.uWalkU!.value = -1;
    }
    return mat;
  }
}

/**
 * Which strands are woven, and how big (spec §5: "a strand is drawn with its weave only when it is lit or near").
 * - "selected": a strand of the selected memory. While a memory is selected, only its strands are woven (focus).
 * - "near": nothing selected, the camera zoomed in (not the whole-galaxy view), and the line drawn FULL by Calm, which
 *   already means "about what you're looking at" and is capped (≤ 40 laptop, ≤ 25 phone).
 * Faint and hidden lines are never woven. Pure, so the rule is tested without WebGL.
 */
export type WeaveMode = "selected" | "near" | null;
export function weaveMode(
  selected: number | null,
  source: number,
  target: number,
  tier: "full" | "faint" | "hidden" | undefined,
  farView: boolean | null,
  drawn: boolean,
): WeaveMode {
  if (!drawn || tier === "faint" || tier === "hidden") return null;
  if (selected !== null) return source === selected || target === selected ? "selected" : null;
  return farView === false && tier === "full" ? "near" : null;
}
/** A1: a new strand threads itself in 0.9–1.6 s by its length (world units). */
export const DRAW_ON_MIN_S = 0.9;
export const DRAW_ON_MAX_S = 1.6;
export function drawOnSeconds(length: number): number {
  return DRAW_ON_MIN_S + (DRAW_ON_MAX_S - DRAW_ON_MIN_S) * Math.min(1, Math.max(0, length) / 1200);
}
/** At most this many new strands wait to draw themselves; a later one appears plain. */
export const DRAW_ON_WAITING_MAX = 3;
/** A new strand still waiting this long after it formed gives up and appears plain. */
export const DRAW_ON_GIVE_UP_MS = 60_000;
/** Whether a newly formed strand is filed to draw itself, given how many already wait (pure, for the rule's test). */
export function shouldDrawOn(waiting: number, calm: boolean): boolean {
  return !calm && waiting < DRAW_ON_WAITING_MAX;
}
/** The eased progress of a draw that started at `startMs` (smooth start and finish). */
export function drawOnProgress(nowMs: number, startMs: number, seconds: number): number {
  const k = Math.min(1, Math.max(0, (nowMs - startMs) / (seconds * 1000)));
  return k * k * (3 - 2 * k);
}
/** On-screen width limits per mode, in px: [at least, at the strand's middle; at most, nearest the camera]. */
export const WOVEN_PX: Record<Exclude<WeaveMode, null>, { min: number; max: number }> = {
  selected: { min: 7, max: 12 },
  near: { min: 5, max: 8 },
};
