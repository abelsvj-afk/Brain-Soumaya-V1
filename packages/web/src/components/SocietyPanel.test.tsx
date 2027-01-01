import { describe, expect, it, vi, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor, within } from "@testing-library/react";
import { NEUTRAL_CURRENTS, societyDay } from "@brain/shared";

const setReflect = vi.fn(async () => ({ reflect: false, society: societyDay(null, "2026-10-30") }));
let reading: Record<string, unknown> = {};
vi.mock("../api/society.js", () => ({
  getSociety: vi.fn(async () => reading),
  setSocietyReflect: (...a: unknown[]) => (setReflect as unknown as (...x: unknown[]) => unknown)(...a),
  petitionSociety: (...a: unknown[]) => (petitionSociety as unknown as (...x: unknown[]) => unknown)(...a),
}));
const petitionSociety = vi.fn(async (world: string, faction: string) => ({
  reading: { ...reading, petitions: { today: { dayKey: "2026-10-30", world, faction, at: "" }, inForce: null, canBack: ["ledger"] } },
}));
vi.mock("../api/story.js", () => ({ getStoryBook: vi.fn(async () => ({ finds: [{ entryId: "sight.aldous-at-rest", foundAt: "", source: "", lastRecalledAt: null }], links: [], notes: [] })) }));
vi.mock("../api/http.js", async (orig) => ({ ...(await orig<typeof import("../api/http.js")>()), getSpaceId: () => "s1" }));

import SocietyPanel from "./SocietyPanel.js";

beforeEach(() => {
  localStorage.clear();
  reading = { reflect: true, society: societyDay({ ...NEUTRAL_CURRENTS, reverence: 0.9, giving: 0.8 }, "2026-10-30"), trend: {}, reached: ["great-station"], currentWorld: "home" };
});
afterEach(cleanup);

describe("SocietyPanel (society upgrade §3)", () => {
  it("opens on Today: a headline, the currents in words, and that it is a mirror", async () => {
    render(<SocietyPanel onClose={() => {}} />);
    expect(screen.getByText(/mirror, not a verdict/i)).toBeTruthy();
    await waitFor(() => expect(screen.getAllByText("strong").length).toBeGreaterThan(0));
    expect(screen.getByText(/Your galaxy has carried reverence and giving lately/)).toBeTruthy();
    expect(screen.getAllByText(/^(strong|present|faint|quiet)$/).length).toBe(7);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Today", "Factions", "Worlds", "People"]);
  });

  it("ranks the factions instead of the stuck 'Standing low', and a faction's page opens its history as the Book does", async () => {
    render(<SocietyPanel onClose={() => {}} />);
    await waitFor(() => expect(screen.getAllByText("strong").length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole("tab", { name: "Factions" }));
    expect(screen.getByText("leads")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Standing (low|middling|high)/);
    fireEvent.click(screen.getByRole("button", { name: /The Choir: .*Open its page/ }));
    await waitFor(() => expect(screen.getByText(/sang him into silence/)).toBeTruthy());
    expect(screen.getByText(/There is more to The Choir/)).toBeTruthy();
    expect(screen.queryByText(/Ysmerel/)).toBeNull(); // unmet people are shapes, never names
    expect(screen.getAllByText("Someone you haven't met").length).toBeGreaterThan(0);
  });

  it("lists only reached worlds and plans a trip on tap", async () => {
    const onTravel = vi.fn();
    render(<SocietyPanel onClose={() => {}} onTravel={onTravel} />);
    await waitFor(() => expect(screen.getAllByText("strong").length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole("tab", { name: "Worlds" }));
    const page = screen.getByRole("tabpanel");
    expect(within(page).getByText("The Great Station")).toBeTruthy();
    expect(within(page).queryByText(/Folded Letter|Unmade Hour/)).toBeNull();
    fireEvent.click(within(page).getByRole("button", { name: /The Great Station: plan a trip/ }));
    expect(onTravel).toHaveBeenCalledWith("great-station");
  });

  it("shows faction ground as marks beside words, on the card and the faction's page (step 3 §4)", async () => {
    reading = {
      ...reading,
      ground: [
        { faction: "choir", times: 0, thisWeek: 0, lastAt: null },
        { faction: "open-hand", times: 3, thisWeek: 1, lastAt: "2026-10-30T10:00:00.000Z" },
        { faction: "ledger", times: 0, thisWeek: 0, lastAt: null },
        { faction: "undertow", times: 0, thisWeek: 0, lastAt: null },
        { faction: "wardens", times: 0, thisWeek: 0, lastAt: null },
      ],
    };
    render(<SocietyPanel onClose={() => {}} />);
    await waitFor(() => expect(screen.getAllByText("strong").length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole("tab", { name: "Factions" }));
    expect(screen.getByText("You've stood with the Open Hand 3 times.")).toBeTruthy();
    expect(screen.queryByText(/You've stood with the Choir/)).toBeNull(); // nothing on a card with no ground
    fireEvent.click(screen.getByRole("button", { name: /The Open Hand: .*You've stood with the Open Hand 3 times\. Open its page/ }));
    await waitFor(() => expect(document.querySelectorAll(".society-ground-stone").length).toBe(3));
    expect(screen.getByText(/This week: once\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "‹ All factions" }));
    fireEvent.click(screen.getByRole("button", { name: /The Choir: .*Open its page/ }));
    await waitFor(() => expect(screen.getByText("You haven't stood with the Choir yet.")).toBeTruthy());
  });

  it("shows the Station's market for today under the Station, arrow and words", async () => {
    reading = { ...reading, market: { world: "great-station", lines: [{ mark: "▲", text: "The Choir stands high: the Archive Broker pays more for data and circuit today." }] } };
    render(<SocietyPanel onClose={() => {}} onTravel={() => {}} />);
    await waitFor(() => expect(screen.getAllByText("strong").length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole("tab", { name: "Worlds" }));
    const list = screen.getByRole("list", { name: "The Station's market today" });
    expect(within(list).getByText(/Archive Broker pays more/)).toBeTruthy();
    expect(within(list).getByText("▲")).toBeTruthy();
  });

  it("names people only once met", async () => {
    localStorage.setItem("npc.met.s1", JSON.stringify({ wayfarer: { count: 2, firstAt: 1, lastAt: 1 } }));
    render(<SocietyPanel onClose={() => {}} />);
    await waitFor(() => expect(screen.getAllByText("strong").length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole("tab", { name: "People" }));
    expect(screen.getByText("Calend")).toBeTruthy();
    expect(screen.queryByText("Hesk")).toBeNull();
  });

  it("offers Soumaya only when weight is rising this week, and never labels the person", async () => {
    const onTalk = vi.fn();
    reading = { ...reading, trend: { weight: "rising" } };
    render(<SocietyPanel onClose={() => {}} onTalkToHer={onTalk} />);
    fireEvent.click(await screen.findByRole("button", { name: "Talk it through with Soumaya" }));
    expect(onTalk).toHaveBeenCalled();
    expect(screen.getByText("Weight has been rising this week.")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/good person|bad person|your score|morality|sinner/i);
  });

  it("closes, and the switch turns the reflection off through the server", async () => {
    const onClose = vi.fn();
    render(<SocietyPanel onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("checkbox"));
    await waitFor(() => expect(setReflect).toHaveBeenCalledWith(false));
  });

  describe("petitions (Slice C)", () => {
    it("says how to earn a petition when no faction's people are met", async () => {
      reading = { ...reading, petitions: { today: null, inForce: null, canBack: [] } };
      render(<SocietyPanel onClose={() => {}} />);
      await waitFor(() => expect(screen.getAllByText("strong").length).toBeGreaterThan(0));
      fireEvent.click(screen.getByRole("tab", { name: "Worlds" }));
      expect(screen.getByText(/Once you have met someone of a faction/)).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Back a faction here tomorrow" })).toBeNull();
    });

    it("backs a met faction in a reached world: pick, confirm, then the mark settles", async () => {
      reading = { ...reading, petitions: { today: null, inForce: null, canBack: ["ledger"] } };
      petitionSociety.mockClear();
      render(<SocietyPanel onClose={() => {}} />);
      await waitFor(() => expect(screen.getAllByText("strong").length).toBeGreaterThan(0));
      fireEvent.click(screen.getByRole("tab", { name: "Worlds" }));
      fireEvent.click(screen.getByRole("button", { name: "Back a faction here tomorrow" }));
      fireEvent.click(screen.getByRole("button", { name: /The Ledger/ }));
      expect(screen.getByText(/Back The Ledger in The Great Station tomorrow\? They will ask its governors for/)).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      await waitFor(() => expect(screen.getByText(/You backed The Ledger here for tomorrow/)).toBeTruthy());
      expect(petitionSociety).toHaveBeenCalledWith("great-station", "ledger");
      expect(document.querySelector(".society-backed-mark.is-settling")).toBeTruthy();
    });

    it("tells you yesterday's answer honestly: granted or not", async () => {
      const yesterday = { dayKey: "2026-10-29", world: "great-station", faction: "ledger", at: "" };
      reading = { ...reading, society: { ...(reading.society as object), ordinances: { "great-station": "market-day" } }, petitions: { today: null, inForce: yesterday, canBack: ["ledger"] } };
      render(<SocietyPanel onClose={() => {}} />);
      await waitFor(() => expect(screen.getAllByText("strong").length).toBeGreaterThan(0));
      fireEvent.click(screen.getByRole("tab", { name: "Worlds" }));
      expect(screen.getByText(/Market Day is the governors' answer/)).toBeTruthy();
      cleanup();
      reading = { ...reading, society: { ...(reading.society as object), ordinances: { "great-station": "quiet-watch" } } };
      render(<SocietyPanel onClose={() => {}} />);
      await waitFor(() => expect(screen.getAllByText("strong").length).toBeGreaterThan(0));
      fireEvent.click(screen.getByRole("tab", { name: "Worlds" }));
      expect(screen.getByText(/kept to their own plans today/)).toBeTruthy();
    });
  });
});
