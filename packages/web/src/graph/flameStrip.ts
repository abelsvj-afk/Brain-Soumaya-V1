import * as THREE from "three";
import { prefersReducedMotion } from "./motion.js";

/**
 * Her engine flame as a painted loop (render audit A3, spec rendering-by-distance §11). A short Kling clip of a
 * flame seen side-on, on black, cut into a sprite sheet (`public/flame/flame.webp`, grey = brightness). It is drawn
 * on one strip that lies along the flame's axis (her +z, out of the nozzle) and turns about that axis to face the
 * camera, so seen from the side it is a real flame shape, not a round glow. The grey is tinted by her trail colour,
 * and its brightest part goes white-hot. Seen straight down the axis the strip fades out; the round glow sprites
 * of the flame (enginePlume.ts) carry the look from there.
 *
 * The sheet plays at FLAME_FPS, cross-fading between frames. Reduced motion holds one frame. Until the sheet loads
 * (or if it fails) the strip stays hidden and the flame is the glow sprites alone, as before.
 */

export const FLAME_SHEET_URL = "/flame/flame.webp";
export const FLAME_COLS = 4;
export const FLAME_ROWS = 4;
export const FLAME_FRAMES = FLAME_COLS * FLAME_ROWS;
export const FLAME_FPS = 18;
/** How much the flame hides what is behind it (0 = purely additive, 1 = opaque where brightest). */
export const FLAME_COVER = 0.7;

let sheet: THREE.Texture | null = null;
let sheetFailed = false;
const waiting = new Set<(t: THREE.Texture) => void>();

/** Load the sheet once for every flame; callers get it when it arrives (never, if it fails). */
function requestSheet(cb: (t: THREE.Texture) => void): void {
  if (sheet) return cb(sheet);
  if (sheetFailed || typeof document === "undefined") return;
  const first = waiting.size === 0;
  waiting.add(cb);
  if (!first) return;
  new THREE.TextureLoader().load(
    FLAME_SHEET_URL,
    (t) => {
      t.colorSpace = THREE.NoColorSpace; // a brightness mask, not a colour picture
      t.minFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      sheet = t;
      for (const w of waiting) w(t);
      waiting.clear();
    },
    undefined,
    () => {
      sheetFailed = true;
      waiting.clear();
    },
  );
}

/** Which two frames to blend at time `t` seconds, and how far between them. */
export function flameFrameAt(t: number, fps = FLAME_FPS, frames = FLAME_FRAMES): { a: number; b: number; mix: number } {
  const f = Math.max(0, t) * fps;
  const a = Math.floor(f) % frames;
  return { a, b: (a + 1) % frames, mix: f - Math.floor(f) };
}

const VERT = /* glsl */ `
  uniform float uLength;
  uniform float uWidth;
  varying vec2 vUv;
  varying float vSide;
  void main() {
    vUv = uv;
    vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec3 axis = (modelViewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz;
    float axisLen = max(length(axis), 1e-6);
    axis /= axisLen;
    vec3 toCam = normalize(-c.xyz);
    vec3 side = cross(axis, toCam);
    float s = length(side);
    // 1 seen side-on, 0 seen down the axis (the strip would be an edge-on sliver).
    vSide = clamp((s - 0.15) / 0.5, 0.0, 1.0);
    side = s > 1e-4 ? side / s : vec3(1.0, 0.0, 0.0);
    // The model matrix's scale applies to length and width alike.
    vec3 p = c.xyz + axis * (uv.x * uLength * axisLen) + side * ((uv.y - 0.5) * uWidth * axisLen);
    gl_Position = projectionMatrix * vec4(p, 1.0);
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uSheet;
  uniform vec2 uGrid;
  uniform float uFrameA;
  uniform float uFrameB;
  uniform float uMix;
  uniform vec3 uTint;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vSide;
  vec2 cell(float f, vec2 uv) {
    float col = mod(f, uGrid.x);
    float row = floor(f / uGrid.x);
    // Row 0 is the top row of the sheet; texture v runs bottom-up.
    return vec2((col + uv.x) / uGrid.x, 1.0 - (row + 1.0 - uv.y) / uGrid.y);
  }
  void main() {
    float a = texture2D(uSheet, cell(uFrameA, vUv)).r;
    float b = texture2D(uSheet, cell(uFrameB, vUv)).r;
    float l = mix(a, b, uMix) * uOpacity * vSide;
    vec3 col = mix(uTint, vec3(1.0), smoothstep(0.55, 0.95, l));
    // Premultiplied: on black this is exactly additive (col * l); over a bright floor the alpha term darkens what is
    // behind, so her colour still shows instead of everything summing to white (render audit: flame washout).
    gl_FragColor = vec4(col * l, l * FLAME_COVER);
  }
`;

export interface FlameStrip {
  mesh: THREE.Mesh;
  /** Length out of the nozzle, width across, and brightness 0..1. */
  set: (length: number, width: number, opacity: number) => void;
  setTint: (c: THREE.Color) => void;
  dispose: () => void;
}

const _axis = new THREE.Vector3();
const _toCam = new THREE.Vector3();
const _pos = new THREE.Vector3();

/** How side-on the strip is seen: 1 from the side, 0 straight down its axis (the same ramp the vertex shader uses). */
export function sideViewFactor(axisWorld: THREE.Vector3, toCamera: THREE.Vector3): number {
  const s = _pos.crossVectors(axisWorld, toCamera).length();
  return Math.min(1, Math.max(0, (s - 0.15) / 0.5));
}

/** `onView` is told, each frame it is drawn, how side-on the camera sees it (sideViewFactor). */
export function createFlameStrip(tint: THREE.Color, onLoad?: () => void, onView?: (side: number) => void): FlameStrip {
  const geo = new THREE.PlaneGeometry(1, 1);
  const uniforms = {
    uSheet: { value: null as THREE.Texture | null },
    uGrid: { value: new THREE.Vector2(FLAME_COLS, FLAME_ROWS) },
    uFrameA: { value: 0 },
    uFrameB: { value: 1 },
    uMix: { value: 0 },
    uTint: { value: tint.clone() },
    uOpacity: { value: 0 },
    uLength: { value: 1 },
    uWidth: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    defines: { FLAME_COVER: FLAME_COVER.toFixed(2) },
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "engine-flame-strip";
  mesh.frustumCulled = false; // the shader places it; its geometry's own bounds mean nothing
  mesh.raycast = () => {};
  mesh.visible = false;
  mesh.renderOrder = 2;
  const still = prefersReducedMotion();
  const t0 = performance.now();
  mesh.onBeforeRender = (_r, _s, camera) => {
    if (onView) {
      _axis.set(0, 0, 1).transformDirection(mesh.matrixWorld);
      mesh.getWorldPosition(_pos);
      _toCam.setFromMatrixPosition(camera.matrixWorld).sub(_pos).normalize();
      onView(sideViewFactor(_axis, _toCam));
    }
    const fr = still ? { a: 3, b: 3, mix: 0 } : flameFrameAt((performance.now() - t0) / 1000);
    uniforms.uFrameA.value = fr.a;
    uniforms.uFrameB.value = fr.b;
    uniforms.uMix.value = fr.mix;
  };
  let disposed = false;
  requestSheet((t) => {
    if (disposed) return;
    uniforms.uSheet.value = t;
    mesh.visible = true;
    // Never synchronously: with the sheet already cached this runs inside createFlameStrip, before the caller is ready.
    if (onLoad) queueMicrotask(() => !disposed && onLoad());
  });
  return {
    mesh,
    set(length, width, opacity) {
      uniforms.uLength.value = length;
      uniforms.uWidth.value = width;
      uniforms.uOpacity.value = opacity;
    },
    setTint(c) {
      uniforms.uTint.value.copy(c);
    },
    dispose() {
      disposed = true;
      geo.dispose();
      mat.dispose(); // the sheet is shared by every flame and kept
      mesh.removeFromParent();
    },
  };
}
