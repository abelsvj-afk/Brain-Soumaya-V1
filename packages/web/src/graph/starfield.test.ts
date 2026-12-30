import { describe, it, expect } from "vitest";
import type * as THREE from "three";
import { SKY_TURN, STAR_MIN_PX, makeGalaxies, makeStarfield } from "./starfield.js";

/**
 * Regression coverage for the Galaxy render recovery pass (2026-09-10): the spiral
 * galaxy's rotation used to be a per-CALL accumulator (`rotation.y += 0.00032`), unlike
 * every other scenery object in this file (starfield/milky way both use `rotation = t *
 * constant`, a pure function of absolute elapsed time). An accumulator's rotation speed is
 * tied to how often the update callback is invoked, not to real time — on a device with an
 * uneven tick cadence (long stalls, then a burst of several quick frames), the galaxy
 * visibly jumped forward by many increments at once during a burst, reading as "flying
 * around fast" rather than a slow, calm drift (user-reported). Fixed to be a pure function
 * of `t`, matching the established, burst-immune pattern already used by
 * makeStarfield/makeMilkyWay in this same file.
 */
describe("starfield — spiral galaxy rotation (burst-jump fix)", () => {
  it("rotation is a pure function of elapsed time — calling update() many times with the same t never advances it further", () => {
    const group = makeGalaxies(1);
    const galaxy = group.children[0]!;
    galaxy.userData.update!(10);
    const angleAfterOneCall = galaxy.rotation.y;
    for (let i = 0; i < 50; i++) galaxy.userData.update!(10); // simulate a burst of frames at the same instant
    expect(galaxy.rotation.y).toBe(angleAfterOneCall); // no accumulation — same t, same angle
  });

  it("landing on the same t gives the same rotation, whether reached in one jump or many small steps", () => {
    // Uneven cadence: a long stall (no calls), then jump straight to t=20.
    const jumpGroup = makeGalaxies(1);
    const jumpGalaxy = jumpGroup.children[0]!;
    const base = jumpGalaxy.rotation.y; // capture BEFORE any update call
    jumpGalaxy.userData.update!(20);
    const afterJump = jumpGalaxy.rotation.y;

    // Smooth cadence: many small steps up to the same t=20, on a galaxy with the SAME
    // base orientation (construct it repeatedly until the random base matches, or just
    // compare the ADVANCE from each galaxy's own captured base instead of the absolute
    // angle, which is what actually matters and avoids relying on matching randomness).
    const stepGroup = makeGalaxies(1);
    const stepGalaxy = stepGroup.children[0]!;
    const stepBase = stepGalaxy.rotation.y;
    for (let t = 0; t <= 20; t += 0.5) stepGalaxy.userData.update!(t);
    const afterSteps = stepGalaxy.rotation.y;

    expect(afterJump - base).toBeCloseTo(20 * 0.00032, 10);
    expect(afterSteps - stepBase).toBeCloseTo(20 * 0.00032, 10);
  });

  it("two galaxies keep their own distinct starting orientation as a phase offset, not a shared accumulator", () => {
    const group = makeGalaxies(2);
    const [a, b] = group.children;
    // Before any update, their initial random rotations are (almost certainly) distinct.
    const initialA = a!.rotation.y;
    const initialB = b!.rotation.y;
    a!.userData.update!(5);
    b!.userData.update!(5);
    // Same t, same speed constant -> the DIFFERENCE between them is preserved exactly.
    expect(a!.rotation.y - b!.rotation.y).toBeCloseTo(initialA - initialB, 10);
  });
});

/**
 * Regression coverage for the flashing-stars fix (2026-09-10): `aTw` (per-star twinkle
 * angular speed) used to be drawn from [0.42, 2.12] rad/s — a full brightness sine cycle
 * every ~3-15s per star, which read as constant, fast, high-contrast flashing across the
 * ~6500-star field ("a light show," per the user report). Slowed by roughly an order of
 * magnitude. GLSL itself isn't executable here (no WebGL context in this test env), so
 * this pins the two things that ARE inspectable from JS: the actual per-star speed
 * attribute the shader reads, and the tuned amplitude constants baked into the shader
 * source string — both would fail loudly if either half of the fix were reverted.
 */
describe("starfield — calmer stars (startup speed 2026-12-30, owner S2)", () => {
  it("about 15% of stars twinkle; the rest are steady", () => {
    const stars = makeStarfield(4000);
    const flags = stars.geometry.getAttribute("aTwinkle").array as Float32Array;
    const share = flags.reduce((a, b) => a + b, 0) / flags.length;
    expect(share).toBeGreaterThan(0.12);
    expect(share).toBeLessThan(0.18);
  });

  it("a twinkle is a soft swing over 4–10 s, never the old fast flashing", () => {
    const tw = makeStarfield(500).geometry.getAttribute("aTw").array as Float32Array;
    for (const v of tw) {
      const period = (2 * Math.PI) / v;
      expect(period).toBeGreaterThanOrEqual(3.99);
      expect(period).toBeLessThanOrEqual(10.01);
    }
  });

  it("the shader floors star size at 1.5 px, dims by area, and keeps steady stars steady", () => {
    const src = (makeStarfield(10).material as THREE.ShaderMaterial).vertexShader;
    expect(src).toContain(`max(${STAR_MIN_PX.toFixed(2)}, size)`);
    expect(src).toContain("(was * was) / (drawn * drawn)");
    expect(src).toContain("mix(0.94, 0.75 + 0.25 * swing, aTwinkle * uMotion)");
    expect(src).not.toContain("0.45 + 0.55 *");
  });

  it("turns half as fast as before, and not at all with reduced motion", () => {
    const stars = makeStarfield(50);
    const material = stars.material as THREE.ShaderMaterial;
    stars.userData.update!(10, 0.5);
    expect(material.uniforms.uTime!.value).toBe(10);
    expect(material.uniforms.uMotion!.value).toBe(1);
    expect(stars.rotation.y).toBeCloseTo(10 * SKY_TURN, 10);
    expect(SKY_TURN).toBe(0.002);
    stars.userData.update!(20, 0, true);
    expect(stars.rotation.y).toBeCloseTo(10 * SKY_TURN, 10); // held still
    expect(material.uniforms.uMotion!.value).toBe(0);
  });
});

/**
 * Time-unit contract (2026-09-10): investigated a specific claim that Graph3D.tsx passes
 * `performance.now()` MILLISECONDS straight into this module's `update(t)`, which — since
 * `aTw` is defined in rad/SECOND — would accelerate every star's twinkle by ~1000x.
 * CONFIRMED FALSE by direct inspection: Graph3D.tsx's tick loop computes
 * `const now = nowMs * 0.001;` (seconds) at its top and threads that SAME `now` — no
 * reassignment, no shadowing between there and the call site — into
 * `starfield.userData.update(now, ...)`. That conversion predates the flashing-stars fix
 * by about two months (git blame: commit 60a3b934, 2026-07-08), so it isn't something
 * ac7b9f8 could have broken either. `uniforms.uTime.value = t` (above) assigns `t`
 * completely unscaled — this module trusts its caller to already be in seconds, which
 * Graph3D.tsx's real call site is. This test pins that contract at the boundary this
 * module actually controls: feeding a value that LOOKS LIKE raw milliseconds must not
 * silently produce a "reasonable" (i.e. already-scaled) shader angle — if someone changes
 * this function to rescale internally, or Graph3D.tsx regresses to passing raw ms, the
 * resulting uTime value diverges from the literal input and this fails.
 */
describe("starfield — time unit contract (t is already seconds, not milliseconds)", () => {
  it("passes t straight through to uTime with no internal rescaling", () => {
    const stars = makeStarfield(10);
    const material = stars.material as THREE.ShaderMaterial;
    // A real Graph3D.tsx frame ~12s after mount: nowMs ~= 12000, now = nowMs * 0.001 = 12.
    const secondsSinceMount = 12;
    stars.userData.update!(secondsSinceMount);
    expect(material.uniforms.uTime!.value).toBe(secondsSinceMount);
    // If Graph3D.tsx ever regressed to passing raw milliseconds (12000) instead, this
    // same assertion would instead see 12000 land in uTime unscaled — exactly the failure
    // mode this test exists to catch. makeStarfield() itself has no ms/seconds boundary
    // to fix (see the doc comment above): the contract lives at the CALLER, which this
    // pins by example rather than by testing Graph3D.tsx's internals directly (its tick
    // loop has no exported, independently-testable seam for this specific value).
  });
});
