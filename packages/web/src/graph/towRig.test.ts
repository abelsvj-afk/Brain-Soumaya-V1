import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { makeTowRig, type TowParts } from "./towRig.js";

function scene() {
  const ship = new THREE.Object3D();
  const haulers = [0, 1, 2].map(() => new THREE.Object3D());
  haulers[2]!.scale.setScalar(0.9);
  let cold = false;
  const parts: TowParts = { ship, haulers, coldEngines: (v) => (cold = v) };
  return { parts, ship, haulers, cold: () => cold };
}
const run = (rig: ReturnType<typeof makeTowRig>, parts: TowParts, on: boolean, seconds: number, calm = false) => {
  for (let i = 0; i < seconds * 30; i++) {
    rig.before(parts, 1 / 30, calm);
    rig.after(parts, 1 / 30, on, calm);
  }
};

describe("tow rig", () => {
  it("does nothing while she is aboard", () => {
    const { parts, haulers, cold } = scene();
    const rig = makeTowRig();
    expect(rig.before(parts, 0.1, false)).toBe(0.1);
    rig.after(parts, 0.1, false, false);
    expect(rig.object.visible).toBe(false);
    expect(haulers.every((h) => h.position.length() === 0)).toBe(true);
    expect(cold()).toBe(false);
  });

  it("puts all three ahead of her, engines cold, and slows her", () => {
    const { parts, haulers, cold } = scene();
    const rig = makeTowRig();
    run(rig, parts, true, 4);
    expect(cold()).toBe(true);
    for (const h of haulers) expect(h.position.z).toBeGreaterThan(15);
    for (let i = 0; i < 60; i++) {
      expect(rig.before(parts, 0.1, false)).toBeLessThanOrEqual(0.11 + 1e-9);
      rig.after(parts, 0.1, true, false);
    }
  });

  // Her cruise is about 150 u/s and long hauls go faster; they must never drop back.
  it.each([60, 30, 10])("stays out ahead of a fast ship at %i fps", (fps) => {
    for (const speed of [20, 150, 600]) {
      const { parts, ship, haulers } = scene();
      const rig = makeTowRig();
      for (let i = 0; i < fps * 8; i++) {
        const dt = rig.before(parts, 1 / fps, false);
        ship.position.z += speed * dt;
        rig.after(parts, 1 / fps, true, false);
        if (i > fps * 3) for (const h of haulers) expect(h.position.z - ship.position.z).toBeGreaterThan(17);
      }
    }
  });

  it("sway never builds up on her heading", () => {
    const { parts, ship } = scene();
    const rig = makeTowRig();
    run(rig, parts, true, 20);
    rig.before(parts, 1 / 30, false);
    expect(ship.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(1e-3);
  });

  it("sends the first craft on an errand and takes it back", () => {
    const { parts, haulers } = scene();
    const rig = makeTowRig();
    run(rig, parts, true, 3);
    rig.errand({ x: 200, y: 0, z: 0 });
    run(rig, parts, true, 3);
    expect(haulers[0]!.position.distanceTo(new THREE.Vector3(200, 0, 0))).toBeLessThan(40);
    run(rig, parts, true, 5);
    expect(haulers[0]!.position.length()).toBeLessThan(45);
  });

  it("hands everything back when she is home", () => {
    const { parts, haulers, cold, ship } = scene();
    const rig = makeTowRig();
    run(rig, parts, true, 2);
    run(rig, parts, false, 3);
    expect(cold()).toBe(false);
    expect(haulers[2]!.scale.x).toBeCloseTo(0.9);
    expect(rig.object.visible).toBe(false);
    expect(ship.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(1e-3);
  });

  it("is steady under reduced motion", () => {
    const { parts, ship, haulers } = scene();
    const rig = makeTowRig();
    run(rig, parts, true, 5, true);
    const at = haulers.map((h) => h.position.clone());
    run(rig, parts, true, 1, true);
    haulers.forEach((h, i) => expect(h.position.distanceTo(at[i]!)).toBeLessThan(0.01));
    expect(rig.before(parts, 0.1, true)).toBeCloseTo(0.06);
    expect(ship.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(1e-3);
  });
});
