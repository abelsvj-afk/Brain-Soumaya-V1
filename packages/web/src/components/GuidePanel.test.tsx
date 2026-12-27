// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { GuideFacts } from "@brain/shared";

const facts = vi.hoisted(() => ({ value: null as GuideFacts | null }));
vi.mock("../api/guide.js", () => ({ getGuideFacts: async () => facts.value }));
import GuidePanel from "./GuidePanel.js";

const NEW: GuideFacts = {
  memories: 0, links: 0, reviewed: 0, reminders: 0, instructions: 0, telegram: false, journeys: 0, journeyLinks: 0, moneyEntries: 0, moneyGoals: 0,
  lenses: 0, relics: 0, currentWorld: "home", visited: [], peopleOpen: false, people: { withEnough: 0, shared: 0 }, finds: [], answeredToday: [], roads: [],
};
afterEach(cleanup);
const lanes = () => screen.getAllByRole("region").map((r) => r.getAttribute("aria-label"));

describe("GuidePanel", () => {
  it("shows a next step and its button closes the guide and goes there", async () => {
    facts.value = NEW;
    const onClose = vi.fn();
    const onAction = vi.fn();
    render(<GuidePanel onClose={onClose} onAction={onAction} />);
    expect(await screen.findByText("Add your first memory")).toBeTruthy();
    expect(lanes()[0]).toBe("Remember");
    fireEvent.click(screen.getAllByRole("button", { name: "Add a memory" })[0]!);
    expect(onClose).toHaveBeenCalled();
    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ kind: "panel", value: "ingest" }));
  });

  it("in a world, leads with the story and the world, and only says where to stand when asked", async () => {
    facts.value = { ...NEW, currentWorld: "scale", visited: ["scale"] };
    render(<GuidePanel onClose={() => {}} onAction={() => {}} />);
    await screen.findByText(/Someone measured what was lost/);
    expect(lanes().slice(0, 2)).toEqual(["The story", "Worlds"]);
    expect(screen.queryByText(/Tap the space station/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tell me where to stand" }));
    expect(screen.getByText(/Tap the space station/)).toBeTruthy();
  });

  it("answers a typed question, and hands an unknown one to Soumaya", async () => {
    facts.value = NEW;
    const onAction = vi.fn();
    render(<GuidePanel onClose={() => {}} onAction={onAction} />);
    const box = screen.getByLabelText("Ask how something works");
    fireEvent.change(box, { target: { value: "open people world" } });
    expect(screen.getByText("How does the People world open?")).toBeTruthy();
    fireEvent.change(box, { target: { value: "zzz" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask Soumaya" }));
    expect(onAction).toHaveBeenCalledWith({ label: "Ask Soumaya", kind: "chat", value: "zzz" });
  });

  it("says so when it can't read where you are, and still helps", async () => {
    facts.value = null;
    render(<GuidePanel onClose={() => {}} onAction={() => {}} />);
    expect((await screen.findByRole("alert")).textContent).toContain("couldn't read");
    expect(screen.getByText("How do I travel?")).toBeTruthy();
  });
});
