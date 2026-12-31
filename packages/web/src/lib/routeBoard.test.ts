import { describe, it, expect } from "vitest";
import { buildRouteBoard, routeLegCost } from "./routeBoard.js";
import { warpCost } from "@brain/shared";
import type { TravelState } from "../api/travel.js";

const state = (currentWorld: string, fuel: number, peopleGateOpen?: boolean): TravelState => ({
  currentWorld,
  activeJourney: null,
  fuel: { fuel, capacity: 200, jobCost: 2, warpCost: 10 },
  ...(peopleGateOpen === undefined ? {} : { peopleGateOpen }),
});

describe("buildRouteBoard", () => {
  it("charts both worlds and marks the current one (no options to stay put)", () => {
    const board = buildRouteBoard(state("home", 25));
    // Job 16: People is always charted now — locked while its gate is closed.
    expect(board.map((e) => e.world)).toEqual(["home", "great-station", "growing-place", "deep-past", "people", "quiet-archive", "scale"]);
    expect(board[0]!.isCurrent).toBe(true);
    expect(board[0]!.options).toEqual([]);
  });

  it("charts the Growing Place (P3-1) with the same warp/drift options", () => {
    const board = buildRouteBoard(state("home", 25));
    const garden = board[2]!;
    expect(garden.name).toBe("The Growing Place");
    expect(garden.options).toEqual([
      { kind: "warp", label: "Warp", cost: 7, affordable: true },
      { kind: "drift", label: "Drift", cost: 0, affordable: true },
    ]);
  });

  it("charts the Deep Past (P3-2) with the same warp/drift options", () => {
    const board = buildRouteBoard(state("home", 25));
    const past = board[3]!;
    expect(past.name).toBe("The Deep Past");
    expect(past.options).toEqual([
      { kind: "warp", label: "Warp", cost: 8, affordable: true },
      { kind: "drift", label: "Drift", cost: 0, affordable: true },
    ]);
  });

  it("shows People LOCKED with its opening rule while the gate is closed (job 16, was P3-3 hide)", () => {
    // A missing flag (older server) and an explicit false both read closed.
    for (const board of [buildRouteBoard(state("home", 25)), buildRouteBoard(state("home", 25, false))]) {
      const people = board.find((e) => e.world === "people")!;
      expect(people).toBeTruthy();
      expect(people.locked).toBe(true);
      expect(people.options).toEqual([]);
      expect(people.lockNote).toMatch(/three people/i);
      expect(people.lockNote).toMatch(/two or more linked memories/i);
      expect(people.lockNote).toMatch(/shared between two of them/i);
      // The secret story worlds and Eternity stay unlisted until open.
      expect(board.map((e) => e.world)).not.toContain("eternity");
      expect(board.some((e) => e.locked && e.world !== "people")).toBe(false);
    }
  });

  it("charts People once the server says the gate is open, same warp/drift options", () => {
    const board = buildRouteBoard(state("home", 25, true));
    expect(board.map((e) => e.world)).toEqual(["home", "great-station", "growing-place", "deep-past", "people", "quiet-archive", "scale"]);
    const people = board[4]!;
    expect(people.name).toBe("The People");
    expect(people.locked).toBeFalsy();
    expect(people.options).toEqual([
      { kind: "warp", label: "Warp", cost: 9, affordable: true },
      { kind: "drift", label: "Drift", cost: 0, affordable: true },
    ]);
  });

  it("charts Quiet/Archive always — no gate, a deliberate visit, same warp/drift options", () => {
    const board = buildRouteBoard(state("home", 25));
    expect(board.map((e) => e.world)).toContain("quiet-archive");
    const archive = board.find((e) => e.world === "quiet-archive")!;
    expect(archive.name).toBe("Quiet/Archive");
    expect(archive.options).toEqual([
      { kind: "warp", label: "Warp", cost: 11, affordable: true },
      { kind: "drift", label: "Drift", cost: 0, affordable: true },
    ]);
  });

  it("charts Scale (Phase 3) with the same warp/drift options — no gate, it is public", () => {
    const board = buildRouteBoard(state("home", 25));
    const scale = board.find((e) => e.world === "scale")!;
    expect(scale.name).toBe("Scale");
    expect(scale.blurb).toMatch(/actual station, actual size/);
    expect(scale.options).toEqual([
      { kind: "warp", label: "Warp", cost: 11, affordable: true },
      { kind: "drift", label: "Drift", cost: 0, affordable: true },
    ]);
  });

  it("keeps the People entry when the traveller is already there, even if the gate reads closed", () => {
    const board = buildRouteBoard(state("people", 25, false));
    const people = board.find((e) => e.world === "people")!;
    expect(people).toBeTruthy();
    expect(people.isCurrent).toBe(true);
    expect(people.locked).toBeFalsy();
    expect(people.options).toEqual([]);
  });

  it("prices warp by distance (shared warpCost) and drift free, by the server's rules", () => {
    const board = buildRouteBoard(state("home", 25));
    const station = board[1]!;
    expect(station.options).toEqual([
      { kind: "warp", label: "Warp", cost: 8, affordable: true },
      { kind: "drift", label: "Drift", cost: 0, affordable: true },
    ]);
  });

  it("marks warp unaffordable on a low balance — drift stays offered (fuel buys speed, never access)", () => {
    const board = buildRouteBoard(state("home", 5));
    const [warp, drift] = board[1]!.options;
    expect(warp!.affordable).toBe(false);
    expect(drift!.affordable).toBe(true);
  });

  it("travel home is always free, both kinds", () => {
    const board = buildRouteBoard(state("great-station", 0));
    const home = board[0]!;
    expect(home.options.map((o) => o.cost)).toEqual([0, 0]);
    expect(home.options.every((o) => o.affordable)).toBe(true);
  });

  it("Eternity's world is not offered while the gate stands closed", () => {
    const board = buildRouteBoard(state("home", 25));
    // Job 16: the list now includes the locked People row — Eternity is
    // still not on it at all (its gate stays a discovery, not a menu item).
    expect(board.map((e) => e.world)).toEqual(["home", "great-station", "growing-place", "deep-past", "people", "quiet-archive", "scale"]);
    expect(board.find((e) => e.world === "eternity")).toBeUndefined();
  });

  it("Eternity's world is offered — same warp/drift options — once the gate stands open", () => {
    const board = buildRouteBoard({ ...state("home", 25), eternityReachable: true });
    const eternity = board.find((e) => e.world === "eternity")!;
    expect(eternity.name).toBe("Eternity's World");
    expect(eternity.options).toEqual([
      { kind: "warp", label: "Warp", cost: 11, affordable: true },
      { kind: "drift", label: "Drift", cost: 0, affordable: true },
    ]);
  });
});

describe("today's ordinances on the board (Society Slice B)", () => {
  it("prices a warp with the destination's decree and says why; a drift under the Free Berth Charter says it arrives sooner", () => {
    const base = warpCost("home", "great-station");
    const board = buildRouteBoard({ ...state("home", 100), ordinances: { "great-station": "open-hands", scale: "free-berth", "deep-past": "festival" } });
    const station = board.find((e) => e.world === "great-station")!;
    const warp = station.options.find((o) => o.kind === "warp")!;
    expect(warp.cost).toBe(base - 1);
    expect(warp.note).toMatch(/^Open Hands Day: Warps here cost 1 less fuel today\.$/);
    expect(station.options.find((o) => o.kind === "drift")!.note).toBeUndefined();
    const scale = board.find((e) => e.world === "scale")!;
    expect(scale.options.find((o) => o.kind === "drift")!.note).toMatch(/arrives sooner/);
    // A decree with no travel effect adds no note.
    expect(board.find((e) => e.world === "deep-past")!.options.every((o) => !o.note)).toBe(true);
    expect(routeLegCost("warp", "home", "great-station", { "great-station": "tightened-lanes" })).toBe(base + 1);
  });
});
