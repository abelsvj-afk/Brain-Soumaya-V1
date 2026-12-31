import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { makeTraceMarks, traceMarkSize } from "./traceMarks.js";

describe("the mark beside a memory", () => {
  it("is in proportion to its star, and stays between 20 and 54 px on screen", () => {
    const px = (dist: number) => (traceMarkSize(10, dist, 50, 900) / (2 * dist * Math.tan((25 * Math.PI) / 180))) * 900;
    expect(px(80_000)).toBeCloseTo(20);
    expect(px(30)).toBeCloseTo(54);
    expect(traceMarkSize(10, 400, 50, 900)).toBe(15);
  });
  it("follows its star, hides with it, and never takes the tap", () => {
    const m = makeTraceMarks();
    const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 1e5);
    const n: any = { x: 5, y: 6, z: 7, mass: 0.3, celestial: "planet", __threeObj: { visible: true } };
    m.update([n], cam, 900);
    const s = m.group.children[0] as THREE.Sprite;
    expect(s.position.x).toBeGreaterThan(5);
    expect(s.position.y).toBe(6);
    const hits: any[] = [];
    s.raycast({} as any, hits);
    expect(hits).toEqual([]);
    n.__threeObj.visible = false;
    m.update([n], cam, 900);
    expect(s.visible).toBe(false);
    m.update([], cam, 900);
    expect(s.visible).toBe(false);
  });
});
