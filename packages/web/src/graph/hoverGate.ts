import * as THREE from "three";

/**
 * Smooth frames (docs/specs/smooth-frames-2026-12-30.md). three-render-objects ray-tests the whole force-graph group
 * about every 50 ms to know what the pointer is over, even with the pointer still and on a phone (no hover). Measured:
 * about 5 ms a frame at a phone's CPU speed, over ≈2,200 objects. The library cannot be told to stop (its switch is not
 * exposed through react-force-graph's ref), but three.js stops descending into an object whose `raycast` returns false.
 * So the group's own raycast does the walk itself while the pointer is in use, keeps the hits, and hands those same
 * hits back while the pointer rests: nothing is walked, and what the pointer is over does not change under a still
 * pointer.
 *
 * Only the library's pointer check reaches this group: the app's own taps (her ship, the money sky, journey hubs)
 * ray-test their own objects.
 */
export const POINTER_IDLE_MS = 1500;

export interface HoverGate {
  /** Call on every pointer event (down, move, up, cancel). */
  poke: (pressed?: boolean) => void;
  dispose: () => void;
}

export function gateHoverRaycast(root: THREE.Object3D, now: () => number = () => performance.now()): HoverGate {
  let lastPokeMs = -Infinity;
  let pressed = false;
  let cache: THREE.Intersection[] = [];
  const own = root.raycast;
  root.raycast = function (raycaster: THREE.Raycaster, intersects: THREE.Intersection[]) {
    if (pressed || now() - lastPokeMs < POINTER_IDLE_MS) {
      const hits: THREE.Intersection[] = [];
      for (const child of this.children) raycaster.intersectObject(child, true, hits);
      cache = hits;
    }
    for (const h of cache) intersects.push(h);
    return false as unknown as void; // stop three.js walking the children again (see intersect() in three.core)
  };
  return {
    poke: (p?: boolean) => {
      if (p !== undefined) pressed = p;
      lastPokeMs = now();
    },
    dispose: () => {
      root.raycast = own;
      cache = [];
    },
  };
}
