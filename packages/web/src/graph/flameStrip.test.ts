import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { FLAME_FRAMES, FLAME_SHEET_URL, createFlameStrip, flameFrameAt } from "./flameStrip.js";
import { createEngineFlame, flameStripLength } from "./enginePlume.js";

describe("painted engine flame (render audit A3)", () => {
  it("ships its sprite sheet", () => {
    const file = resolve(__dirname, "../../public", FLAME_SHEET_URL.slice(1));
    expect(existsSync(file)).toBe(true);
  });

  it("walks every frame in order and wraps without a jump", () => {
    const seen = new Set<number>();
    for (let i = 0; i < FLAME_FRAMES; i++) {
      const f = flameFrameAt(i / 18 + 0.001);
      expect(f.b).toBe((f.a + 1) % FLAME_FRAMES);
      seen.add(f.a);
    }
    expect(seen.size).toBe(FLAME_FRAMES);
    expect(flameFrameAt(FLAME_FRAMES / 18 + 0.001).a).toBe(0);
    expect(flameFrameAt(-1).a).toBe(0);
  });

  it("is hidden until the sheet has loaded, so a failed load leaves the old glow flame", () => {
    const strip = createFlameStrip(new THREE.Color(0xffffff));
    expect(strip.mesh.visible).toBe(false);
    strip.dispose();
  });

  it("lengthens with thrust and follows her trail colour", () => {
    expect(flameStripLength(1)).toBeGreaterThan(flameStripLength(0));
    expect(flameStripLength(5)).toBe(flameStripLength(1));
    const flame = createEngineFlame("gold");
    const strip = flame.group.children.find((c) => c.name === "engine-flame-strip") as THREE.Mesh;
    expect(strip).toBeTruthy();
    flame.setTrail("purple");
    const u = (strip.material as THREE.ShaderMaterial).uniforms;
    expect((u.uTint!.value as THREE.Color).getHex()).toBe(new THREE.Color(0xb38cff).getHex());
    flame.setThrust(1);
    expect(u.uLength!.value).toBeCloseTo(flameStripLength(1), 6);
    flame.dispose();
  });
});
