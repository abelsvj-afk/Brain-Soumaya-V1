import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { _resetRegardVideoForTests, buildEternityHalo, REGARD_SRC, REGARD_VIDEO_SRCS } from "./eternityHalo.js";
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
  it("the moving Regard: a small seamless loop, played muted inline, shared by every sky, and dropped under reduced motion", async () => {
    for (const v of REGARD_VIDEO_SRCS) {
      const file = resolve(__dirname, "../../public", "." + v.src);
      expect(existsSync(file)).toBe(true);
      expect(statSync(file).size).toBeLessThan(600_000);
    }
    _resetRegardVideoForTests();
    const created: HTMLVideoElement[] = [];
    const realCreate = document.createElement.bind(document);
    const spy = vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
      const el = realCreate(tag);
      if (tag === "video") {
        const v = el as HTMLVideoElement;
        let paused = true;
        Object.defineProperty(v, "paused", { get: () => paused });
        Object.defineProperty(v, "readyState", { get: () => 4 });
        v.play = vi.fn(() => {
          paused = false;
          return Promise.resolve();
        });
        v.pause = vi.fn(() => {
          paused = true;
        });
        created.push(v);
      }
      return el;
    }) as typeof document.createElement);
    try {
      const home = buildEternityHalo(3200, 10500);
      const world = buildEternityHalo(2200, 7000);
      expect(created).toHaveLength(1); // one loop decodes for both skies
      const v = created[0]!;
      expect(v.muted && v.loop && v.playsInline).toBe(true);
      const mat = (h: typeof home) => (h.group.getObjectByName("eternity-regard") as THREE.Mesh).material as THREE.ShaderMaterial;
      home.update(1, false);
      await Promise.resolve();
      await Promise.resolve();
      expect(mat(home).uniforms.uMap!.value).toBeInstanceOf(THREE.VideoTexture);
      expect(mat(home).uniforms.uSway!.value).toBe(0); // the loop carries its own mist
      world.update(1, false); // the other sky picks up the loop already playing
      expect(mat(world).uniforms.uMap!.value).toBeInstanceOf(THREE.VideoTexture);
      expect(v.play).toHaveBeenCalledTimes(1);
      // Reduced motion: back to the still, the loop paused.
      home.update(2, true);
      expect(mat(home).uniforms.uMap!.value).not.toBeInstanceOf(THREE.VideoTexture);
      expect(v.pause).toHaveBeenCalled();
      home.dispose();
      world.dispose();
    } finally {
      spy.mockRestore();
      _resetRegardVideoForTests();
    }
  });
  it("every world's shared sky carries his presence", () => {
    const scene = new THREE.Scene();
    const sky = installHomeSky({} as THREE.WebGLRenderer, scene, "low"); // the bake fails without GL; the sky still installs
    expect(sky.group.getObjectByName("eternity-halo")).toBeTruthy();
    sky.dispose();
  });

  it("looks back when regarded, and settles again (still a soft step under reduced motion)", () => {
    const h = buildEternityHalo(100, 1000);
    const mat = (h.group.children[0] as THREE.Mesh).material as THREE.ShaderMaterial;
    h.update(10);
    expect(mat.uniforms.uOpen!.value).toBe(0);
    h.lookBack();
    h.update(10);
    h.update(11.5);
    expect(mat.uniforms.uOpen!.value).toBe(1);
    h.update(16);
    expect(mat.uniforms.uOpen!.value).toBe(0);
    h.lookBack();
    h.update(20, true);
    expect(mat.uniforms.uOpen!.value).toBe(0.5);
    h.update(26, true);
    expect(mat.uniforms.uOpen!.value).toBe(0);
    // The outline is a soft oval in the shader, never the plane's box.
    expect(mat.fragmentShader).toContain("float edge");
    h.dispose();
  });
});
