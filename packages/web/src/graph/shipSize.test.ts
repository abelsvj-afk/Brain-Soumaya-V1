import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { SHIP_SCALE, SHIP_MIN_PX, shipScaleAt } from "./shipSize.js";
import { hideBakedFlames, soumayaNozzle } from "./soumayaShip.js";
import { createTwinFlame } from "./enginePlume.js";

describe("her size in the home galaxy", () => {
  it("is 5 units of hull up close", () => {
    expect(6.5 * shipScaleAt(20, 50, 900)).toBeCloseTo(5, 1);
    expect(shipScaleAt(20, 50, 900)).toBe(SHIP_SCALE);
  });
  it("never falls under the smallest size on screen", () => {
    const d = 80_000;
    const px = (6.5 * shipScaleAt(d, 50, 900) * 900) / (2 * Math.tan((50 * Math.PI) / 360) * d);
    expect(px).toBeCloseTo(SHIP_MIN_PX, 5);
  });
});

describe("her engines", () => {
  it("hides the model's static flames and leaves the hull", () => {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    const baked = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ transparent: true }));
    hideBakedFlames(new THREE.Group().add(hull, baked));
    expect(hull.visible).toBe(true);
    expect(baked.visible).toBe(false);
  });
  it("puts one flame at each nozzle", () => {
    const n = soumayaNozzle(12);
    expect(n.back).toBeCloseTo(1.73, 2);
    const twin = createTwinFlame("blue", { half: n.half });
    expect(twin.group.children.map((c) => c.position.x)).toEqual([-n.half, n.half]);
    twin.dispose();
  });
});
