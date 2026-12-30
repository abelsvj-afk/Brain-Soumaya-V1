import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { modelTextures, stripTransmission, uploadTexturesOverFrames } from "./gltf.js";

describe("smooth frames — model warm-up helpers (2026-12-30)", () => {
  it("uploads a model's textures one per frame, each once", async () => {
    const a = new THREE.Texture(), b = new THREE.Texture(), c = new THREE.Texture();
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: a, normalMap: b })));
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: a, emissiveMap: c })));
    const tex = modelTextures(root);
    expect(new Set(tex)).toEqual(new Set([a, b, c]));
    const frames: THREE.Texture[][] = [[]];
    const queue: (() => void)[] = [];
    const done = uploadTexturesOverFrames(tex, (t) => frames[frames.length - 1]!.push(t), 1, (cb) => queue.push(cb));
    while (queue.length) {
      frames.push([]);
      queue.shift()!();
    }
    await done;
    expect(frames.filter((f) => f.length > 0).every((f) => f.length === 1)).toBe(true);
    expect(frames.flat().length).toBe(3);
  });

  it("turns glass into plain transparency, keeping its alpha", () => {
    const m = new THREE.MeshPhysicalMaterial({ transmission: 1, opacity: 0.25 });
    const root = new THREE.Mesh(new THREE.BoxGeometry(), m);
    stripTransmission(root);
    expect(m.transmission).toBe(0);
    expect(m.transparent).toBe(true);
    expect(m.opacity).toBe(0.25);
  });
});
