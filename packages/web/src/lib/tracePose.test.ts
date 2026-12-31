import { describe, expect, it } from "vitest";
import { readingMs, scrollProgress, tracePose } from "./tracePose.js";

describe("the trace follows the reading", () => {
  it("rises with every step down the page, never back, never jumping", () => {
    let was = tracePose(0);
    expect(was).toMatchObject({ lift: 0, lean: 0, star: 0, breath: 0 });
    for (let i = 1; i <= 1000; i++) {
      const now = tracePose(i / 1000);
      expect(now.lift).toBeGreaterThan(was.lift);
      expect(now.lift - was.lift).toBeLessThan(0.003);
      expect(Math.abs(now.lean - was.lean)).toBeLessThan(0.2);
      was = now;
    }
    expect(was.lift).toBeCloseTo(1);
    expect(was.lean).toBeCloseTo(0);
    expect(was).toMatchObject({ star: 1, breath: 0 });
  });
  it("reads the page position, and reaches the end on a rounded scroll", () => {
    const at = (scrollTop: number) => scrollProgress({ scrollTop, scrollHeight: 1000, clientHeight: 400 });
    expect(at(0)).toBe(0);
    expect(at(300)).toBeCloseTo(0.5);
    expect(at(598.4)).toBe(1);
    expect(at(-40)).toBe(0);
    expect(scrollProgress({ scrollTop: 0, scrollHeight: 410, clientHeight: 400 })).toBeNull();
  });
  it("gives a short memory 2 to 8 seconds", () => {
    expect(readingMs("Buy socks")).toBe(2000);
    expect(readingMs("word ".repeat(20))).toBe(5000);
    expect(readingMs("word ".repeat(400))).toBe(8000);
  });
});
