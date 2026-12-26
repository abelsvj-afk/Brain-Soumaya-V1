import { describe, expect, it } from "vitest";
import { crowdedNames, type NameBox } from "./labelCrowding.js";

const box = (key: string, x: number, dist: number, pinned = false): NameBox<string> => ({ key, x, y: 0, halfW: 40, halfH: 10, dist, pinned });
const none = new Set<string>();

describe("crowdedNames", () => {
  it("keeps the nearest of a pile and leaves separate names alone", () => {
    expect(crowdedNames([box("far", 10, 900), box("near", 0, 500), box("apart", 300, 2000)], none)).toEqual(new Set(["far"]));
  });
  it("never hides the selected body's name; it wins over nearer ones", () => {
    expect(crowdedNames([box("near", 0, 100), box("picked", 5, 900, true)], none)).toEqual(new Set(["near"]));
  });
  it("does not flicker at the edge: a shown name tolerates a touch, a hidden one waits for a gap", () => {
    const touching = [box("a", 0, 100), box("b", 78, 200)];
    expect(crowdedNames(touching, none).size).toBe(0);
    expect(crowdedNames(touching, new Set(["b"]))).toEqual(new Set(["b"]));
    expect(crowdedNames([box("a", 0, 100), box("b", 90, 200)], new Set(["b"])).size).toBe(0);
  });
  it("does not swap two names over a small change in distance", () => {
    expect(crowdedNames([box("a", 0, 100), box("b", 10, 95)], new Set(["b"]))).toEqual(new Set(["b"]));
  });
});
