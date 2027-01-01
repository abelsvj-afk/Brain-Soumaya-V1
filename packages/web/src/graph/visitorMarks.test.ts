// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";

vi.mock("./enginePlume.js", () => ({
  createEngineFlame: () => ({ group: new THREE.Group(), setThrust: () => {}, setTrail: () => {}, dispose: () => {} }),
}));

import { hullFor, makeVisitorMarks, VISITOR_HULLS, waitingShipLength } from "./visitorMarks.js";

const camera = new THREE.PerspectiveCamera(50, 0.45, 1, 100000);
camera.position.set(0, 0, 4000);
camera.updateMatrixWorld();
const node = { id: 7, x: 100, y: 0, z: 0, mass: 0.8 };
const hull = () => {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4), new THREE.MeshStandardMaterial({ color: "#ffffff" })));
  return Promise.resolve(g as THREE.Object3D);
};
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("visitor ships", () => {
  it("gives each person one hull from the free fleet, always the same", () => {
    expect(VISITOR_HULLS).toContain(hullFor("brisa"));
    expect(hullFor("brisa")).toBe(hullFor("brisa"));
  });

  it("stays smaller than a large star and still findable far away", () => {
    expect(waitingShipLength(200, 500, 50, 900)).toBeLessThan(200);
    const perPx = (2 * 80_000 * Math.tan((25 * Math.PI) / 180)) / 900;
    expect(waitingShipLength(10, 80_000, 50, 900) / perPx).toBeCloseTo(18);
  });

  it("draws nothing until the hull has loaded, then a tinted model that ignores taps", async () => {
    const marks = makeVisitorMarks(hull);
    const draw = () => marks.update([{ node, color: "#ff0000", who: "brisa" }], [], null, camera, 900, 0, true);
    draw();
    expect(marks.group.children[0]!.visible).toBe(false);
    await settle();
    draw();
    const holder = marks.group.children[0]!;
    expect(holder.visible).toBe(true);
    const meshes: THREE.Mesh[] = [];
    holder.traverse((o) => (o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh));
    expect(meshes).toHaveLength(1);
    const color = (meshes[0]!.material as THREE.MeshStandardMaterial).color;
    expect(color.r).toBeGreaterThan(color.g);
    expect(new THREE.Raycaster(new THREE.Vector3(0, 0, 1000), new THREE.Vector3(0, 0, -1)).intersectObject(meshes[0]!)).toHaveLength(0);
    // Beside the star, not on it.
    expect(holder.position.x).toBeLessThan(node.x);
    marks.update([], [], null, camera, 900, 0, true);
    expect(marks.group.children).toHaveLength(0);
  });

  it("holds booking ships round the station, still under reduced motion", async () => {
    const marks = makeVisitorMarks(hull);
    const station = { position: new THREE.Vector3(0, 1300, 0), radius: 230 };
    const booking = [{ color: "#00ff00", who: "pod" }, { color: "#0000ff", who: "joss" }];
    marks.update([], booking, station, camera, 900, 0, true);
    await settle();
    marks.update([], booking, station, camera, 900, 5, true);
    const first = marks.group.children[0]!.position.clone();
    marks.update([], booking, station, camera, 900, 50, true);
    expect(marks.group.children[0]!.position.equals(first)).toBe(true);
    for (const s of marks.group.children) expect(s.position.distanceTo(station.position)).toBeGreaterThan(station.radius);
    marks.dispose();
    expect(marks.group.children).toHaveLength(0);
  });
});
