import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { gateHoverRaycast, POINTER_IDLE_MS } from "./hoverGate.js";

function scene() {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial());
  root.add(body);
  root.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(0.13, 0.21, 10), new THREE.Vector3(0, 0, -1));
  let calls = 0;
  const raw = body.raycast.bind(body);
  body.raycast = (r, out) => {
    calls++;
    raw(r, out);
  };
  return { root, body, ray, calls: () => calls };
}

describe("gateHoverRaycast", () => {
  it("walks the group while the pointer is in use and finds the same hit as an ungated raycast", () => {
    const s = scene();
    let t = 0;
    const gate = gateHoverRaycast(s.root, () => t);
    gate.poke();
    const hits = s.ray.intersectObjects([s.root], true);
    expect(hits.map((h) => h.object)).toEqual([s.body]);
    expect(s.calls()).toBe(1); // walked once, not twice (the default walk is stopped)
  });

  it("does not walk the group once the pointer has rested, and hands back the last hits", () => {
    const s = scene();
    let t = 0;
    const gate = gateHoverRaycast(s.root, () => t);
    gate.poke();
    s.ray.intersectObjects([s.root], true);
    t = POINTER_IDLE_MS + 1;
    const hits = s.ray.intersectObjects([s.root], true);
    expect(hits.map((h) => h.object)).toEqual([s.body]);
    expect(s.calls()).toBe(1);
  });

  it("keeps walking while pressed, however long", () => {
    const s = scene();
    let t = 0;
    const gate = gateHoverRaycast(s.root, () => t);
    gate.poke(true);
    t = POINTER_IDLE_MS * 10;
    s.ray.intersectObjects([s.root], true);
    expect(s.calls()).toBe(1);
    gate.poke(false);
    t += POINTER_IDLE_MS + 1;
    s.ray.intersectObjects([s.root], true);
    expect(s.calls()).toBe(1);
  });

  it("dispose restores the group's own raycast", () => {
    const s = scene();
    const gate = gateHoverRaycast(s.root, () => 1e9);
    gate.dispose();
    s.ray.intersectObjects([s.root], true);
    expect(s.calls()).toBe(1);
  });
});
