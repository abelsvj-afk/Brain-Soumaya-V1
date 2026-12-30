import * as THREE from "three";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

export interface BloomOptions {
  strength?: number;
  radius?: number;
  threshold?: number;
}

/**
 * Add the neon-glow bloom pass to react-force-graph-3d's post-processing
 * composer. Must be called after the first render (when the composer exists).
 * Pin Three.js to the version 3d-force-graph expects (handled by package.json).
 */
export function addBloom(
  fg: {
    postProcessingComposer: () => { addPass: (p: unknown) => void } | undefined;
    renderer: () => THREE.WebGLRenderer;
  },
  opts: BloomOptions = {},
): UnrealBloomPass | null {
  const composer = fg.postProcessingComposer();
  if (!composer) return null;
  const size = fg.renderer().getSize(new THREE.Vector2());
  const bloom = new UnrealBloomPass(
    size,
    opts.strength ?? 0.28,
    opts.radius ?? 0.5,
    // UX review #5: 0.7 let mid-bright surfaces (nebulae, labels' white text) bloom
    // into a haze; only genuinely bright cores glow now.
    opts.threshold ?? 0.82,
  );
  // A soft knee (three's default is 0.01 — a near step): a body whose brightness sits at the threshold must not flip
  // its whole halo on and off with a one-percent change (smooth frames, 2026-12-30).
  (bloom.highPassUniforms as Record<string, { value: number }>)["smoothWidth"]!.value = 0.12;
  composer.addPass(bloom);
  return bloom; // returned so callers can ramp .strength (e.g. focus-dim)
}
