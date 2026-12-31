import { describe, expect, it, vi, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor, within } from "@testing-library/react";
import { NEUTRAL_CURRENTS, societyDay } from "@brain/shared";

const setReflect = vi.fn(async () => ({ reflect: false, society: societyDay(null, "2026-10-30") }));
let reading: Record<string, unknown> = {};
vi.mock("../api/society.js", () => ({
  getSociety: vi.fn(async () => reading),
  setSocietyReflect: (...a: unknown[]) => (setReflect as unknown as (...x: unknown[]) => unknown)(...a),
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
});
