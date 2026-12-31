import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { neutralizeSunMaterial, unlitSunMaterial, SHELL_DEPTH_OFFSET } from "./sun.js";

/**
 * Regression coverage for the single most expensive thing the galaxy was doing.
 *
 * `sun.glb` ships KHR_materials_transmission with transmissionFactor 1. three.js routes any
 * material with `transmission > 0` into `renderTransmissionPass()`, which re-renders the
 * background and every opaque object into a full-resolution multisampled half-float target,
 * MSAA-resolves it and regenerates its mipmap chain — every frame, inside renderer.render().
 * The assertion that matters is not "we set a field" but "three.js can no longer classify
 * this material as transmissive", which is exactly the `transmission > 0` test three.js
 * itself applies when building its render lists.
 */
describe("neutralizeSunMaterial", () => {
  it("clears transmission so three.js cannot classify the material as transmissive", () => {
    const mat = new THREE.MeshPhysicalMaterial({ transmission: 1 });
    expect(mat.transmission).toBeGreaterThan(0); // the pathological starting state

    neutralizeSunMaterial(mat);

    expect(mat.transmission).toBe(0);
    expect(mat.transmission > 0).toBe(false); // three.js's own render-list predicate
  });

  it("zeroes envMapIntensity so the sun stays self-luminous, not reflective", () => {
    const mat = new THREE.MeshStandardMaterial({ envMapIntensity: 1 });
    neutralizeSunMaterial(mat);
    expect(mat.envMapIntensity).toBe(0);
  });

  it("handles a material with neither property without throwing or inventing fields", () => {
    const mat = new THREE.MeshBasicMaterial();
    expect(() => neutralizeSunMaterial(mat)).not.toThrow();
    expect("transmission" in mat).toBe(false);
    expect("envMapIntensity" in mat).toBe(false);
  });

  it("leaves emissive appearance untouched — the sun must still glow", () => {
    const mat = new THREE.MeshPhysicalMaterial({
      transmission: 1,
      emissive: new THREE.Color("#ffffff"),
      emissiveIntensity: 0.75,
    });

    neutralizeSunMaterial(mat);

    expect(mat.emissiveIntensity).toBe(0.75);
    expect(mat.emissive.getHexString()).toBe("ffffff");
  });
});

/**
 * Smooth frames (2026-12-30): the owner's phone recording showed the sun's disc stepping between exactly two brightness
 * levels, frame to frame. The disc was lit PBR, so any change in the scene's lights (the star pool re-points every few
 * frames) changed it. The sun now draws unlit: no light can reach it.
 */
describe("unlitSunMaterial", () => {
  it("replaces the lit material with one that ignores every light, keeping its texture and see-through-ness", () => {
    const tex = new THREE.Texture();
    const core = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff });
    const out = unlitSunMaterial(core) as THREE.MeshBasicMaterial;
    expect(out.isMeshBasicMaterial).toBe(true); // MeshBasicMaterial is three's only material lights never touch
    expect(out.map).toBe(tex);
    expect(out.transparent).toBe(false);

    const shellBase = new THREE.Texture();
    const shell = new THREE.MeshStandardMaterial({ map: shellBase, emissiveMap: tex, emissive: 0xbfbfbf, transparent: true, depthWrite: false });
    const s = unlitSunMaterial(shell) as THREE.MeshBasicMaterial;
    expect(s.map).toBe(shellBase); // the shell's alpha lives in its base colour texture
    expect(s.transparent).toBe(true);
    expect(s.depthWrite).toBe(false);
    expect(s.color.r).toBeLessThan(out.color.r); // the shell keeps its own, weaker strength
  });

  it("puts the thin outer shell a few depth steps in front of the core, so far off it can't flicker against it", () => {
    const core = unlitSunMaterial(new THREE.MeshStandardMaterial({ map: new THREE.Texture() }));
    const shell = unlitSunMaterial(new THREE.MeshStandardMaterial({ map: new THREE.Texture(), transparent: true, depthWrite: false }));
    expect(core.polygonOffset).toBe(false); // the core stays where it is
    expect(shell.polygonOffset).toBe(true);
    expect(shell.polygonOffsetFactor).toBe(SHELL_DEPTH_OFFSET[0]);
    expect(shell.polygonOffsetUnits).toBeLessThan(0); // negative = towards the camera
  });
});
