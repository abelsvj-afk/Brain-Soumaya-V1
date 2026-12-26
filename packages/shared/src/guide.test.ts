import { describe, expect, it } from "vitest";
import { GUIDE_CLUES, GUIDE_TOPICS, buildGuide, guideAsk, guideClue, guideReply, guideTopicsFor, type GuideFacts, type GuideLaneId } from "./guide.js";
import { STORY_BANNED } from "./story.js";
import { STORY_ENTRY_BY_ID } from "./storyCanon.js";
import { STORY_TRIGGERS } from "./storyTriggers.js";

const NEW: GuideFacts = {
  memories: 0, links: 0, reviewed: 0, reminders: 0, instructions: 0, telegram: false, journeys: 0, journeyLinks: 0, moneyEntries: 0, moneyGoals: 0,
  lenses: 0, relics: 0, currentWorld: "home", visited: [], peopleOpen: false, people: { withEnough: 0, shared: 0 }, finds: [], answeredToday: [], roads: [],
};
const ALL = ["great-station", "growing-place", "deep-past", "quiet-archive", "scale"];
const next = (id: GuideLaneId, over: Partial<GuideFacts> = {}) => buildGuide({ ...NEW, ...over }).lanes.find((l) => l.id === id)!.steps[0]?.id;

describe("What next? steps", () => {
  it("a new brain has a first step in every lane it can start", () => {
    expect([next("remember"), next("ask"), next("life"), next("worlds"), next("story")]).toEqual(["first-memory", "first-reminder", "first-journey", "first-trip", "first-find"]);
    expect(next("around")).toBeUndefined(); // nothing to look at yet; the lane still says something
  });

  it("meeting a step moves the lane on, to the end", () => {
    const walk = (id: GuideLaneId, changes: Partial<GuideFacts>[]) => {
      let f: Partial<GuideFacts> = {};
      return changes.map((c) => next(id, (f = { ...f, ...c })));
    };
    expect(walk("remember", [{ memories: 1 }, { links: 1 }, { reviewed: 1 }])).toEqual(["first-link", "first-recall", undefined]);
    expect(walk("ask", [{ reminders: 1 }, { instructions: 1 }, { telegram: true }])).toEqual(["first-role", "telegram", undefined]);
    expect(walk("life", [{ journeys: 1 }, { journeyLinks: 1 }, { moneyEntries: 1 }, { moneyGoals: 1 }])).toEqual(["journey-link", "first-money", "money-goal", undefined]);
    expect(walk("worlds", [{ visited: ["great-station"] }, { relics: 1 }, { peopleOpen: true }, { visited: ALL }])).toEqual(["first-relic", "people", "visit-growing-place", undefined]);
    expect(walk("story", [{ finds: ["sight.second-seam"] }])).toEqual([undefined]);
    expect(walk("around", [{ memories: 1 }, { lenses: 1 }])).toEqual(["first-lens", undefined]);
  });

  it("the People step states the rule with the brain's own numbers", () => {
    const s = buildGuide({ ...NEW, visited: ["scale"], relics: 1, people: { withEnough: 2, shared: 0 } }).lanes.find((l) => l.id === "worlds")!.steps[0]!;
    expect(s.how).toContain("3 people with 2 linked memories each (you have 2)");
    expect(s.how).toContain("(you have 0)");
  });

  it("shows the line a taken road waits at, and not a rested one", () => {
    const roads = [{ roadId: "road.door-closed", state: "taken" }, { roadId: "road.seventh-berth", state: "rested" }];
    expect(buildGuide({ ...NEW, roads }).roads).toEqual([{ title: "A Door Closed", line: "Find the store-room where the belongings of the Faded are kept." }]);
  });
});

describe("What next? clues", () => {
  it("each clue matches the trigger that would answer it, and says how", () => {
    for (const c of GUIDE_CLUES) {
      const t = STORY_TRIGGERS.find((x) => x.entryId === c.entryId);
      expect(t, c.entryId).toBeTruthy();
      expect([t!.world, t!.how], c.entryId).toEqual([c.world, c.how]);
      expect(c.bearing).toContain(c.how === "regard" ? "Regard" : "Listen");
      if (c.place) expect(c.bearing).toContain(c.place === "Planet" ? "planets" : c.place);
      else expect(t!.spot?.origin).toBe(true);
    }
  });

  it("prefers the world the ship is in, then one already seen, and never a world that is still closed", () => {
    expect(guideClue({ ...NEW, currentWorld: "scale" })!.world).toBe("scale");
    expect(guideClue({ ...NEW, visited: ["quiet-archive"] })!.world).toBe("quiet-archive");
    const rest = GUIDE_CLUES.filter((c) => c.world !== "people").map((c) => c.entryId);
    expect(guideClue({ ...NEW, finds: rest })).toBeNull();
    expect(guideClue({ ...NEW, finds: rest, peopleOpen: true })!.world).toBe("people");
    expect(guideClue({ ...NEW, finds: GUIDE_CLUES.map((c) => c.entryId), peopleOpen: true })).toBeNull();
  });

  it("leaves a world that has answered today for tomorrow, and says so", () => {
    const f = { ...NEW, currentWorld: "scale", visited: ["scale", "deep-past"], finds: ["sight.hung-star"], answeredToday: ["scale"] };
    const g = buildGuide(f);
    expect(g.clue!.world).toBe("deep-past");
    expect(g.hush).toContain("already answered you today");
    const spent = buildGuide({ ...f, currentWorld: "home", answeredToday: ALL });
    expect(spent.clue).toBeNull();
    expect(spent.hush).toContain("until tomorrow");
    expect(buildGuide(NEW).hush).toBeNull();
  });

  it("gives the hour only once a world has answered before (the first stillness there always is)", () => {
    expect(guideClue({ ...NEW, currentWorld: "scale" })!.bearing).not.toContain("surest time");
    expect(guideClue({ ...NEW, currentWorld: "scale", finds: ["sight.hung-star"] })!.bearing).toContain("between 9 in the morning and noon");
  });

  it("nothing names a hidden world, Eternity, or what a clue finds", () => {
    const hidden = /eternity|faded ward|road to the seam|the village|unmade hour|\bsiege\b|unlit hulls|long morning|folded letter/i;
    const full = { ...NEW, visited: ALL, peopleOpen: true, memories: 1 };
    const said = [JSON.stringify(buildGuide(NEW)), JSON.stringify(buildGuide(full)), JSON.stringify(GUIDE_TOPICS), ...GUIDE_CLUES.map((c) => `${c.whisper} ${c.bearing}`)];
    for (const s of said) {
      expect(s).not.toMatch(hidden);
      for (const re of STORY_BANNED) expect(s).not.toMatch(re);
    }
    for (const c of GUIDE_CLUES) expect(`${c.whisper} ${c.bearing}`.toLowerCase()).not.toContain(STORY_ENTRY_BY_ID.get(c.entryId)!.title.toLowerCase());
  });
});

describe("What next? questions", () => {
  it("finds the right answer for how people ask", () => {
    const top = (q: string) => guideTopicsFor(q)[0]?.id;
    expect(top("how do i open the people world")).toBe("people-world");
    expect(top("why are my stars dimming?")).toBe("dimming");
    expect(top("where do I add a bill")).toBe("money");
    expect(top("how do I get fuel")).toBe("fuel");
    expect(top("what are relics for")).toBe("relics");
    expect(top("zzz")).toBeUndefined();
  });

  it("notices a question about the app and leaves ordinary talk alone", () => {
    for (const q of ["what should I do next?", "I'm stuck in the story", "how do I travel?", "give me a clue", "what's next?"]) expect(guideAsk(q), q).not.toBeNull();
    for (const q of ["I had lunch with Mara", "how do I tell my sister I'm sorry", "I feel lost", "I'm stuck on my essay", "tell me about the bills I paid"]) expect(guideAsk(q), q).toBeNull();
  });

  it("says only the best answer in chat", () => {
    expect(guideAsk("how does the people world open?")!.topics.map((t) => t.id)).toEqual(["people-world"]);
    expect(guideAsk("what should I do next?")!.topics).toEqual([]);
  });

  it("answers what next with every lane and a clue, but not where to stand", () => {
    const g = buildGuide(NEW);
    const text = guideReply(g, guideAsk("what should I do next?")!);
    for (const l of g.lanes) expect(text).toContain(l.title);
    expect(text).toContain(g.clue!.whisper);
    expect(text).not.toContain(g.clue!.bearing);
  });
});
