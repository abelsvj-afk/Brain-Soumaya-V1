import { describe, expect, it } from "vitest";
import { CAPS, frameLineWidth, FULL_MAX_PX, WOVEN_MAX_PX, WOVEN_MIN_PX, wovenMinWidth, widthForPixels, attentionRadius, calmTiers, segmentDistance, topLinesPerBody, packetLinks, type CalmInput, type CalmLink } from "./calmLines.js";

const at = (x: number, y = 0, z = 0) => ({ x, y, z });

/** A row of bodies 100 apart on the x axis, each linked to the next two, the camera at the origin looking at body 1. */
function row(n: number, over: Partial<CalmInput> = {}) {
  const pos = new Map<number, { x: number; y: number; z: number }>();
  for (let i = 1; i <= n; i++) pos.set(i, at(i * 100, 0, 500));
  const links: CalmLink[] = [];
  for (let i = 1; i <= n; i++) for (const j of [i + 1, i + 2]) if (j <= n) links.push({ key: `${i}-${j}`, source: i, target: j, strength: 0.5 + ((i * 7 + j) % 10) / 20 });
  const input: CalmInput = {
    links, pos: (id) => pos.get(id), attention: pos.get(1)!, camera: at(100, 0, 385), dist: 115, activeId: null, lit: () => true,
    top: topLinesPerBody(links), screen: "laptop", ...over,
  };
  return { input, links };
}

describe("calm lines", () => {
  it("near the attention point, a body's strongest lines are full and the rest of the screen is faint", () => {
    const { input } = row(20);
    const t = calmTiers(input);
    const full = [...t].filter(([, v]) => v === "full").map(([k]) => k);
    expect(full.length).toBeGreaterThan(0);
    // Every full line touches a body within the attention radius of body 1.
    for (const k of full) expect(Math.min(...k.split("-").map((id) => Math.abs(+id * 100 - 100)))).toBeLessThan(attentionRadius(115));
    expect(t.get("18-20")).toBe("faint");
  });

  it("with a body selected, its lit lines are full and every other line is faint", () => {
    const lit = new Set([10, 9, 11, 8, 12]);
    const { input } = row(20, { activeId: 10, lit: (id) => lit.has(id) });
    const t = calmTiers(input);
    expect(t.get("10-11")).toBe("full");
    expect(t.get("9-11")).toBe("full");
    expect(t.get("1-2")).toBe("faint");
  });

  it("keeps each body's top three by strength, whatever order the links arrive in", () => {
    // Each far end already has three stronger lines of its own, so only body 0's choice decides the 0-j lines.
    const links: CalmLink[] = [1, 2, 3, 4, 5].flatMap((j) => [
      { key: `0-${j}`, source: 0, target: j, strength: j / 10 },
      ...[1, 2, 3].map((k) => ({ key: `${j}-x${k}`, source: j, target: 100 * j + k, strength: 1 })),
    ]);
    const a = topLinesPerBody(links);
    const b = topLinesPerBody([...links].reverse());
    expect([...a].filter((k) => k.startsWith("0-")).sort()).toEqual(["0-3", "0-4", "0-5"]);
    expect([...b].sort()).toEqual([...a].sort());
  });

  it("caps full and faint lines per screen shape, strongest first", () => {
    const pos = new Map<number, { x: number; y: number; z: number }>();
    const links: CalmLink[] = [];
    pos.set(0, at(0, 0, 500));
    for (let j = 1; j <= 400; j++) {
      pos.set(j, at(Math.cos(j) * 60, Math.sin(j) * 60, 500));
      links.push({ key: `0-${j}`, source: 0, target: j, strength: j / 400 });
    }
    const base = { links, pos: (id: number) => pos.get(id), attention: pos.get(0)!, camera: at(0, 0, 0), dist: 500, lit: () => true, top: new Set(links.map((l) => l.key)) };
    for (const screen of ["phone", "laptop"] as const) {
      const t = calmTiers({ ...base, activeId: null, screen });
      const count = (v: string) => [...t.values()].filter((x) => x === v).length;
      expect(count("full")).toBe(CAPS[screen].full);
      expect(count("faint")).toBe(CAPS[screen].faint);
      expect(t.get("0-400")).toBe("full"); // the strongest survives the cap
      expect(t.get("0-1")).toBe("hidden");
    }
  });

  it("hides a line that cuts across the lens, and lines not on screen", () => {
    const { input } = row(6, { camera: at(150, 0, 500), inView: (a, b) => a.x < 500 && b.x < 500 });
    const t = calmTiers(input);
    expect(t.get("1-2")).toBe("hidden"); // passes through the camera
    expect(t.get("4-6")).toBe("hidden"); // off screen
  });

  it("the same inputs always give the same tiers", () => {
    const { input } = row(30);
    const sorted = (m: Map<string, string>) => [...m].sort(([a], [b]) => (a < b ? -1 : 1));
    expect(sorted(calmTiers({ ...input, links: [...input.links].reverse() }))).toEqual(sorted(calmTiers(input)));
  });

  it("measures distance to a segment", () => {
    expect(segmentDistance(at(0, 5), at(-10), at(10))).toBeCloseTo(5);
    expect(segmentDistance(at(20), at(-10), at(10))).toBeCloseTo(10);
  });

  it("caps on-screen thickness: 4 px at 115 units on a 900 px tall screen is under half a unit, and grows with distance", () => {
    const near = widthForPixels(4, 115, 50, 900);
    expect(near).toBeGreaterThan(0.4);
    expect(near).toBeLessThan(0.5);
    expect(widthForPixels(4, 1150, 50, 900)).toBeCloseTo(near * 10);
    expect(widthForPixels(4, 0, 50, 900)).toBeGreaterThan(0);
  });
});

describe("packetLinks (startup speed)", () => {
  it("keeps only active lines, most active first, capped", () => {
    const c = Array.from({ length: 60 }, (_, i) => ({ key: `k${String(i).padStart(2, "0")}`, activity: i / 60 }));
    const s = packetLinks(c, 10);
    expect(s.size).toBe(10);
    expect(s.has("k59")).toBe(true);
    expect(s.has("k49")).toBe(false);
    expect(packetLinks([{ key: "a", activity: 0.4 }]).size).toBe(0);
  });
});

describe("farViewTiers (smooth frames 2026-12-30)", () => {
  it("hides a line thinner than FAR_MIN_PX on screen and keeps a visible one full", async () => {
    const { farViewTiers, FAR_MIN_PX } = await import("./calmLines.js");
    const cam = at(0, 0, 0);
    // fov 50, 900 px tall: px per unit at distance d ≈ 965 / d.
    const tiers = farViewTiers(
      [
        { key: "near", a: at(-50, 0, -1000), b: at(50, 0, -1000), width: 2 }, // ≈1.9 px
        { key: "far", a: at(-50, 0, -129000), b: at(50, 0, -129000), width: 2 }, // ≈0.015 px
      ],
      cam,
      50,
      900,
    );
    expect(FAR_MIN_PX).toBeGreaterThan(0);
    expect(tiers.get("near")).toBe("full");
    expect(tiers.get("far")).toBe("hidden");
  });
});

describe("frameLineWidth (smooth frames round 2: the cap follows the camera every frame)", () => {
  const fov = 50, h = 900;
  const px = (w: number, d: number) => (w * h) / (2 * d * Math.tan((fov * Math.PI) / 360));
  it("never draws a line wider than the full cap on screen, however close the camera comes", () => {
    for (const near of [10, 40, 200, 1000]) { // (below ~5 units the 0.02 minimum width governs)
      const { width, hide } = frameLineWidth(30, near, fov, h);
      expect(hide).toBe(false);
      // judged at the line's true nearest point, it is at most FULL_MAX_PX wide (a little less, for curve slack)
      expect(px(width, near)).toBeLessThanOrEqual(FULL_MAX_PX + 1e-9);
    }
  });
  it("leaves a thin far line alone", () => {
    expect(frameLineWidth(0.4, 5000, fov, h).width).toBe(0.4);
  });
  it("does not draw a line passing through the camera", () => {
    expect(frameLineWidth(0.4, 0.5, fov, h).hide).toBe(true);
  });
});

describe("frameLineWidth for a woven strand (the selected memory's, strandWeave.ts)", () => {
  it("lets it reach WOVEN_MAX_PX, still capped every frame and still hidden through the camera", () => {
    const [fov, h, near] = [60, 900, 50];
    const plain = frameLineWidth(30, near, fov, h).width;
    const woven = frameLineWidth(30, near, fov, h, WOVEN_MAX_PX).width;
    expect(woven / plain).toBeCloseTo(WOVEN_MAX_PX / FULL_MAX_PX, 5);
    expect(frameLineWidth(30, 1, fov, h, WOVEN_MAX_PX).hide).toBe(true);
  });
});

describe("woven strands are big enough to see", () => {
  it("are at least WOVEN_MIN_PX at their middle, at any distance", () => {
    for (const upp of [0.05, 1, 12]) expect(wovenMinWidth(upp) / upp).toBeCloseTo(WOVEN_MIN_PX, 5);
    expect(WOVEN_MIN_PX).toBeGreaterThan(FULL_MAX_PX);
    expect(WOVEN_MAX_PX).toBeGreaterThan(WOVEN_MIN_PX);
  });
});
