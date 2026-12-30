import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { HORIZON_LINE_V, HORIZON_WRAPS, createWorldHorizon, horizonBand, sceneExtent } from "./worldHorizon.js";

describe("painted world horizons (render audit A5)", () => {
  it("sits past the scene's edge, inside the camera's far plane, with the painting's horizon at floor level", () => {
    for (const extent of [0, 400, 1500, 4000, 20000]) {
      const b = horizonBand(extent);
      expect(b.radius).toBeGreaterThanOrEqual(Math.min(extent, 7000));
      expect(b.radius).toBeLessThan(9000); // the worlds' camera far plane
      expect(b.bottom + HORIZON_LINE_V * b.height).toBeCloseTo(0, 6);
      // Each wrap keeps the painting's 21:9 shape (no stretch).
      expect((2 * Math.PI * b.radius) / HORIZON_WRAPS / b.height).toBeCloseTo(21 / 9, 6);
    }
  });

  it("measures a scene's horizontal reach from its origin", () => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10));
    m.position.set(-800, 0, 300);
    g.add(m);
    expect(sceneExtent(g)).toBeCloseTo(805, 6);
    expect(sceneExtent(new THREE.Group())).toBe(0);
  });

  it("draws nothing until its painting has loaded", () => {
    const h = createWorldHorizon({ url: "/horizons/none.webp" }, 1000, new THREE.FogExp2(0x000000, 0.001));
    expect(h.group.children.every((c) => !c.visible)).toBe(true);
    h.dispose();
  });
});
