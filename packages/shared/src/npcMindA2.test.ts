import { describe, expect, it } from "vitest";
import { ACTIVITY_SLOT_MS } from "./societyLife.js";
import { happeningFor } from "./happenings.js";
import { NPC_CAST, NPC_NEVER_WORLDS } from "./npcs.js";
import { NPC_TALK } from "./npcDialogue.js";
import {
  MIND_MAX_HOPS,
  MIND_NAMES,
  MIND_NOTABLE_GAP_MS,
  MIND_TELL_WINDOW_MS,
  castMindOf,
  notableMeetingKeys,
  tellLine,
  whenPhrase,
  type MeetingFact,
} from "./npcMind.js";

const DAY = 24 * 60 * 60_000;
const T0 = Date.parse("2026-12-01T00:00:00Z");
const m = (atMs: number, a: string, b: string, form: "trade" | "discuss" = "discuss", world = "great-station"): MeetingFact => ({
  key: `meeting|${world}|${atMs}|${[a, b].sort().join("+")}`,
  atMs,
  world,
  placeId: null,
  actors: [a, b].sort() as [string, string],
  form,
});

/** The real derivation over a stretch of days, as the record would hold it with no downtime. */
function realRecord(days: number): MeetingFact[] {
  const worlds = [...new Set(NPC_CAST.flatMap((c) => [c.home, ...c.roams]).filter((w) => !NPC_NEVER_WORLDS.includes(w)))];
  const out: MeetingFact[] = [];
  for (let t = T0; t < T0 + days * DAY; t += ACTIVITY_SLOT_MS)
    for (const w of worlds) {
      const h = happeningFor(w, t);
      if (h) out.push({ key: h.key, atMs: h.slotStartMs, world: h.world, placeId: h.placeId, actors: h.actors, form: h.form });
    }
  return out;
}

describe("NPC mind A2 — notable meetings", () => {
  it("a pair is notable only after a full gap without meeting, and never in the record's first gap", () => {
    const early = m(T0 + DAY, "hesk", "wim");
    const start = m(T0, "pell", "tamsin");
    const again = m(T0 + 3 * DAY, "hesk", "wim");
    const later = m(T0 + 3 * DAY + MIND_NOTABLE_GAP_MS, "hesk", "wim");
    const n = notableMeetingKeys([later, again, early, start]);
    expect([...n]).toEqual([later.key]);
  });
});

describe("NPC mind A2 — what they hold", () => {
  const start = m(T0, "pell", "tamsin"); // anchors the record's start
  const seen = m(T0 + 8 * DAY, "hesk", "wim");
  const tell1 = m(T0 + 8 * DAY + 1000, "wim", "pell"); // wim tells pell
  const tell2 = m(T0 + 8 * DAY + 2000, "pell", "keeper"); // pell tells keeper (2nd hop)
  const tell3 = m(T0 + 8 * DAY + 3000, "keeper", "archivist"); // a third hop never happens
  // The tellers' pairs met before, inside the record's first gap, so only hesk+wim is notable.
  const before = [m(T0 + 5 * DAY, "wim", "pell"), m(T0 + 5 * DAY, "pell", "keeper"), m(T0 + 5 * DAY, "keeper", "archivist")];
  const rec = [tell3, tell2, start, tell1, seen, ...before];
  const now = T0 + 9 * DAY;

  it("the people there witnessed it; news goes two hops with its tellers named; never a third", () => {
    expect(castMindOf(rec, "hesk", now).witnessed.map((i) => i.fact.key)).toEqual([seen.key]);
    expect(castMindOf(rec, "pell", now).passedOn.map((i) => i.via)).toEqual([["wim"]]);
    expect(castMindOf(rec, "keeper", now).passedOn.map((i) => i.via)).toEqual([["wim", "pell"]]);
    expect(castMindOf(rec, "archivist", now).passedOn).toEqual([]);
    expect(MIND_MAX_HOPS).toBe(2);
  });

  it("forgets after the tell window, and knows nothing from after now", () => {
    expect(castMindOf(rec, "hesk", seen.atMs + MIND_TELL_WINDOW_MS).witnessed).toEqual([]);
    expect(castMindOf(rec, "pell", tell1.atMs - 1).passedOn).toEqual([]);
  });

  it("the same record gives the same lists, whatever order it was read in", () => {
    const facts = realRecord(16);
    const now16 = T0 + 16 * DAY;
    const shuffled = [...facts].reverse();
    for (const t of NPC_TALK) expect(castMindOf(shuffled, t.npc, now16)).toEqual(castMindOf(facts, t.npc, now16));
  });

  it("a gap in the record is a gap in what they know (downtime ruling)", () => {
    const without = rec.filter((f) => f !== tell1);
    expect(castMindOf(without, "pell", now).passedOn).toEqual([]);
    expect(castMindOf(without, "keeper", now).passedOn).toEqual([]);
  });
});

describe("NPC mind A2 — the words", () => {
  it("every line over a real fortnight is short, names real people and places, and has no digits", () => {
    const facts = realRecord(16);
    const now = T0 + 16 * DAY;
    let told = 0;
    for (const t of NPC_TALK) {
      const { witnessed, passedOn } = castMindOf(facts, t.npc, now);
      for (const item of [...witnessed, ...passedOn]) {
        const line = tellLine(t.npc, item, MIND_NAMES);
        told++;
        expect(line).not.toMatch(/\d/);
        expect(line).not.toMatch(/someone|somewhere|undefined|null/);
        expect(line.split(/\s+/).length).toBeLessThanOrEqual(24);
      }
    }
    expect(told).toBeGreaterThan(0);
  });

  it("lived, told and twice-told read differently", () => {
    const f = { ...m(T0, "hesk", "dockhand", "trade"), placeId: null };
    expect(tellLine("hesk", { fact: f, via: [] }, MIND_NAMES)).toBe("I ran into the dockhand at the Great Station. We traded.");
    expect(tellLine("wim", { fact: f, via: ["hesk"] }, MIND_NAMES)).toBe("Hesk told me about running into the dockhand at the Great Station.");
    expect(tellLine("pell", { fact: f, via: ["hesk", "keeper"] }, MIND_NAMES)).toBe(
      "Word came round, through the Keeper, that the dockhand and Hesk met at the Great Station.",
    );
    expect(tellLine("pell", { fact: m(T0, "hesk", "wim"), via: ["keeper"] }, MIND_NAMES)).toBe("The Keeper says Hesk and Wim Ostler met at the Great Station.");
  });

  it("says when in words, by the calendar", () => {
    const now = new Date(2026, 11, 10, 9, 0).getTime();
    expect(whenPhrase(new Date(2026, 11, 10, 1, 0).getTime(), now)).toBe("earlier today");
    expect(whenPhrase(new Date(2026, 11, 9, 23, 0).getTime(), now)).toBe("yesterday");
    expect(whenPhrase(new Date(2026, 11, 6, 12, 0).getTime(), now)).toBe("a few days back");
  });
});
