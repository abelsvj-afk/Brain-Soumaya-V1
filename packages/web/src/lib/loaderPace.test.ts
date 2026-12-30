import { describe, expect, it } from "vitest";
import { FINISH_S, HOLD_BACK, MAX_RATE, MIN_RATE, paceRate, pickClip, targetTime } from "./loaderPace.js";

const D = 8;
function simulate(progressAt: (t: number) => number, readyAt: number) {
  let cur = 0;
  let t = 0;
  const dt = 0.2;
  let endAt = -1;
  while (t < 60 && endAt < 0) {
    const r = paceRate(cur, D, progressAt(t), t >= readyAt ? t - readyAt : null);
    cur = Math.min(D, cur + r * dt);
    t += dt;
    if (cur >= D) endAt = t;
  }
  return endAt;
}

describe("loading video paced by real progress (opening sequence 2026-12-30)", () => {
  it("a fast load plays it fast, a slow load slowly, and either way it ends just after the galaxy is ready", () => {
    const fast = simulate((t) => Math.min(1, t / 1.5), 1.5);
    const slow = simulate((t) => Math.min(1, t / 12), 12);
    expect(fast).toBeGreaterThan(1.5);
    expect(fast - 1.5).toBeLessThan(FINISH_S + 0.3);
    expect(slow - 12).toBeLessThan(FINISH_S + 0.3);
    expect(slow).toBeGreaterThan(12);
  });

  it("never reaches the end before the galaxy is ready, even when progress stalls for a long time", () => {
    let cur = 0;
    for (let i = 0; i < 600; i++) cur = Math.min(D, cur + paceRate(cur, D, 0.55, null) * 0.2);
    expect(cur).toBeLessThan(D);
    expect(cur).toBeGreaterThan(D * (1 - HOLD_BACK) - 0.5);
  });

  it("never stops dead and never races", () => {
    for (const cur of [0, 2, 5, 7.9]) {
      for (const p of [0, 0.3, 0.9]) {
        const r = paceRate(cur, D, p, null);
        expect(r).toBeGreaterThanOrEqual(0);
        expect(r).toBeLessThanOrEqual(MAX_RATE);
      }
    }
    expect(paceRate(0, D, 0, null)).toBe(MIN_RATE);
    expect(paceRate(2, D, 0.1, null)).toBeGreaterThan(0); // ahead of progress: still moving
    expect(targetTime(1, D)).toBeCloseTo(D * (1 - HOLD_BACK));
  });

  it("picks a clip at random, never the one shown last", () => {
    for (let i = 0; i < 50; i++) {
      const r = () => i / 50;
      expect(pickClip(2, 0, r)).toBe(1);
      expect(pickClip(2, 1, r)).toBe(0);
      expect(pickClip(3, 1, r)).not.toBe(1);
    }
    expect([0, 1]).toContain(pickClip(2, null));
  });
});
