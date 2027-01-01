import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { NPC_TALK_BY_ID } from "@brain/shared";
import NpcTalk from "./NpcTalk.js";
import * as api from "../api/story.js";
import * as narration from "../lib/narration.js";
import * as npcApi from "../api/npcs.js";

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [], links: [], notes: [] });
  vi.spyOn(api, "getStoryRoads").mockResolvedValue([]);
  vi.spyOn(npcApi, "getNpcMind").mockResolvedValue(null);
});
afterEach(cleanup);

describe("Talking to a person", () => {
  it("opens with who they are, and offers the plain questions and nothing gated", () => {
    const { container } = render(<NpcTalk npc="wayfarer" world="great-station" meetings={1} onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: /Talking with Calend/ })).toBeTruthy();
    expect(screen.getByText("Who are you?")).toBeTruthy();
    expect(screen.getByText("What is this place to you?")).toBeTruthy();
    expect(screen.getByText("Is there something I should look for?")).toBeTruthy();
    expect(container.textContent ?? "").not.toMatch(/\d/);
  });

  it("opens a thread one step at a time: you hear a step, then the next is offered (and it is remembered)", () => {
    render(<NpcTalk npc="wayfarer" world="great-station" meetings={4} onClose={() => {}} />);
    expect(screen.queryByText("What do you keep looking at?")).toBeNull(); // step two waits for step one
    fireEvent.click(screen.getByText("Where are you always going?"));
    expect(screen.getByText(/arrived somewhere before you had/)).toBeTruthy();
    expect(screen.getByText("What do you keep looking at?")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(`npc.heard.local.wayfarer`) ?? "[]")).toContain("calend.arrived");
  });

  it("at a Festival of the Hours the Choir's people tell a little more: their thread opens a meeting sooner, and the panel says why", () => {
    localStorage.setItem("npc.heard.local.cantor", JSON.stringify(["ysmerel.torn"]));
    render(<NpcTalk npc="cantor" world="quiet-archive" meetings={2} onClose={() => {}} />);
    expect(screen.queryByText("Why does the Choir pause?")).toBeNull();
    cleanup();
    render(<NpcTalk npc="cantor" world="quiet-archive" meetings={2} ordinance="festival" onClose={() => {}} startMinimized={false} />);
    expect(screen.getByText("Why does the Choir pause?")).toBeTruthy();
    expect(screen.getByText(/Festival of the Hours: The Choir's people here tell you a little more/)).toBeTruthy();
  });

  it("a festival does nothing for a person outside the Choir", () => {
    render(<NpcTalk npc="broker" world="great-station" meetings={1} ordinance="festival" onClose={() => {}} />);
    expect(screen.queryByText("Is any debt strange?")).toBeNull();
    expect(screen.queryByText(/Festival of the Hours/)).toBeNull();
  });

  it("a petition in force here is mentioned by the backed faction's people, honestly (Slice C)", () => {
    render(<NpcTalk npc="broker" world="great-station" meetings={1} ordinance="market-day" petitioned="ledger" onClose={() => {}} />);
    expect(screen.getByText(/They say you asked the Ledger to speak for you here\. Market Day is the answer\./)).toBeTruthy();
    cleanup();
    render(<NpcTalk npc="broker" world="great-station" meetings={1} ordinance="quiet-watch" petitioned="ledger" onClose={() => {}} />);
    expect(screen.getByText(/The governors kept to their own plans today/)).toBeTruthy();
    cleanup();
    render(<NpcTalk npc="cantor" world="great-station" meetings={1} ordinance="market-day" petitioned="ledger" onClose={() => {}} />);
    expect(screen.queryByText(/They say you asked/)).toBeNull(); // the Choir is neither the backed faction nor the Station's governor: says nothing
  });

  it("a person met only once cannot yet be asked the deeper steps", () => {
    render(<NpcTalk npc="broker" world="great-station" meetings={1} onClose={() => {}} />);
    expect(screen.getByText("What is in the Book?")).toBeTruthy();
    expect(screen.queryByText("Is any debt strange?")).toBeNull();
  });

  it("'something to look for' points toward what is not yet found, in their words — and says so kindly when everything is found", async () => {
    render(<NpcTalk npc="surveyor" world="scale" meetings={1} onClose={() => {}} />);
    fireEvent.click(screen.getByText("Is there something I should look for?"));
    expect(screen.getByText(/star there that does not belong to any chart/)).toBeTruthy();
    cleanup();
    vi.spyOn(api, "getStoryBook").mockResolvedValue({
      finds: ["sight.hung-star", "obj.measurers-cord"].map((entryId) => ({ entryId, foundAt: new Date().toISOString(), source: "regard", lastRecalledAt: null, recallCount: 0 })),
      links: [],
      notes: [],
    });
    render(<NpcTalk npc="surveyor" world="scale" meetings={1} onClose={() => {}} />);
    await waitFor(() => {
      fireEvent.click(screen.getByText("Is there something I should look for?"));
      expect(screen.getByText(/Then it is not only me/)).toBeTruthy();
    });
  });

  it("says goodbye in their own words, then closes; Escape closes at once", () => {
    const onClose = vi.fn();
    render(<NpcTalk npc="keeper" world="growing-place" meetings={2} onClose={onClose} />);
    fireEvent.click(screen.getByText("Goodbye"));
    expect(screen.getByText(/Go slowly/)).toBeTruthy();
    fireEvent.click(screen.getByText("Close"));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("nobody who cannot be talked to gets a panel (Eternity cannot be asked)", () => {
    const { container } = render(<NpcTalk npc="eternity" world="eternity" meetings={1} onClose={() => {}} />);
    expect(container.querySelector(".npc-talk")).toBeNull();
  });
});

describe("Side roads from a person", () => {
  it("offers a road, takes it, and says where it waits in words — never a count", async () => {
    vi.spyOn(api, "getStoryRoads").mockResolvedValue([]);
    const put = vi.spyOn(api, "putStoryRoad").mockResolvedValue({ road: { roadId: "road.open-alcove", state: "taken", updatedAt: "" } });
    const { container } = render(<NpcTalk npc="archivist" world="quiet-archive" meetings={1} onClose={() => {}} />);
    fireEvent.click(screen.getByText("Is there something I can do for you?"));
    expect(screen.getByText(/Do not fill the alcove/)).toBeTruthy();
    fireEvent.click(screen.getByText("I will"));
    await waitFor(() => expect(put).toHaveBeenCalledWith("road.open-alcove", "taken"));
    expect(container.textContent ?? "").not.toMatch(/\d/);
  });

  it("a road whose finds are all in the Book is recorded finished once and gives its gift", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({
      finds: ["sight.open-alcove", "sight.aldous-at-rest"].map((entryId) => ({ entryId, foundAt: "", source: "regard", lastRecalledAt: null, recallCount: 0 })),
      links: [],
      notes: [],
    });
    vi.spyOn(api, "getStoryRoads").mockResolvedValue([{ roadId: "road.open-alcove", state: "taken", updatedAt: "" }]);
    const put = vi.spyOn(api, "putStoryRoad").mockResolvedValue({ road: { roadId: "road.open-alcove", state: "done", updatedAt: "" } });
    render(<NpcTalk npc="archivist" world="quiet-archive" meetings={1} onClose={() => {}} />);
    await waitFor(() => expect(screen.getByText("Is there something I can do for you?")).toBeTruthy());
    await new Promise((r) => setTimeout(r, 30)); // let the Book and roads load
    fireEvent.click(screen.getByText("Is there something I can do for you?"));
    expect(screen.getByText(/thanks you for leaving it open/i)).toBeTruthy();
    await waitFor(() => expect(put).toHaveBeenCalledWith("road.open-alcove", "done"));
  });
});

describe("Rumours from a person", () => {
  it("are offered only after a few meetings, and say a silence without explaining it", () => {
    const { unmount } = render(<NpcTalk npc="cantor" world="quiet-archive" meetings={1} onClose={() => {}} />);
    expect(screen.queryByText("Heard anything lately?")).toBeNull();
    unmount();
    const { container } = render(<NpcTalk npc="cantor" world="quiet-archive" meetings={3} onClose={() => {}} />);
    fireEvent.click(screen.getByText("Heard anything lately?"));
    expect(screen.getByText(/count six hours and then six again/)).toBeTruthy();
    expect(container.textContent ?? "").not.toMatch(/\d/);
  });
});

describe("A tapped line is the ask — it speaks unless the mode is Never", () => {
  beforeEach(() => {
    vi.spyOn(narration, "playNarration").mockResolvedValue("voice");
  });
  const who = NPC_TALK_BY_ID.get("wayfarer")!.who;
  it("speaks a tapped line in 'when I ask' mode", () => {
    localStorage.setItem("soumaya.story.narration", "ask");
    render(<NpcTalk npc="wayfarer" world="great-station" meetings={1} onClose={() => {}} />);
    fireEvent.click(screen.getByText("Who are you?"));
    expect(narration.playNarration).toHaveBeenCalledTimes(1);
    expect(narration.playNarration).toHaveBeenCalledWith({
      entryId: "who",
      register: "plain",
      text: who,
      say: { npc: "wayfarer", key: "who" },
    });
  });
  it("speaks a tapped line in 'whenever I find something' mode", () => {
    localStorage.setItem("soumaya.story.narration", "on");
    render(<NpcTalk npc="wayfarer" world="great-station" meetings={1} onClose={() => {}} />);
    fireEvent.click(screen.getByText("Who are you?"));
    expect(narration.playNarration).toHaveBeenCalledTimes(1);
  });
  it("stays silent in 'never' mode but still shows the words", () => {
    localStorage.setItem("soumaya.story.narration", "off");
    render(<NpcTalk npc="wayfarer" world="great-station" meetings={1} onClose={() => {}} />);
    fireEvent.click(screen.getByText("Who are you?"));
    expect(screen.getByText(`“${who}”`)).toBeTruthy();
    expect(narration.playNarration).not.toHaveBeenCalled();
  });
});

describe("the minimized talk panel (Item 3)", () => {
  it("opens minimized with the header and the spoken line only — no choices covering the world", () => {
    const { container } = render(<NpcTalk npc="wayfarer" world="great-station" meetings={1} onClose={() => {}} startMinimized />);
    const panel = container.querySelector(".npc-talk");
    expect(panel?.classList.contains("npc-talk-min")).toBe(true);
    expect(screen.getByRole("dialog", { name: /Talking with Calend/ })).toBeTruthy();
    expect(container.querySelector(".npc-talk-say")?.textContent?.length).toBeGreaterThan(10); // the current spoken line stays visible
    expect(screen.queryByText("Who are you?")).toBeNull();
    expect(screen.getByText("Expand")).toBeTruthy();
    expect(screen.getByText("Close")).toBeTruthy();
  });

  it("Expand restores the choices; Minimize hides them again; Escape closes from either state", () => {
    const onClose = vi.fn();
    render(<NpcTalk npc="wayfarer" world="great-station" meetings={1} onClose={onClose} startMinimized />);
    fireEvent.click(screen.getByText("Expand"));
    expect(screen.getByText("Who are you?")).toBeTruthy();
    expect(screen.queryByText("Expand")).toBeNull();
    fireEvent.click(screen.getByText("Minimize"));
    expect(screen.queryByText("Who are you?")).toBeNull();
    expect(screen.getByText("Expand")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("narration still speaks a tapped line after expanding from minimized", () => {
    vi.spyOn(narration, "playNarration").mockResolvedValue("voice");
    localStorage.setItem("soumaya.story.narration", "ask");
    render(<NpcTalk npc="wayfarer" world="great-station" meetings={1} onClose={() => {}} startMinimized />);
    fireEvent.click(screen.getByText("Expand"));
    fireEvent.click(screen.getByText("Who are you?"));
    expect(narration.playNarration).toHaveBeenCalledTimes(1);
  });

  it("opens expanded by default when Talk starts on the spot (no startMinimized)", () => {
    render(<NpcTalk npc="wayfarer" world="great-station" meetings={1} onClose={() => {}} />);
    expect(screen.getByText("Who are you?")).toBeTruthy();
    expect(screen.getByText("Minimize")).toBeTruthy();
  });
});

describe("What they learn about you (npc-mind spec)", () => {
  it("records a meeting only after ten visible seconds, once, and asks by step id only", () => {
    vi.useFakeTimers();
    const seen = vi.spyOn(npcApi, "reportNpcSeen").mockImplementation(() => {});
    try {
      render(<NpcTalk npc="wayfarer" world="great-station" meetings={4} onClose={() => {}} />);
      vi.advanceTimersByTime(9_000);
      expect(seen).not.toHaveBeenCalledWith("wayfarer", { kind: "met" });
      vi.advanceTimersByTime(2_000);
      vi.advanceTimersByTime(30_000);
      expect(seen.mock.calls.filter((c) => c[1].kind === "met")).toHaveLength(1);
      fireEvent.click(screen.getByText("Where are you always going?"));
      expect(seen).toHaveBeenCalledWith("wayfarer", { kind: "asked", key: "calend.arrived" });
      fireEvent.click(screen.getByText("Is there something I should look for?"));
      expect(seen).toHaveBeenCalledWith("wayfarer", { kind: "asked", key: "look-for" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("a long hidden stretch is not counted on the first tick back", () => {
    vi.useFakeTimers();
    const seen = vi.spyOn(npcApi, "reportNpcSeen").mockImplementation(() => {});
    let state: DocumentVisibilityState = "visible";
    const vis = vi.spyOn(document, "visibilityState", "get").mockImplementation(() => state);
    try {
      render(<NpcTalk npc="wayfarer" world="great-station" meetings={1} onClose={() => {}} />);
      vi.advanceTimersByTime(3_000);
      state = "hidden";
      document.dispatchEvent(new Event("visibilitychange"));
      // A paused interval: the clock jumps a minute with no tick in between, then the page comes back.
      vi.setSystemTime(Date.now() + 60_000);
      state = "visible";
      document.dispatchEvent(new Event("visibilitychange"));
      vi.advanceTimersByTime(3_000);
      expect(seen).not.toHaveBeenCalled();
      vi.advanceTimersByTime(6_000);
      expect(seen).toHaveBeenCalledWith("wayfarer", { kind: "met" });
    } finally {
      vis.mockRestore();
      vi.useRealTimers();
    }
  });

  it("a hidden page never counts as a meeting", () => {
    vi.useFakeTimers();
    const seen = vi.spyOn(npcApi, "reportNpcSeen").mockImplementation(() => {});
    const vis = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    try {
      render(<NpcTalk npc="wayfarer" world="great-station" meetings={1} onClose={() => {}} />);
      vi.advanceTimersByTime(60_000);
      expect(seen).not.toHaveBeenCalled();
    } finally {
      vis.mockRestore();
      vi.useRealTimers();
    }
  });

  describe("what they've seen and heard (npc-mind A2)", () => {
    const now = Date.now();
    const mind = (over: Partial<import("@brain/shared").NpcMindView> = {}): import("@brain/shared").NpcMindView => ({
      npcId: "hesk",
      kind: "cast",
      intention: null,
      witnessed: [{ text: "I ran into Wim Ostler at the Ring. We talked a while.", at: new Date(now - 60_000).toISOString(), via: [] }],
      passedOn: [{ text: "Pell says Tamsin and the Sower met at the Field.", at: new Date(now - 120_000).toISOString(), via: ["pell"] }],
      knowsYou: [],
      eventsAvailable: true,
      ...over,
    });

    it("tells one thing per ask, newest first, in words, then says there's nothing new", async () => {
      vi.spyOn(npcApi, "getNpcMind").mockResolvedValue(mind());
      const { container } = render(<NpcTalk npc="hesk" world="great-station" meetings={3} onClose={() => {}} />);
      const ask = await screen.findByText("Seen anything lately?");
      fireEvent.click(ask);
      expect(screen.getByText(/I ran into Wim Ostler at the Ring\. We talked a while\. That was earlier today\./)).toBeTruthy();
      fireEvent.click(screen.getByText("Seen anything lately?"));
      expect(screen.getByText(/Pell says Tamsin and the Sower met at the Field\./)).toBeTruthy();
      fireEvent.click(screen.getByText("Seen anything lately?"));
      expect(screen.getByText(/Nothing new since we spoke\./)).toBeTruthy();
      expect(container.textContent ?? "").not.toMatch(/\d/);
    });

    it("offers no such choice when they know nothing, or when the server can't be reached", async () => {
      const spy = vi.spyOn(npcApi, "getNpcMind").mockResolvedValue(mind({ witnessed: [], passedOn: [] }));
      render(<NpcTalk npc="hesk" world="great-station" meetings={3} onClose={() => {}} />);
      await waitFor(() => expect(spy).toHaveBeenCalled());
      expect(screen.queryByText("Seen anything lately?")).toBeNull();
      cleanup();
      vi.spyOn(npcApi, "getNpcMind").mockResolvedValue(null);
      render(<NpcTalk npc="hesk" world="great-station" meetings={3} onClose={() => {}} />);
      await waitFor(() => expect(screen.getByText("Who are you?")).toBeTruthy());
      expect(screen.queryByText("Seen anything lately?")).toBeNull();
    });

    it("greets you as known when the server remembers an earlier day and this device doesn't", async () => {
      const returning = NPC_TALK_BY_ID.get("hesk")!.returning[0];
      vi.spyOn(npcApi, "getNpcMind").mockResolvedValue(mind({ knowsYou: [{ kind: "met", key: "2026-01-01", createdAt: "2026-01-01T09:00:00Z" }] }));
      render(<NpcTalk npc="hesk" world="great-station" meetings={1} onClose={() => {}} />);
      expect(await screen.findByText(`“${returning}”`)).toBeTruthy();
      cleanup();
      // A second earlier day known: the next line in the rotation.
      vi.spyOn(npcApi, "getNpcMind").mockResolvedValue(
        mind({ knowsYou: ["2026-01-01", "2026-01-02"].map((key) => ({ kind: "met" as const, key, createdAt: `${key}T09:00:00Z` })) }),
      );
      render(<NpcTalk npc="hesk" world="great-station" meetings={1} onClose={() => {}} />);
      expect(await screen.findByText(`“${NPC_TALK_BY_ID.get("hesk")!.returning[1]}”`)).toBeTruthy();
    });

    it("keeps the first-meeting introduction when only today is known, and never interrupts a choice already made", async () => {
      const intro = (await import("@brain/shared")).castMember("hesk")!.intro;
      const today = new Date().toISOString().slice(0, 10);
      const spy = vi.spyOn(npcApi, "getNpcMind").mockResolvedValue(mind({ knowsYou: [{ kind: "met", key: today, createdAt: new Date().toISOString() }] }));
      render(<NpcTalk npc="hesk" world="great-station" meetings={1} onClose={() => {}} />);
      await waitFor(() => expect(spy).toHaveBeenCalled());
      expect(screen.getByText(`“${intro}”`)).toBeTruthy();
      cleanup();
      let release: (v: import("@brain/shared").NpcMindView) => void = () => {};
      vi.spyOn(npcApi, "getNpcMind").mockReturnValue(new Promise((r) => (release = r)));
      render(<NpcTalk npc="hesk" world="great-station" meetings={1} onClose={() => {}} />);
      fireEvent.click(screen.getByText("What do you do?"));
      const job = NPC_TALK_BY_ID.get("hesk")!.job;
      release(mind({ knowsYou: [{ kind: "met", key: "2026-01-01", createdAt: "2026-01-01T09:00:00Z" }] }));
      await waitFor(() => expect(screen.getByText(`“${job}”`)).toBeTruthy());
      expect(screen.queryByText(`“${NPC_TALK_BY_ID.get("hesk")!.returning[0]}”`)).toBeNull();
    });
  });
});
