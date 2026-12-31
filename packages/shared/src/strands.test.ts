import { describe, expect, it } from "vitest";
import { RELATIONSHIP_TYPES } from "./types.js";
import type { RelationshipType } from "./types.js";
import {
  strandsFound,
  STRANDS,
  STRAND_OF,
  STRUCTURAL_THREAD_TYPES,
  STRAND_RESTING_AT,
  allStrandEarnedIds,
  hushSeen,
  isStrandResting,
  mirrorHolds,
  strandFor,
  strandRest,
  type StrandKind,
} from "./strands.js";

// Owner-locked (Q3, 2026-12-31): names and lines exactly as written. Changing one needs the owner's say-so.
const LOCKED: Record<StrandKind, [string, string]> = {
  line: ["a Line", "Teacher to student to heir. What is built on is never alone."],
  provenance: ["a Provenance", "Every bead a hand it passed through. Count them; one is always missing."],
  echo: ["an Echo", "Two things that share a shape. Sethane measured them and stopped."],
  account: ["an Account", "Both are true. The Ledger keeps one; the Choir hummed the other."],
  latch: ["a Latch", "A door shut gently. Calend says some doors are kindest closed."],
  "untied-knot": ["an Untied Knot", "She tied every knot but the last. She says it is not finished."],
  thread: ["a Thread", "Plain thread. Most of the Mirror is held by plain thread."],
  "ink-line": ["an Ink Line", "Written down. The Ledger does not forget; it only fails to read."],
};

describe("the Strands of the Mirror", () => {
  it("keeps the eight owner-locked names and lines verbatim", () => {
    expect(Object.keys(STRANDS).sort()).toEqual(Object.keys(LOCKED).sort());
    for (const [kind, [name, line]] of Object.entries(LOCKED) as [StrandKind, [string, string]][]) {
      expect(STRANDS[kind].kind).toBe(kind);
      expect(STRANDS[kind].name, kind).toBe(name);
      expect(STRANDS[kind].description, kind).toBe(line);
    }
  });

  it("gives each of the eight edge types its own strand, and each strand one edge type", () => {
    expect(Object.keys(STRAND_OF).sort()).toEqual([...RELATIONSHIP_TYPES].sort());
    expect(new Set(Object.values(STRAND_OF)).size).toBe(8);
  });

  it("accounts for every relationship type: a new type must be given a strand or listed as structural", () => {
    // Every member of the RelationshipType union. Adding a type to the union without updating
    // this list fails typecheck; adding it here without a strand or a structural listing fails below.
    const ALL: Record<RelationshipType, true> = {
      resolves: true, complicates: true, is_analogous_to: true, builds_on: true, relates_to: true,
      contradicts: true, caused_by: true, documentation: true, summarizes: true, supports: true,
    };
    for (const t of Object.keys(ALL) as RelationshipType[]) {
      const own = t in STRAND_OF;
      const structural = STRUCTURAL_THREAD_TYPES.includes(t);
      expect(own !== structural, t).toBe(true);
    }
  });

  it("draws every strand with a distinct weave (shape, never colour alone)", () => {
    const weaves = Object.values(STRANDS).map((s) => s.weave);
    expect(new Set(weaves).size).toBe(weaves.length);
  });

  it("falls back to a Thread for structural, unknown or missing types", () => {
    expect(strandFor("summarizes").kind).toBe("thread");
    expect(strandFor("supports").kind).toBe("thread");
    expect(strandFor("no_such_type").kind).toBe("thread");
    expect(strandFor(undefined).kind).toBe("thread");
    expect(strandFor("contradicts").name).toBe("an Account");
  });

  it("keeps the canon firewall: no name for her, nothing above Eternity, no guilt words, no scoring", () => {
    for (const s of Object.values(STRANDS)) {
      const text = `${s.name} ${s.description}`;
      expect(text, s.kind).not.toMatch(/unnamed|eternity/i);
      expect(text, s.kind).not.toMatch(/\b(cold|dying|dead|neglect\w*|forgotten|lost forever)\b/i);
      expect(text, s.kind).not.toMatch(/\d|%|\b(score|reward|quest|unlock\w*|locked)\b/i);
      expect(s.description.split(/\s+/).length, s.kind).toBeLessThanOrEqual(16);
    }
  });
});

describe("walked and resting (derived, never stored)", () => {
  it("is 0 when both ends were just tended, and rises with the more rested end", () => {
    expect(strandRest({ daysSinceTended: 0 }, { daysSinceTended: 0 })).toBe(0);
    const oneOld = strandRest({ daysSinceTended: 0 }, { daysSinceTended: 10 });
    const bothOld = strandRest({ daysSinceTended: 10 }, { daysSinceTended: 10 });
    expect(oneOld).toBeGreaterThan(0);
    expect(oneOld).toBe(bothOld); // the more rested end decides
    expect(strandRest({ daysSinceTended: 30 }, { daysSinceTended: 1 })).toBeGreaterThan(oneOld);
  });

  it("is held only as well as its weaker side: the less connected end's resistance counts", () => {
    const hubToHub = strandRest({ daysSinceTended: 14, degree: 10 }, { daysSinceTended: 14, degree: 10 });
    const hubToLone = strandRest({ daysSinceTended: 14, degree: 10 }, { daysSinceTended: 14, degree: 0 });
    expect(hubToLone).toBeGreaterThan(hubToHub);
  });

  it("measures when a lone strand starts resting, and never exceeds 1", () => {
    // A lone strand (degree 0) reaches the resting line at ~0.7 × 21 days.
    expect(isStrandResting(strandRest({ daysSinceTended: 14 }, { daysSinceTended: 0 }))).toBe(false);
    expect(isStrandResting(strandRest({ daysSinceTended: 15 }, { daysSinceTended: 0 }))).toBe(true);
    expect(strandRest({ daysSinceTended: 9999 }, { daysSinceTended: 9999 })).toBe(1);
    expect(STRAND_RESTING_AT).toBe(0.7);
    // Bad input never makes a strand look rested.
    expect(strandRest({ daysSinceTended: Number.NaN }, { daysSinceTended: -5 })).toBe(0);
  });
});

describe("earned-once moments", () => {
  it("has unique, permanent strand.* ids, one per weave plus the four milestones", () => {
    const ids = allStrandEarnedIds();
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(12);
    for (const id of ids) expect(id).toMatch(/^strand\.[a-z.-]+$/);
    expect(ids).toContain("strand.first.untied-knot");
  });

  it("C8 the Mirror holds: needs 30 memories and 60% held by an awake strand", () => {
    expect(mirrorHolds(29, 29)).toBe(false);
    expect(mirrorHolds(30, 17)).toBe(false);
    expect(mirrorHolds(30, 18)).toBe(true);
    expect(mirrorHolds(0, 0)).toBe(false);
  });

  it("C9 the Hush on the strands: needs 20 strands and 12 resting at once", () => {
    expect(hushSeen(19, 19)).toBe(false);
    expect(hushSeen(20, 11)).toBe(false);
    expect(hushSeen(20, 12)).toBe(true);
  });
});

describe("strandsFound (the Help menu's discovery)", () => {
  it("finds each kind a link already is, structural links as a Thread, nothing from no links", () => {
    expect(strandsFound([])).toEqual(new Set());
    expect(strandsFound(["builds_on", "builds_on", "summarizes", "documentation"])).toEqual(
      new Set(["line", "thread", "ink-line"]),
    );
  });
});
