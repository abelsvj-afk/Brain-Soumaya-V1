import * as THREE from "three";
import { makeStarfield, makeMilkyWay } from "./starfield.js";
import { makeBackdropBakeSources } from "./deepSpace.js";
import { bakeBackdrop, disposeBakedBackdrop, type BakedBackdrop } from "./backdropBake.js";
import { buildEternityHalo } from "./eternityHalo.js";
import { buildSkyClues } from "./skyClues.js";

/**
 * The one sky (docs/specs/warp-consistency-2026-10-29.md). The home galaxy builds its stars, Milky Way and
 * nebula/galaxy cubemap with Math.random(), so every world that invented its own backdrop disagreed with
 * it — and with every other world. `withSkySeed` runs a builder under a fixed random sequence so the home
 * galaxy, every world and the warp draw the SAME sky.
 */
export const SKY_SEED = 0x5a0c1a;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Run `build` with Math.random replaced by a seeded sequence (restored even if it throws). */
export function withSkySeed<T>(build: () => T, salt = 0): T {
  const real = Math.random;
  Math.random = mulberry32(SKY_SEED + salt);
  try {
    return build();
  } finally {
    Math.random = real;
  }
}

export type SkyLevel = "low" | "medium" | "high";

/**
 * The baked nebula cubemap is the same picture for every world (it is seeded), so it is baked ONCE per renderer and reused
 * by every world the renderer shows (speed audit S5) — the worlds layer keeps one renderer for its lifetime (S6).
 */
const bakeCache = new WeakMap<THREE.WebGLRenderer, BakedBackdrop>();

/** Free the cached bake when its renderer is being disposed. */
export function releaseHomeSky(renderer: THREE.WebGLRenderer): void {
  const baked = bakeCache.get(renderer);
  if (baked) disposeBakedBackdrop(baked);
  bakeCache.delete(renderer);
}

export interface HomeSky {
  /** Live stars + Milky Way. Parent it to the scene; `update` keeps it centred on the camera. */
  group: THREE.Group;
  /** Keep the sky at infinity and twinkle. `yaw` turns the whole sky (the warp swings it round the ship). */
  update: (cameraPos: THREE.Vector3, t: number, yaw?: number, reducedMotion?: boolean) => void;
  /**
   * Regard him (the HUD button) from inside a world. A world's camera circles a point inside the world and cannot tilt up
   * into the sky, so instead the Regard comes round to sit just above and ahead of where you are looking, and looks back.
   * `forward` is the camera's view direction in world space.
   */
  regard: (forward: THREE.Vector3) => void;
  dispose: () => void;
}

/**
 * Install the home sky into `scene`: baked nebulae as `scene.background`, live stars + Milky Way as a
 * camera-following group. Fog never touches a background and the star shader ignores it.
 */
export function installHomeSky(renderer: THREE.WebGLRenderer, scene: THREE.Scene, level: SkyLevel = "medium"): HomeSky {
  const group = new THREE.Group();
  group.name = "home-sky";
  const stars = withSkySeed(() => makeStarfield(level === "low" ? 3000 : 4500), 1);
  const band = withSkySeed(() => makeMilkyWay(8600, level), 2);
  group.add(stars, band);
  // Eternity's presence in every world's sky (spec §2d): a faint arc of his halo at the edge of the heavens.
  const halo = buildEternityHalo(2200, 7000);
  group.add(halo.group);
  // The sixteen (Draft 9 sky clue): fifteen lit, one dark, joined by unfinished pencil lines — in every world's sky.
  const clues = buildSkyClues(6800);
  group.add(clues.group);
  const cached = bakeCache.get(renderer);
  if (cached) {
    scene.background = cached.target.texture;
  } else {
    try {
      const sources = withSkySeed(() => makeBackdropBakeSources(level), 3);
      bakeCache.set(renderer, bakeBackdrop(renderer, scene, sources, level === "low" ? 512 : 768));
    } catch {
      // A device that cannot bake keeps the live stars on its plain background; the sky never blocks a world.
    }
  }
  let disposed = false;
  const haloDist = halo.group.position.length();
  return {
    group,
    regard(forward) {
      // Into the sky's own frame (it turns by `yaw` about the vertical), a little above the line of sight.
      const local = forward.clone().setY(0);
      if (local.lengthSq() < 1e-6) local.set(0, 0, -1);
      local.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), -group.rotation.y);
      local.y = 0.3;
      local.normalize().multiplyScalar(haloDist);
      halo.group.position.copy(local);
      // Face the sky's centre (the camera): the plane's +z toward the origin, as Object3D.lookAt does for a mesh.
      halo.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), local, new THREE.Vector3(0, 1, 0)));
      halo.lookBack();
    },
    update(cameraPos, t, yaw = 0, reducedMotion = false) {
      group.position.copy(cameraPos);
      group.rotation.y = yaw;
      scene.backgroundRotation.y = yaw;
      stars.userData.update?.(t, 0, reducedMotion);
      halo.update(t, reducedMotion);
      band.userData.update?.(t, reducedMotion);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      halo.dispose();
      clues.dispose();
      group.traverse((o) => {
        const m = o as THREE.Points;
        m.geometry?.dispose?.();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const x of mats) x.dispose();
      });
      // The bake belongs to the renderer (releaseHomeSky), not to this scene.
      scene.background = null;
    },
  };
}
