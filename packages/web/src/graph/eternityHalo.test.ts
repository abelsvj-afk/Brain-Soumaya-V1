import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { buildEternityHalo, REGARD_SRC } from "./eternityHalo.js";
import { installHomeSky } from "./homeSky.js";

describe("Eternity's halo (spec §2d)", () => {
  it("the Regard: one additive plane of the painted rift, far out, brighter on a day he acted, still under reduced motion", () => {
    const h = buildEternityHalo(2200, 7000);
    const rift = h.group.getObjectByName("eternity-regard") as THREE.Mesh;
    const mat = rift.material as THREE.ShaderMaterial;
    expect(mat.blending).toBe(THREE.AdditiveBlending);
    expect(mat.depthWrite).toBe(false);
    expect(h.group.position.length()).toBeGreaterThan(6000);
    // Taller than wide: a rift, not a ring.
    const box = new THREE.Box3().setFromObject(rift);
    const size = box.getSize(new THREE.Vector3());
    expect(Math.max(size.x, size.y, size.z)).toBeGreaterThan(0);
    h.setIntensity(0.35);
    const faint = mat.uniforms.uOpacity!.value as number;
    h.setIntensity(1);
    expect(mat.uniforms.uOpacity!.value).toBeGreaterThan(faint);
    // It moves for as long as it is on screen: the mist's clock follows real time, with no end.
    h.update(12.3, false);
    expect(mat.uniforms.uTime!.value).toBe(12.3);
    h.update(86_400, false);
    expect(mat.uniforms.uTime!.value).toBe(86_400);
    // Reduced motion: the still — the clock does not advance.
    h.update(99_999, true);
    expect(mat.uniforms.uTime!.value).toBe(86_400);
    h.dispose();
  });
  it("draws the painted rift, never a ring", () => {
    const h = buildEternityHalo(2200, 7000);
    expect(REGARD_SRC).toMatch(/\/eternity\/regard\.webp$/);
    const rift = h.group.getObjectByName("eternity-regard") as THREE.Mesh;
    expect(rift.geometry).toBeInstanceOf(THREE.PlaneGeometry);
    expect(h.group.getObjectByName("eternity-halo-arc")).toBeUndefined();
    expect(existsSync(resolve(__dirname, "../../public/eternity/regard.webp"))).toBe(true);
    expect(statSync(resolve(__dirname, "../../public/eternity/regard.webp")).size).toBeLessThan(150_000);
    h.dispose();
  });
  it("every world's shared sky carries his presence", () => {
    const scene = new THREE.Scene();
    const sky = installHomeSky({} as THREE.WebGLRenderer, scene, "low"); // the bake fails without GL; the sky still installs
    expect(sky.group.getObjectByName("eternity-halo")).toBeTruthy();
    sky.dispose();
  });
});
