import * as THREE from "three";

/**
 * Eternity's presence in a sky (docs/specs/eternity-autonomy-2026-10-29.md §2d; the look:
 * docs/specs/asset-plan-2026-12-30.md §2, "the Regard"). Never his body: when he looks into a galaxy, the white of his
 * world opens a little at the edge of your sky — a soft rift of white light with mist drifting across it (he stands in
 * the white; he is where ships go; the mirror looks back). A painted still (public/eternity/regard.webp, generated with
 * Kling and picked by eye) on one camera-facing plane; the mist and the breath are done here in the shader, so it moves
 * for as long as it is on screen and never stops dead like a clip. Brighter on a day his loop acted in this brain.
 * Additive, no depth write, no fog, no lights: one draw call. Reduced motion: it holds still.
 */
export interface EternityHalo {
  group: THREE.Group;
  /** 0..1 — faint presence (0.35) to a day he acted (1). */
  setIntensity: (k: number) => void;
  update: (tSeconds: number, reducedMotion?: boolean) => void;
  dispose: () => void;
}

/** The painted rift. Baked black at every edge, so an additive plane never shows a border. */
export const REGARD_SRC = "/eternity/regard.webp";
/** The painting's shape (432 × 768, 9:16). */
const ASPECT = 432 / 768;

/** Opacity for an intensity: faint presence → a day he acted. */
export function regardOpacity(intensity: number): number {
  return 0.22 + 0.5 * Math.max(0, Math.min(1, intensity));
}

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The mist: the same painting sampled twice with slow, small, different sways, so its wisps drift against each other
// while the rift holds its place. The breath is a gentle swell of the whole (never a flicker).
const FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform float uOpacity;
uniform float uTime;
varying vec2 vUv;
void main() {
  vec2 a = vUv + vec2(sin(vUv.y * 9.0 + uTime * 0.31) * 0.006, sin(vUv.x * 7.0 + uTime * 0.23) * 0.004);
  vec2 b = vUv + vec2(sin(vUv.y * 5.0 - uTime * 0.19) * 0.010, cos(vUv.y * 4.0 + uTime * 0.17) * 0.008);
  vec3 c = mix(texture2D(uMap, a).rgb, texture2D(uMap, b).rgb, 0.45);
  float breath = 0.9 + 0.1 * sin(uTime * 0.28);
  gl_FragColor = vec4(c * uOpacity * breath, 1.0);
  #include <colorspace_fragment>
}`;

export function buildEternityHalo(radius: number, distance: number): EternityHalo {
  const group = new THREE.Group();
  group.name = "eternity-halo";
  const height = radius * 1.5;
  const geo = new THREE.PlaneGeometry(height * ASPECT, height);
  let tex: THREE.Texture | null = null;
  try {
    tex = new THREE.TextureLoader().load(REGARD_SRC);
    tex.colorSpace = THREE.SRGBColorSpace;
  } catch {
    tex = null; // no loader (a test without a DOM): the plane draws black, which adds nothing
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uOpacity: { value: regardOpacity(0.35) }, uTime: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    fog: false,
    toneMapped: false,
  });
  const rift = new THREE.Mesh(geo, mat);
  rift.name = "eternity-regard";
  rift.frustumCulled = false;
  rift.renderOrder = -5;
  group.add(rift);
  // High in the sky ahead, facing the centre: something you notice at the edge of the heavens, not a wall.
  group.position.set(0, distance * 0.42, -distance * 0.9);
  group.lookAt(0, 0, 0);
  rift.rotation.z = -Math.PI * 0.04;
  let intensity = 0.35;
  return {
    group,
    setIntensity(k) {
      intensity = Math.max(0, Math.min(1, k));
      mat.uniforms.uOpacity!.value = regardOpacity(intensity);
    },
    update(t, reducedMotion) {
      if (reducedMotion) return; // the still: no mist, no breath
      mat.uniforms.uTime!.value = t;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      tex?.dispose();
    },
  };
}
