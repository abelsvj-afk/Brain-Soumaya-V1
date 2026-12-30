import { describe, expect, it } from "vitest";
import {
  FOCUS_HEIGHT_SHARE,
  FOCUS_MIN_SUNLIT,
  LABEL_MAX_PX,
  focusDistance,
  galaxyFitRadius,
  labelCapFactor,
  labelNearFade,
  percentile,
  sunlitDirection,
  shipFollowDistance,
  SHIP_HEIGHT_SHARE,
} from "./galaxyFraming.js";

const projectedDiameterPx = (r: number, dist: number, fov: number, h: number) =>
  ((2 * r) / (2 * dist * Math.tan((fov * Math.PI) / 360))) * h;

describe("galaxy framing (render audit R1–R3)", () => {
  it("R1: fits the 90th percentile, so a few far outliers no longer set the zoom", () => {
    // 95 memories near 9,000 and 5 outliers at 30,000: the farthest-fit used 30,000.
    const d = [...Array.from({ length: 95 }, (_, i) => 8000 + i * 25), ...Array(5).fill(30000)];
    const r = galaxyFitRadius(d, 100);
    expect(r).toBeLessThan(12000);
    expect(r).toBeGreaterThan(10000);
    expect(galaxyFitRadius([], 640)).toBe(640);
    expect(percentile([1, 2, 3, 4, 5], 0.5)).toBe(3);
  });

  it("R2: every tapped body fills the same share of the screen height, whatever its size", () => {
    const sizes: Array<[number, number]> = [
      [1440, 900],
      [412, 915],
    ];
    for (const [w, h] of sizes) {
      const shares = [3.4, 9.2, 16].map((r) => projectedDiameterPx(r, focusDistance(r, 50, w, h), 50, h) / h);
      const first = shares[0] ?? 0;
      for (const s of shares) expect(s).toBeCloseTo(first, 5);
      if (w > h) expect(first).toBeCloseTo(FOCUS_HEIGHT_SHARE, 5);
      else expect(first * h).toBeLessThanOrEqual(0.4 * w + 1e-6); // capped by the phone's width
    }
  });

  it("R2: never stops inside the near zone", () => {
    expect(focusDistance(0.5, 50, 1440, 900)).toBeGreaterThanOrEqual(28);
  });

  it("R2: arrives on the sunlit side; keeps the current direction when it already sees it", () => {
    const body = { x: 1000, y: 0, z: 0 }; // sun at the origin, i.e. towards -x
    const dark = sunlitDirection({ x: 1, y: 0, z: 0 }, body); // camera behind the body: the night side
    expect(-dark.x).toBeGreaterThanOrEqual(FOCUS_MIN_SUNLIT - 1e-9);
    const lit = { x: -0.8, y: 0.6, z: 0 };
    expect(sunlitDirection(lit, body)).toEqual(lit);
    expect(Math.hypot(dark.x, dark.y, dark.z)).toBeCloseTo(1, 9);
  });

  it("R3: a name never draws taller than the cap; far names keep their size", () => {
    const worldH = 12;
    const near = labelCapFactor(worldH, 20, 50, 900);
    expect(near).toBeLessThan(1);
    const capped = worldH * near;
    expect(capped / (2 * 20 * Math.tan((50 * Math.PI) / 360))) .toBeCloseTo(LABEL_MAX_PX / 900, 9);
    expect(labelCapFactor(worldH, 2000, 50, 900)).toBe(1);
    expect(labelNearFade(10)).toBe(0);
    expect(labelNearFade(100)).toBe(1);
  });
});

describe("R5: her ship framed alike on phone and laptop", () => {
  it("her hull covers about the same share of the screen height on both", () => {
    const r = 9.4;
    const share = (W: number, H: number) => {
      const d = shipFollowDistance(r, 50, W, H);
      return (2 * r) / (2 * d * Math.tan((50 * Math.PI) / 360));
    };
    const laptop = share(1440, 900);
    const phone = share(412, 915);
    expect(laptop).toBeCloseTo(SHIP_HEIGHT_SHARE, 3);
    // The phone is narrow, so its width caps it a little smaller; never wider than the screen.
    expect(phone).toBeGreaterThan(laptop * 0.75);
    expect((phone * 915) / 412).toBeLessThanOrEqual(0.75 + 1e-6);
  });
});
