import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * CONT-9 regression: progress counters + the earned set are backed by the
 * per-space server record. Hydrate must merge server and local with
 * MAX per counter and UNION for the earned set — progress from either
 * side survives. On the pre-fix code none of this module existed and the
 * counters lived only in localStorage.
 */
const afetch = vi.fn();
vi.mock("../api/http.js", () => ({
  API: "/api",
  afetch: (...a: unknown[]) => afetch(...a),
}));

import {
  hydrateProgress, incrementStat, mergeProgressSnapshots, readLocalProgress,
} from "./progressSync.js";

let SID = "space-test";

function serverResponds(snapshot: unknown) {
  afetch.mockImplementation(async (_path: string, init?: RequestInit) => {
    if (init?.method === "PUT") {
      // Server merge semantics (max/union) applied to the pushed body
      // against the fixed server snapshot — mirrors progress.repo.ts.
      const pushed = JSON.parse(String(init.body)) as Parameters<typeof mergeProgressSnapshots>[0];
      const merged = mergeProgressSnapshots(snapshot as Parameters<typeof mergeProgressSnapshots>[0], pushed);
      return { ok: true, json: async () => merged };
    }
    return { ok: true, json: async () => snapshot };
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  // hydrateProgress hydrates once per space per page load — give each
  // test a fresh space id so the guard doesn't skip its hydrate.
  SID = `space-test-${Math.random().toString(36).slice(2)}`;
});

describe("CONT-9 — progressSync hydrate merge", () => {
  it("takes the MAX per counter so progress from either device survives", async () => {
    localStorage.setItem(`stat.travel_hops.${SID}`, "4");
    localStorage.setItem(`stat.beacons_deployed.${SID}`, "2");
    serverResponds({
      counters: { travel_hops: 9, lenses_made: 1 },
      earned: {},
      typesSeen: [],
    });
    await hydrateProgress(SID);
    const local = readLocalProgress(SID);
    expect(local.counters.travel_hops).toBe(9); // server's higher value wins
    expect(local.counters.beacons_deployed).toBe(2); // local-only counter kept
    expect(local.counters.lenses_made).toBe(1); // server-only counter arrives
    expect(localStorage.getItem(`stat.travel_hops.${SID}`)).toBe("9");
  });

  it("unions the earned set and never rewrites a known unlock time", async () => {
    localStorage.setItem(`brain.achv.${SID}`, JSON.stringify({ a: null, b: "2026-01-01T00:00:00.000Z" }));
    serverResponds({
      counters: {},
      earned: { a: "2026-02-01T00:00:00.000Z", b: "2026-03-01T00:00:00.000Z", c: null },
      typesSeen: [],
    });
    await hydrateProgress(SID);
    const local = readLocalProgress(SID);
    expect(local.earned).toEqual({
      a: "2026-02-01T00:00:00.000Z", // gains the timestamp it was missing
      b: "2026-01-01T00:00:00.000Z", // first known time kept
      c: null, // earned on the other device unions in
    });
  });

  it("incrementStat bumps the local cache synchronously and writes through", async () => {
    serverResponds({ counters: {}, earned: {}, typesSeen: [] });
    const next = incrementStat("commissions", SID, 1);
    expect(next).toBe(1);
    expect(localStorage.getItem(`stat.commissions.${SID}`)).toBe("1");
    // The write-through PUT fires with the new local snapshot.
    await vi.waitFor(() => {
      const put = afetch.mock.calls.find((c) => (c[1] as RequestInit | undefined)?.method === "PUT");
      expect(put).toBeTruthy();
      expect(JSON.parse(String((put![1] as RequestInit).body)).counters.commissions).toBe(1);
    });
  });

  it("mergeProgressSnapshots is pure max/union", () => {
    const m = mergeProgressSnapshots(
      { counters: { travel_hops: 3 }, earned: { x: null }, typesSeen: ["person"] },
      { counters: { travel_hops: 7, lenses_made: 2 }, earned: { y: "2026-01-01T00:00:00.000Z" }, typesSeen: ["daily"] },
    );
    expect(m.counters).toEqual({ travel_hops: 7, lenses_made: 2 });
    expect(Object.keys(m.earned).sort()).toEqual(["x", "y"]);
    expect(m.typesSeen.sort()).toEqual(["daily", "person"]);
  });
});
