import { describe, expect, it } from "vitest";
import type { StationVisitorView } from "@brain/shared";
import { visitorWords } from "./useStationVisitors.js";

const v = (state: StationVisitorView["state"], extra: Partial<StationVisitorView> = {}): StationVisitorView => ({
  id: 1, visitor: "joss", name: "Joss", title: "the gardener", faction: "open-hand", factionName: "The Open Hand", state,
  clearedAt: new Date(Date.parse("2027-01-01T12:00:00Z") + 3 * 3_600_000).toISOString(), memory: { id: 2, label: "Spring" },
  gentle: false, metBefore: false, cool: false, favour: "warm", words: null, ...extra,
});

describe("visitorWords", () => {
  it("nobody → nothing", () => expect(visitorWords([])).toBeNull());
  it("booking names only the faction, never the person, with the hours left", () => {
    const w = visitorWords([v("booking")], Date.parse("2027-01-01T12:00:00Z"))!;
    expect(w.title).not.toContain("Joss");
    expect(w.sub).toContain("The Open Hand");
    expect(w.sub).toContain("3 hours");
  });
  it("waiting names who and where, and puts the waiting first", () => {
    const w = visitorWords([v("booking"), v("waiting")])!;
    expect(w.title).toContain("Joss, the gardener");
    expect(w.title).toContain("Spring");
  });
});
