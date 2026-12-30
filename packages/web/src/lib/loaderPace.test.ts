import { describe, expect, it } from "vitest";
import { CRUISE_MIN, FINISH_MAX, PACE_TICK_MS, RATE_SLEW, paceRate, pickClip, slewRate, spinEnd } from "./loaderPace.js";

const D = 8;
const dt = PACE_TICK_MS / 1000;
/** Plays the clip through a load shaped like the real one: quick early stages, then the graph, then the first frames. */
function simulate(loadS: number, stallAt: number | null = null) {
  let cur = 0, rate = 1, t = 0, endAt = -1;
  const rates: number[] = [];
  let maxStep = 0;
  while (t < 90 && endAt < 0) {
    const p = stallAt !== null ? Math.min(stallAt, t / loadS) : Math.min(1, t / loadS);
    const ready = stallAt === null && t >= loadS;
    const target = paceRate(cur, D, p, ready ? t - loadS : null, t, rate);
    const next = slewRate(rate, target, dt);
    maxStep = Math.max(maxStep, Math.abs(next - rate));
    rate = next;
    rates.push(rate);
    cur = Math.min(D, cur + rate * dt);
    t += dt;
    if (cur >= D) endAt = t;
  }
  return { endAt, rates, cur, maxStep };
}

describe("loading video paced by real progress (opening sequence, revised 2026-12-30)", () => {
  it("the ring keeps turning at a visible pace the whole load, for short and long loads alike", () => {
    for (const loadS of [3, 10, 20]) {
      const { rates } = simulate(loadS);
      const whileLoading = rates.slice(3, Math.floor(loadS / dt));
      expect(Math.min(...whileLoading)).toBeGreaterThanOrEqual(CRUISE_MIN - 1e-9);
    }
  });

  it("a long load turns slower than a short one", () => {
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const short = simulate(4).rates.slice(5, 15);
    const long = simulate(20).rates.slice(5, 15);
    expect(avg(long)).toBeLessThan(avg(short));
  });

  it("the speed never jumps: it changes by at most RATE_SLEW a second, also when the galaxy becomes ready", () => {
    for (const loadS of [2, 10, 25]) expect(simulate(loadS).maxStep).toBeLessThanOrEqual(RATE_SLEW * dt + 1e-9);
  });

  it("ends soon after the galaxy is ready, never racing past FINISH_MAX", () => {
    for (const loadS of [3, 10, 18]) {
      const { endAt, rates } = simulate(loadS);
      expect(endAt).toBeGreaterThan(loadS);
      expect(endAt - loadS).toBeLessThan(3.2);
      expect(Math.max(...rates)).toBeLessThanOrEqual(FINISH_MAX);
    }
  });

  it("a stall never reaches the end: it eases down and holds just before the push into the core", () => {
    const { cur } = simulate(10, 0.6);
    expect(cur).toBeLessThan(D);
    expect(cur).toBeGreaterThan(spinEnd(D));
  });

  it("picks a clip at random, never the one shown last", () => {
    for (let i = 0; i < 50; i++) {
      const r = () => i / 50;
      expect(pickClip(2, 0, r)).toBe(1);
      expect(pickClip(2, 1, r)).toBe(0);
    }
    expect([0, 1]).toContain(pickClip(2, null));
  });
});
