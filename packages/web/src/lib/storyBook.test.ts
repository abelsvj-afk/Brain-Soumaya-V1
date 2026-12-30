import { describe, expect, it } from "vitest";
import { STORY_ENTRIES, STORY } from "@brain/shared";
import { BOOK_H, BOOK_W, SKY_RIM, brightness, entryWords, skyLayout, skyWedges } from "./storyBook.js";

describe("the Book's sky", () => {
  it("places every entry, inside the field, stably (the same for everyone)", () => {
    const a = skyLayout();
    const b = skyLayout();
    expect(a).toEqual(b);
    expect(a).toHaveLength(STORY_ENTRIES.length);
    for (const p of a) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(BOOK_W);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(BOOK_H);
    }
  });

  it("keeps lights far enough apart to tap one at a time (measured nearest neighbour)", () => {
    const pts = skyLayout();
    let min = Infinity;
    for (let i = 0; i < pts.length; i++) for (let k = i + 1; k < pts.length; k++) min = Math.min(min, Math.hypot(pts[i]!.x - pts[k]!.x, pts[i]!.y - pts[k]!.y));
    expect(min).toBeGreaterThanOrEqual(24);
  });

  it("holds every world's entries inside that world's own wedge, so the grouping can be seen (docs/specs/book-redesign-2026-12-29.md)", () => {
    const live = STORY_ENTRIES.filter((e) => !e.retired);
    const pts = new Map(skyLayout(live).map((p) => [p.id, p]));
    const wedges = skyWedges(live);
    // the wedges tile the whole ring, and a world with more entries gets more of it
    expect(wedges.reduce((a, w) => a + w.span, 0)).toBeCloseTo(Math.PI * 2, 6);
    const span = (w: string) => wedges.find((x) => x.world === w)!.span;
    expect(span("great-station")).toBeGreaterThan(span("eternity"));
    let inside = 0;
    let placed = 0;
    for (const e of live) {
      const w = wedges.find((x) => x.world === e.world);
      if (!w) continue; // "anywhere": the middle
      placed++;
      const p = pts.get(e.id)!;
      const a = Math.atan2((p.y - BOOK_H / 2) / 1.12, (p.x - BOOK_W / 2) / 0.94);
      const off = Math.atan2(Math.sin(a - (w.start + w.span / 2)), Math.cos(a - (w.start + w.span / 2)));
      if (Math.abs(off) <= w.span / 2) inside++;
    }
    expect(placed).toBeGreaterThan(100);
    expect(inside).toBe(placed);
    expect(SKY_RIM).toBeGreaterThan(0);
  });
});

describe("brightness", () => {
  const now = Date.parse("2026-10-30T12:00:00Z");
  it("is full when new, fades with neglect to a floor, and recall relights it", () => {
    const fresh = brightness({ foundAt: new Date(now).toISOString(), lastRecalledAt: null }, now);
    const old = brightness({ foundAt: new Date(now - 200 * 86_400_000).toISOString(), lastRecalledAt: null }, now);
    const recalled = brightness({ foundAt: new Date(now - 200 * 86_400_000).toISOString(), lastRecalledAt: new Date(now).toISOString() }, now);
    expect(fresh).toBe(1);
    expect(old).toBe(0.4);
    expect(recalled).toBe(1);
  });
});

describe("entry words", () => {
  const nail = STORY.entries.find((e) => e.id === "obj.doorkeepers-nail")!;
  it("gives the second reading only when a partner is held", () => {
    expect(entryWords(nail, new Set()).second).toBeNull();
    expect(entryWords(nail, new Set(["relic.harbor-nail"])).second).toMatch(/warm too/);
    expect(entryWords(nail, new Set()).text).toMatch(/always warm/);
  });
});

import { neutralFlavor } from "@brain/shared";
describe("flavoured words", () => {
  const kith = STORY.entries.find((e) => e.id === "obj.kiths-drawing")!;
  it("changes the wording by register but never the claim", () => {
    const plain = entryWords(kith, new Set(), neutralFlavor()).text!;
    const grave = entryWords(kith, new Set(), { ...neutralFlavor(), register: "grave" }).text!;
    expect(grave).not.toBe(plain);
    for (const tok of ["no face", "one more", "mouth"]) {
      expect(plain.toLowerCase()).toContain(tok);
      expect(grave.toLowerCase()).toContain(tok);
    }
  });
  it("the dock stranger takes a form that suits the tide, and stays unnamed", () => {
    const dock = STORY.entries.find((e) => e.id === "companion.dock-1")!;
    const k = { ...neutralFlavor(), register: "warm" as const, tide: { first: "weight" as const, second: "peace" as const } };
    expect(entryWords(dock, new Set(), k).text).toMatch(/^A child with a flask sat with you on the dock/);
    expect(entryWords(dock, new Set(), neutralFlavor()).text).toMatch(/^A stranger sat with you/);
  });
});
