import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { makeVisitors } from "./visitors.js";

vi.mock("./gltf.js", () => ({
  gltfLoader: () => ({ load: vi.fn() }),
  fadeSwapIn: vi.fn(),
  noteModelFallback: vi.fn(),
}));

describe("visitor animation hot path", () => {
  it("reuses the active-visitor list and records across reads", () => {
    const visitors = makeVisitors(1);
    const nodes = [{ id: 7, x: 120, y: 30, z: -40, emotionalWeight: 0.2, importance: 0.5, degree: 2 }];
    visitors.update(8.1, nodes); // pass the initial spawn delay
    const first = visitors.getActive();

    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({ targetId: 7, variantName: "Drifter" });

    const second = visitors.getActive();
    expect(second).toBe(first);
    expect(second[0]).toBe(first[0]);
  });

  it("continues moving toward the selected memory", () => {
    const visitors = makeVisitors(1);
    const nodes = [{ id: 7, x: 120, y: 30, z: -40, emotionalWeight: 0.2, importance: 0.5, degree: 2 }];
    visitors.update(8.1, nodes);
    const craft = visitors.getActive()[0]!.object;
    const target = nodes[0]!;
    const before = craft.position.distanceTo(new THREE.Vector3(target.x + 60, target.y + 30, target.z + 60));

    visitors.update(0.1, nodes);

    const after = craft.position.distanceTo(new THREE.Vector3(target.x + 60, target.y + 30, target.z + 60));
    expect(after).toBeLessThan(before);
  });
});
