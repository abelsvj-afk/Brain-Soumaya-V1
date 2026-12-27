import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";
import type { GraphData, GraphNode, Journey } from "@brain/shared";

/**
 * DATA-11 regression: a debounced slider save pending when the panel
 * unmounts must be FLUSHED, not discarded by the unmount clearTimeout.
 * Both tests fail on the pre-fix code (the save never fires).
 */

// ---- NodeInspector mocks (mirrors NodeInspector.smoke.test.tsx) ----
const setImportance = vi.fn();
vi.mock("../api/client.js", () => ({
  deleteNode: vi.fn(),
  archiveNode: vi.fn(),
  setImportance: (...a: unknown[]) => setImportance(...a),
  synthesizeNode: vi.fn(),
  answerResearch: vi.fn(),
  requestMaintenance: vi.fn(),
  ingestText: vi.fn(),
  updateNodeDetails: vi.fn(),
  getNeighbors: vi.fn(async () => ({ nodes: [], links: [] })),
}));
const playSfx = vi.fn();
vi.mock("../graph/sfx.js", () => ({ playSfx: (...a: unknown[]) => playSfx(...a) }));
const pushToast = vi.fn();
vi.mock("./Toasts.js", () => ({ pushToast: (...a: unknown[]) => pushToast(...a) }));
vi.mock("./MarkdownView.js", () => ({ MarkdownView: () => null }));
vi.mock("./Chronicle.js", () => ({ Chronicle: () => null }));
vi.mock("./MemoryAttachments.js", () => ({ MemoryAttachments: () => null }));
vi.mock("./JourneyChips.js", () => ({ JourneyChips: () => null }));

// ---- JourneysPanel mocks (mirrors JourneysPanel.smoke.test.tsx) ----
const getJourneys = vi.fn();
const getJourney = vi.fn();
const patchJourney = vi.fn();
const journeyLinks = vi.fn();
vi.mock("../api/journeys.js", () => ({
  getJourneys: (...a: unknown[]) => getJourneys(...a),
  getJourney: (...a: unknown[]) => getJourney(...a),
  createJourney: vi.fn(),
  patchJourney: (...a: unknown[]) => patchJourney(...a),
  deleteJourney: vi.fn(),
  journeyLinks: (...a: unknown[]) => journeyLinks(...a),
  linkToJourney: vi.fn(),
  unlinkFromJourney: vi.fn(),
  journeysFor: vi.fn(),
  suggestJourneys: vi.fn(),
}));
vi.mock("../api/finance.js", () => ({
  listIncome: vi.fn().mockResolvedValue(null),
  listExpense: vi.fn().mockResolvedValue(null),
  listBills: vi.fn().mockResolvedValue(null),
  getWealthSummary: vi.fn().mockResolvedValue(null),
}));

import { NodeInspector } from "./NodeInspector.js";
import { JourneysPanel } from "./JourneysPanel.js";

function node(over: Partial<GraphNode>): GraphNode {
  return {
    id: 1, label: "A memory", type: "concept", content: "", kind: "memory",
    celestial: "moon", createdAt: "2026-01-01 00:00:00", importance: 0.4, ...over,
  } as GraphNode;
}
function graph(nodes: GraphNode[]): GraphData {
  return { nodes, links: [] } as unknown as GraphData;
}
function journey(over: Partial<Journey>): Journey {
  return { id: 1, title: "Recover Financially", icon: "💵", status: "active", progress: 0.3, linkCount: 0, ...over } as Journey;
}

beforeEach(() => {
  vi.resetAllMocks();
  setImportance.mockResolvedValue(undefined);
  journeyLinks.mockResolvedValue({ links: [], totalCount: 0, earnedCents: 0, spentCents: 0, displayLimit: 20, unshownByKind: {} });
  getJourney.mockImplementation(async (id: number) => {
    const list = (await getJourneys()) as Journey[] | null;
    const found = list?.find((x) => x.id === id);
    return found ? { ...found, links: [] } : null;
  });
  patchJourney.mockResolvedValue(true);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("DATA-11 — NodeInspector importance slider", () => {
  it("flushes the pending debounced save when the inspector unmounts within the debounce window", async () => {
    vi.useFakeTimers();
    const n = node({ id: 7 });
    const { unmount } = render(<NodeInspector node={n} graph={graph([n])} onFocus={() => {}} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });

    const slider = document.querySelector('input[type="range"]') as HTMLInputElement;
    expect(slider).toBeTruthy();
    act(() => {
      Object.defineProperty(slider, "value", { value: "80", configurable: true });
      slider.dispatchEvent(new Event("change", { bubbles: true }));
      // React's onChange listens for the native `input` event in jsdom tests.
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(setImportance).not.toHaveBeenCalled(); // still debouncing

    unmount(); // panel closes inside the 350 ms window
    expect(setImportance).toHaveBeenCalledTimes(1);
    expect(setImportance).toHaveBeenCalledWith(7, 0.8);
  });
});

describe("DATA-11 — JourneysPanel progress slider", () => {
  it("flushes the pending debounced save when the panel unmounts within the debounce window", async () => {
    vi.useFakeTimers();
    getJourneys.mockResolvedValue([journey({ id: 1, progress: 0.2 })]);

    const { unmount } = render(<JourneysPanel />);
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    const head = screen.getByText("Recover Financially");
    act(() => head.click());

    const slider = screen.getByRole("progressbar") as HTMLInputElement;
    act(() => {
      Object.defineProperty(slider, "value", { value: "75", configurable: true });
      slider.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(patchJourney).not.toHaveBeenCalled(); // still debouncing

    unmount(); // panel closes inside the 350 ms window
    expect(patchJourney).toHaveBeenCalledTimes(1);
    expect(patchJourney).toHaveBeenCalledWith(1, { progress: 0.75 });
  });
});
