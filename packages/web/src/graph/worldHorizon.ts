import * as THREE from "three";

/**
 * A painted horizon for the open story worlds (render audit A5, spec rendering-by-distance §12). One Kling matte painting
 * (21:9) wraps the world on an open cylinder just beyond the scene's own edge, mirrored once so its two joins match. The
 * painting's horizon line (a third of the way up) sits at floor level, so the floor's far edge meets it. Its lower edge is
 * hidden by the floor; its top fades out so the shared starfield shows above it.
 *
 * It takes the world's fog by distance like everything else, but never more than `haze`, so it stays as a far shape
 * through the fog instead of vanishing (that is the point of it). Until the picture loads, or if it fails, nothing is
 * drawn: the world looks as it did. Nothing moves, so reduced motion needs nothing.
 */

export interface HorizonSpec {
  /** Served path of the painting, 21:9. */
  url: string;
  /** Most fog it ever takes, 0..1. */
  haze?: number;
  /** Brightness of the painting, so it sits under the scene's own light. */
  gain?: number;
  /** Height of the painting's own horizon line from its bottom edge, 0..1 (measured per painting). */
  line?: number;
}

/** Where a painting's horizon line sits by default, from its bottom edge (the prompts put it in the lower third). */
export const HORIZON_LINE_V = 0.33;
/** The painting goes round twice (once mirrored), so its two joins are the same pixels. */
export const HORIZON_WRAPS = 2;
const PAINTING_ASPECT = 21 / 9;

/** Radius and height of the band for a scene whose horizontal extent from the origin is `extent`. */
export function horizonBand(extent: number, line = HORIZON_LINE_V): { radius: number; height: number; bottom: number } {
  const radius = Math.min(7000, Math.max(900, extent * 1.25));
  // Each wrap covers 1/HORIZON_WRAPS of the circumference at the painting's own aspect.
  const height = (2 * Math.PI * radius) / HORIZON_WRAPS / PAINTING_ASPECT;
  return { radius, height, bottom: -line * height };
}

/** Farthest horizontal reach of a scene from its origin, from its bounding box. */
export function sceneExtent(group: THREE.Object3D): number {
  const box = new THREE.Box3().setFromObject(group);
  if (box.isEmpty()) return 0;
  return Math.max(Math.abs(box.min.x), Math.abs(box.max.x), Math.abs(box.min.z), Math.abs(box.max.z));
}

const VERT = /* glsl */ `
  varying vec2 vUv;
  varying float vDist;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDist = length(mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uFog;
  uniform float uDensity;
  uniform float uHaze;
  uniform float uGain;
  uniform float uWraps;
  varying vec2 vUv;
  varying float vDist;
  void main() {
    // Mirror every other wrap: u runs 0→1 then 1→0, so each join meets the same column.
    float u = vUv.x * uWraps;
    float k = mod(floor(u), 2.0);
    u = fract(u);
    u = k > 0.5 ? 1.0 - u : u;
    vec3 c = texture2D(uMap, vec2(u, vUv.y)).rgb * uGain;
    float f = 1.0 - exp(-uDensity * uDensity * vDist * vDist);
    c = mix(c, uFog, min(f, uHaze));
    // Fade the top into the real sky; the bottom is behind the floor.
    float a = 1.0 - smoothstep(0.62, 0.98, vUv.y);
    gl_FragColor = vec4(c, a);
    #include <colorspace_fragment>
  }
`;

export interface WorldHorizon {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Build the band around a built world. `fog` is the scene's FogExp2 (its colour and density are read each frame, so a fog
 * change elsewhere carries over). Returns at once; the band appears when the painting has loaded.
 */
export function createWorldHorizon(spec: HorizonSpec, extent: number, fog: THREE.FogExp2 | null): WorldHorizon {
  const { radius, height, bottom } = horizonBand(extent, spec.line);
  const group = new THREE.Group();
  group.name = "world-horizon";
  const geo = new THREE.CylinderGeometry(radius, radius, height, 96, 1, true);
  geo.translate(0, bottom + height / 2, 0);
  const uniforms = {
    uMap: { value: null as THREE.Texture | null },
    uFog: { value: new THREE.Color(fog?.color ?? 0x000000) },
    uDensity: { value: fog?.density ?? 0 },
    uHaze: { value: spec.haze ?? 0.55 },
    uGain: { value: spec.gain ?? 0.8 },
    uWraps: { value: HORIZON_WRAPS },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide, // seen from inside
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.raycast = () => {};
  mesh.visible = false;
  mesh.onBeforeRender = () => {
    if (fog) {
      uniforms.uFog.value.copy(fog.color);
      uniforms.uDensity.value = fog.density;
    }
  };
  group.add(mesh);
  let disposed = false;
  let tex: THREE.Texture | null = null;
  if (typeof document !== "undefined") {
    new THREE.TextureLoader().load(
      spec.url,
      (t) => {
        if (disposed) return t.dispose();
        t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = THREE.ClampToEdgeWrapping;
        tex = t;
        uniforms.uMap.value = t;
        mesh.visible = true;
      },
      undefined,
      () => {
        /* no picture: the world stays as it was */
      },
    );
  }
  return {
    group,
    dispose() {
      disposed = true;
      geo.dispose();
      mat.dispose();
      tex?.dispose();
      group.removeFromParent();
    },
  };
}
