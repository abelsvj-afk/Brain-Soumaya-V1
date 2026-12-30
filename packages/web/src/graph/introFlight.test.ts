import { describe, expect, it } from "vitest";
import { HUD_LEAD_MS, MAX_STEP_S, ease, makeIntroFlight, stepIntroFlight, sunStartDistance } from "./introFlight.js";

const SUN = { x: 0, y: 0, z: 0 };
const C = { x: 400, y: 0, z: -900 };
const START = { x: 2400, y: 1500, z: 1200 };
const REST = { x: 9000, y: 6000, z: 12000 };
const dist = (a: { x: number; y: number; z: number }, b: typeof a) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe("opening fly-in (opening sequence 2026-12-30)", () => {
  it("a stall advances the flight by one 30 fps frame at most, never a jump", () => {
    const f = makeIntroFlight(SUN, C, START, REST, 3600, 0);
    const a = stepIntroFlight(f, 1 / 60, 16).pos;
    const tBefore = f.t;
    stepIntroFlight(f, 0.4, 420); // a 400 ms stall
    expect(f.t - tBefore).toBeCloseTo(MAX_STEP_S * 1000, 5);
    expect(dist(a, REST)).toBeGreaterThan(0);
  });

  it("no frame moves the camera more than 3 % of the path, even with stalls", () => {
    const f = makeIntroFlight(SUN, C, START, REST, 3600, 0);
    let wall = 0;
    let prev = START;
    let longest = 0;
    let path = 0;
    for (let i = 0; i < 2000 && !f.done; i++) {
      const gap = i % 30 === 3 ? 0.35 : 1 / 60; // a stall every half second
      wall += gap * 1000;
      const { pos } = stepIntroFlight(f, gap, wall);
      const d = dist(prev, pos);
      longest = Math.max(longest, d);
      path += d;
      prev = pos;
    }
    expect(f.done).toBe(true);
    expect(dist(prev, REST)).toBeLessThan(1e-6);
    expect(longest / path).toBeLessThan(0.03);
  });

  it("catches up evenly when far behind, still with no single big jump", () => {
    const f = makeIntroFlight(SUN, C, START, REST, 3600, 0);
    let wall = 0;
    let prev = START;
    let longest = 0;
    let path = 0;
    for (let i = 0; i < 5000 && !f.done; i++) {
      const gap = i % 7 === 3 ? 0.35 : 1 / 60; // stalling all the time
      wall += gap * 1000;
      const { pos } = stepIntroFlight(f, gap, wall);
      longest = Math.max(longest, dist(prev, pos));
      path += dist(prev, pos);
      prev = pos;
    }
    expect(wall).toBeLessThanOrEqual(3600 * 3 + 17); // one frame past the cap at most
    expect(longest / path).toBeLessThan(0.08);
  });

  it("lands by the wall-clock cap on a device that stalls all the way through", () => {
    const f = makeIntroFlight(SUN, C, START, REST, 3000, 0);
    let wall = 0;
    let landedAt = -1;
    for (let i = 0; i < 100 && landedAt < 0; i++) {
      wall += 500;
      if (stepIntroFlight(f, 0.5, wall).landed) landedAt = wall;
    }
    expect(landedAt).toBeLessThanOrEqual(9000);
    expect(landedAt).toBeGreaterThan(3000);
  });

  it("reveals the HUD once, in the last moments, before it lands", () => {
    const f = makeIntroFlight(SUN, C, START, REST, 3000, 0);
    const reveals: number[] = [];
    let wall = 0;
    let landedAt = -1;
    while (!f.done) {
      wall += 1000 / 60;
      const s = stepIntroFlight(f, 1 / 60, wall);
      if (s.revealHud) reveals.push(f.t);
      if (s.landed) landedAt = f.t;
    }
    expect(reveals).toHaveLength(1);
    expect(landedAt - reveals[0]!).toBeLessThanOrEqual(HUD_LEAD_MS + 17);
    expect(landedAt - reveals[0]!).toBeGreaterThan(HUD_LEAD_MS - 20);
  });

  it("reduced motion: zero length lands at once, at the resting view", () => {
    const f = makeIntroFlight(SUN, C, START, REST, 0, 0);
    const s = stepIntroFlight(f, 1 / 60, 0);
    expect(s.landed).toBe(true);
    expect(s.revealHud).toBe(true);
    expect(dist(s.pos, REST)).toBeLessThan(1e-6);
  });

  it("eases with no jolt at either end", () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.01)).toBeLessThan(0.0001);
    expect(1 - ease(0.99)).toBeLessThan(0.0001);
  });
});

describe("the shot starts on the sun and pulls back to the galaxy", () => {
  it("starts looking at the sun at the start distance and lands looking at the galaxy's centre", () => {
    const f = makeIntroFlight(SUN, C, START, REST, 3600, 0);
    const first = stepIntroFlight(f, 0, 0);
    expect(dist(first.look, SUN)).toBeLessThan(1e-6);
    expect(dist(first.pos, SUN)).toBeCloseTo(dist(START, SUN), 3);
    let last = first;
    let wall = 0;
    while (!f.done) {
      wall += 16;
      last = stepIntroFlight(f, 1 / 60, wall);
    }
    expect(dist(last.look, C)).toBeLessThan(1e-6);
    expect(dist(last.pos, REST)).toBeLessThan(1e-6);
  });

  it("the sun fills the asked share of the width at the start distance, on a phone and a laptop", () => {
    for (const [fov, aspect] of [[40, 412 / 915], [40, 1440 / 900]] as const) {
      const d = sunStartDistance(500, fov, aspect, 0.34);
      const halfW = Math.atan(Math.tan((fov * Math.PI) / 360) * aspect);
      expect(Math.atan(500 / d) / halfW).toBeCloseTo(0.34, 3);
    }
  });
});
