import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";

const getSpaceId = vi.fn(() => "space1");
vi.mock("../api/client.js", () => ({ getSpaceId: () => getSpaceId() }));
const playSfx = vi.fn();
vi.mock("../graph/sfx.js", () => ({ playSfx: (...a: unknown[]) => playSfx(...a) }));
const pushToast = vi.fn();
vi.mock("./Toasts.js", () => ({ pushToast: (...a: unknown[]) => pushToast(...a) }));

import { HelpPanel } from "./HelpPanel.js";

beforeEach(() => {
  vi.resetAllMocks();
  getSpaceId.mockReturnValue("space1");
  localStorage.clear();
});
afterEach(() => cleanup());

function openPlayCategory() {
  render(<HelpPanel onClose={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: /Playing the game/ }));
}

describe("HelpPanel — 'Playing the game' category (Verb 1; widened by job 16)", () => {
  it("lists the play category with its title and description", () => {
    openPlayCategory();
    expect(screen.getByRole("heading", { level: 3, name: "🎮 Playing the game" })).toBeTruthy();
    expect(
      screen.getByText(
        "Soumaya is a second brain first and a game second. Here's what you can actually do inside the worlds — and what each one does to your real memories.",
      ),
    ).toBeTruthy();
  });

  it("shows a card for every built feature — and never claims the unbuilt Resurface verb", () => {
    openPlayCategory();
    expect(screen.getByText("Playing inside the worlds")).toBeTruthy();
    expect(screen.getByText("Tend a plot")).toBeTruthy();
    expect(screen.getByText("Travel and fuel")).toBeTruthy();
    expect(screen.getByText("Finding and holding relics")).toBeTruthy();
    expect(screen.getByText("The Station's board")).toBeTruthy();
    expect(screen.getByText("The Book")).toBeTruthy();
    expect(screen.getByText("Captains")).toBeTruthy();
    expect(screen.getByText("Fleet Defense")).toBeTruthy();
    // Job 16: "Resurface a memory in Deep Past" was promised by the old
    // overview but no such action exists in Deep Past — the claim is gone
    // from the whole section, card bodies included.
    expect(document.body.textContent ?? "").not.toContain("Resurface a memory in Deep Past");
    expect(screen.queryByText("The four verbs")).toBeNull();
  });

  it("the category Try-It opens Travel, not Journeys (job 16)", () => {
    const onAction = vi.fn();
    window.addEventListener("brain-toast-action", onAction);
    openPlayCategory();
    fireEvent.click(screen.getByText("🧳 Open Travel"));
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { kind: "travel", value: "great-station" } }),
    );
    window.removeEventListener("brain-toast-action", onAction);
  });

  it("the Tend card's Try-It travels to the Growing Place", () => {
    const onAction = vi.fn();
    window.addEventListener("brain-toast-action", onAction);
    openPlayCategory();
    fireEvent.click(screen.getByText("🌱 Travel to Growing Place"));
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { kind: "travel", value: "growing-place" } }),
    );
    window.removeEventListener("brain-toast-action", onAction);
  });
});
