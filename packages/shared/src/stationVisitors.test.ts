import { describe, expect, it } from "vitest";
import { COOL_WORDS, DRAWN_WORDS, FAVOUR_HOW, FAVOUR_WORDS, SMALL_LIVES, THANKS_WORDS, favourFor, fillMemory } from "./stationVisitors.js";
import { FACTIONS } from "./society.js";

describe("the Small Lives who book in", () => {
  it("each has a real faction, a home, and a line; ids are unique", () => {
    const factions = new Set(FACTIONS.map((f) => f.id));
    expect(new Set(SMALL_LIVES.map((v) => v.id)).size).toBe(SMALL_LIVES.length);
    for (const v of SMALL_LIVES) {
      expect(factions.has(v.faction)).toBe(true);
      expect(v.line.length).toBeGreaterThan(10);
      expect(v.home).toBeTruthy();
    }
  });
  it("every faction has people, and every faction and favour has words", () => {
    for (const f of FACTIONS) {
      expect(SMALL_LIVES.some((v) => v.faction === f.id)).toBe(true);
      expect(DRAWN_WORDS[f.id]).toContain("‘{m}’");
      expect(THANKS_WORDS[f.id]).toBeTruthy();
      expect(COOL_WORDS[f.id]).toBeTruthy();
    }
    for (const k of ["recall", "warm", "connect", "write"] as const) {
      expect(FAVOUR_WORDS[k]).toContain("‘{m}’");
      expect(FAVOUR_HOW[k]).toBeTruthy();
    }
  });
  it("every faction is settled: none still waits for the owner", () => {
    expect(SMALL_LIVES.filter((v) => v.factionProposed)).toEqual([]);
  });
  it("no digits in anyone's words (the product never scores people)", () => {
    for (const v of SMALL_LIVES) expect(v.line).not.toMatch(/\d/);
  });
  it("favour: due beats cold beats alone; a long name is shortened", () => {
    expect(favourFor({ due: true, cold: true, degree: 0 })).toBe("recall");
    expect(favourFor({ due: false, cold: true, degree: 0 })).toBe("warm");
    expect(favourFor({ due: false, cold: false, degree: 0 })).toBe("connect");
    expect(favourFor({ due: false, cold: false, degree: 2 })).toBe("write");
    expect(fillMemory("“{m}”", "x".repeat(80)).length).toBeLessThan(64);
  });
});
