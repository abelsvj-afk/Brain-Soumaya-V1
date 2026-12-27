import { describe, it, expect, beforeEach } from "vitest";
import { RELICS, discoverableRelics, relicCodexKey } from "@brain/shared";
import { buildCodex, codexProgress } from "./codex.js";
import { ACHIEVEMENTS } from "./achievements.js";

/**
 * Deep-dive job 14: five relics are `discoverable: false` — not placed in
 * any world yet — but the Codex counted them in its progress totals, so
 * 100% (and the Galactic Atlas award) was mathematically impossible, and
 * their hint claimed their world "hasn't opened yet" (false for Scale
 * and Quiet/Archive, which are open). They stay listed, with a truthful
 * hint, but stay out of the totals until actually found.
 */
const emptyCtx = { memories: [], constellations: [], links: 0 };
const unfindable = RELICS.filter((r) => !r.discoverable);
const findableKeys = discoverableRelics().map((r) => relicCodexKey(r.id));

describe("Codex progress with unplaced relics (job 14)", () => {
  it("the catalog really has unplaced relics to exclude", () => {
    expect(unfindable.length).toBeGreaterThan(0);
    expect(findableKeys.length).toBeGreaterThan(0);
  });

  it("unplaced relics are still shown, with a truthful hint", () => {
    const relics = buildCodex(emptyCtx).filter((e) => e.category === "relics");
    expect(relics).toHaveLength(RELICS.length);
    for (const r of unfindable) {
      const e = relics.find((x) => x.id === relicCodexKey(r.id))!;
      expect(e).toBeTruthy();
      expect(e.lockedHint).toBe("Not placed in the worlds yet.");
      expect(e.lockedHint).not.toContain("hasn't opened yet");
    }
    for (const r of discoverableRelics()) {
      const e = relics.find((x) => x.id === relicCodexKey(r.id))!;
      expect(e.lockedHint).toContain("travel there and look for its glimmer");
    }
  });

  it("an unfindable relic changes neither the count nor the total", () => {
    const entries = buildCodex(emptyCtx);
    const withUnplaced = codexProgress(entries);
    const withoutUnplaced = codexProgress(entries.filter((e) => e.countsInProgress !== false));
    expect(withUnplaced).toEqual(withoutUnplaced);
    expect(withUnplaced.byCategory.relics.total).toBe(findableKeys.length);
    expect(withUnplaced.byCategory.relics.discovered).toBe(0);
  });

  it("every findable entry found gives 100%", () => {
    const entries = buildCodex({ ...emptyCtx, foundRelics: new Set(findableKeys) }).map((e) =>
      e.countsInProgress === false ? e : { ...e, discovered: true },
    );
    const p = codexProgress(entries);
    expect(p.discovered).toBe(p.total);
    expect(p.pct).toBe(100);
    expect(p.byCategory.relics).toEqual({ discovered: findableKeys.length, total: findableKeys.length });
  });

  it("an unplaced relic counts again once it has been found", () => {
    const one = unfindable[0]!;
    const entries = buildCodex({ ...emptyCtx, foundRelics: new Set([relicCodexKey(one.id)]) });
    const p = codexProgress(entries);
    expect(p.byCategory.relics.total).toBe(findableKeys.length + 1);
    expect(p.byCategory.relics.discovered).toBe(1);
  });

  it("the Galactic Atlas award reads the same found-relic store the Codex uses", () => {
    const atlas = ACHIEVEMENTS.find((a) => a.id === "galactic_atlas")!;
    expect(atlas).toBeTruthy();
    localStorage.clear();
    const ctx = { memories: [], links: 0, fuel: null };
    const before = atlas.progress!(ctx).cur;
    localStorage.setItem("brain.spaceId", "job14-space");
    localStorage.setItem("relics.found.job14-space", JSON.stringify(findableKeys));
    const after = atlas.progress!(ctx).cur;
    // Same number the Codex itself computes for that found set…
    const codexPct = codexProgress(buildCodex({ ...emptyCtx, foundRelics: new Set(findableKeys) })).pct;
    expect(after).toBe(codexPct);
    // …and finding the findable relics moved it (before, they counted as
    // unfound forever in the award's math).
    expect(after).toBeGreaterThan(before);
  });
});
