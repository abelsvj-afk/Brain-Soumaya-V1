import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createDb, type DbHandle } from "../db/client.js";
import { ProgressRepo, mergeProgress } from "./progress.repo.js";

let handle: DbHandle;
beforeEach(() => { handle = createDb(":memory:"); });
afterEach(() => handle.sqlite.close());

describe("CONT-9 — ProgressRepo server store", () => {
  it("round-trips counters, the earned set and typesSeen per space", () => {
    const repo = new ProgressRepo(handle, "s1");
    const merged = repo.merge({
      counters: { beacons_deployed: 3, travel_hops: 5 },
      earned: { first_steps: "2026-01-01T00:00:00.000Z" },
      typesSeen: ["person", "concept"],
    });
    expect(merged.counters).toEqual({ beacons_deployed: 3, travel_hops: 5 });
    // A fresh repo instance (a second device / a later session) reads it back.
    const reread = new ProgressRepo(handle, "s1").get();
    expect(reread.counters).toEqual({ beacons_deployed: 3, travel_hops: 5 });
    expect(reread.earned).toEqual({ first_steps: "2026-01-01T00:00:00.000Z" });
    expect(reread.typesSeen).toEqual(expect.arrayContaining(["person", "concept"]));
  });

  it("is space-scoped — one brain's progress never leaks into another", () => {
    new ProgressRepo(handle, "s1").merge({ counters: { commissions: 2 }, earned: {}, typesSeen: [] });
    expect(new ProgressRepo(handle, "s2").get()).toEqual({ counters: {}, earned: {}, typesSeen: [] });
  });

  it("merge takes the MAX per counter so neither device's progress is lost", () => {
    const repo = new ProgressRepo(handle, "s1");
    repo.merge({ counters: { travel_hops: 9 }, earned: {}, typesSeen: [] });
    // A second device that only ever saw 4 hops syncs its lower value…
    const merged = repo.merge({ counters: { travel_hops: 4, lenses_made: 1 }, earned: {}, typesSeen: [] });
    // …and the stored value stays 9 (max), while its own new counter lands.
    expect(merged.counters.travel_hops).toBe(9);
    expect(merged.counters.lenses_made).toBe(1);
    expect(repo.get().counters.travel_hops).toBe(9);
  });

  it("merge unions the earned set and never rewrites a known unlock time", () => {
    const repo = new ProgressRepo(handle, "s1");
    repo.merge({ counters: {}, earned: { a: null, b: "2026-01-01T00:00:00.000Z" }, typesSeen: [] });
    const merged = repo.merge({
      counters: {},
      earned: { a: "2026-02-01T00:00:00.000Z", b: "2026-03-01T00:00:00.000Z", c: null },
      typesSeen: [],
    });
    // a gains the timestamp it was missing; b keeps its FIRST known time; c unions in.
    expect(merged.earned).toEqual({
      a: "2026-02-01T00:00:00.000Z",
      b: "2026-01-01T00:00:00.000Z",
      c: null,
    });
  });

  it("mergeProgress unions typesSeen without duplicates", () => {
    const m = mergeProgress(
      { counters: {}, earned: {}, typesSeen: ["person"] },
      { counters: {}, earned: {}, typesSeen: ["person", "daily"] },
    );
    expect(m.typesSeen.sort()).toEqual(["daily", "person"]);
  });
});
