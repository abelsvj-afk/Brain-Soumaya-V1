import { describe, expect, it } from "vitest";
import type { ScoutTrip, ScoutView } from "@brain/shared";
import { scoutActivity, scoutNotice } from "./scoutWords.js";

const at = (h: number) => Date.UTC(2026, 0, 1, h);
const trip = {
  destinationName: "Scale", departedAt: new Date(at(0)).toISOString(), arrivesAt: new Date(at(2)).toISOString(),
  leavesAt: new Date(at(3)).toISOString(), homeAt: new Date(at(5)).toISOString(), turnedBack: false, endedAt: null,
} as ScoutTrip;
const view = { out: trip } as ScoutView;

describe("what she is doing now", () => {
  it("follows the phase, in the caption and in the notice", () => {
    expect([1, 2.5, 4, 6].map((h) => scoutActivity(view, at(h)))).toEqual(["Flying out", "Scouting", "Returning", null]);
    expect(scoutNotice(trip, at(4))).toBe("Her scout is returning from Scale, 1 h left.");
    expect(scoutNotice({ ...trip, turnedBack: true }, at(1))).toContain("returning");
  });
});
