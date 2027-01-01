import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, act, fireEvent } from "@testing-library/react";
import type { GraphData, GraphNode } from "@brain/shared";

/**
 * The strand card (docs/specs/lore-strands-plan-2026-12-31.md §5.1, step 4):
 * tap a line or a memory's strand chip → the strand's locked name and line,
 * the two memories it holds, neutral rest wording, and the plain link meaning.
 */

// ---- NodeInspector mocks (mirrors NodeInspector.smoke.test.tsx) ----
vi.mock("../api/client.js", () => ({
  deleteNode: vi.fn(),
  archiveNode: vi.fn(),
  setImportance: vi.fn(),
  synthesizeNode: vi.fn(),
  answerResearch: vi.fn(),
  requestMaintenance: vi.fn(),
  ingestText: vi.fn(),
  updateNodeDetails: vi.fn(),
  getNeighbors: vi.fn(async () => null),
}));
vi.mock("../graph/sfx.js", () => ({ playSfx: vi.fn() }));
vi.mock("./Toasts.js", () => ({ pushToast: vi.fn() }));
vi.mock("./MarkdownView.js", () => ({ MarkdownView: () => null }));
vi.mock("./Chronicle.js", () => ({ Chronicle: () => null }));
vi.mock("./MemoryAttachments.js", () => ({ MemoryAttachments: () => null }));
vi.mock("./JourneyChips.js", () => ({ JourneyChips: () => null }));

import { StrandCard } from "./StrandCard.js";
import { NodeInspector } from "./NodeInspector.js";
import { closeStrandCard, getOpenStrand, openStrandCard, strandEndOf } from "../lib/strandCard.js";

const NOW = Date.parse("2026-12-31T12:00:00Z");
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

function node(over: Partial<GraphNode>): GraphNode {
  return {
    id: 1, label: "A memory", type: "concept", content: "", kind: "memory",
    celestial: "moon", createdAt: "2026-01-01 00:00:00", importance: 0.4, ...over,
  } as GraphNode;
}

beforeEach(() => closeStrandCard());
afterEach(() => { act(() => closeStrandCard()); cleanup(); });

describe("StrandCard", () => {
  it("renders nothing until a strand is opened", () => {
    const { container } = render(<StrandCard now={NOW} />);
    expect(container.innerHTML).toBe("");
  });

  it("shows the owner-locked name and line, both memories, and the plain meaning", () => {
    render(<StrandCard now={NOW} />);
    act(() =>
      openStrandCard({
        relationship: "is_analogous_to",
        weight: 0.8,
        a: { id: 1, label: "Grandma's kitchen", lastTendedAt: daysAgo(1) },
        b: { id: 2, label: "The bakery smell", lastTendedAt: daysAgo(2) },
      }),
    );
    expect(screen.getByText("an Echo")).toBeTruthy();
    expect(screen.getByText("Two things that share a shape. Sethane measured them and stopped.")).toBeTruthy();
    expect(screen.getByText("“Grandma's kitchen”")).toBeTruthy();
    expect(screen.getByText("“The bakery smell”")).toBeTruthy();
    expect(screen.getByText("is analogous to · strength 80%")).toBeTruthy();
    expect(screen.queryByText(/Resting/)).toBeNull();
    expect(document.querySelector(".strand-glyph-four-beat-pulse")).toBeTruthy();
  });

  it("says a long-unwalked strand rests, in neutral words, and never calls it cold", () => {
    render(<StrandCard now={NOW} />);
    act(() =>
      openStrandCard({
        relationship: "builds_on",
        a: { id: 1, label: "A", lastTendedAt: daysAgo(40) },
        b: { id: 2, label: "B", lastTendedAt: daysAgo(0) },
      }),
    );
    expect(screen.getByText("Resting. A little mist lies on it.")).toBeTruthy();
    expect(document.querySelector(".strand-card.is-resting")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/\b(cold|neglect|dying)\b/i);
  });

  it("reads structural or unknown links as a Thread", () => {
    render(<StrandCard now={NOW} />);
    act(() => openStrandCard({ relationship: "summarizes", a: { id: 1, label: "A" }, b: { id: 2, label: "B" } }));
    expect(screen.getByText("a Thread")).toBeTruthy();
  });

  it("flies to a memory from the card and closes it", () => {
    const onFocus = vi.fn();
    render(<StrandCard now={NOW} onFocus={onFocus} />);
    act(() => openStrandCard({ relationship: "resolves", a: { id: 11, label: "The argument" }, b: { id: 12, label: "The apology" } }));
    fireEvent.click(screen.getByText("“The apology”"));
    expect(onFocus).toHaveBeenCalledWith(12);
    expect(getOpenStrand()).toBeNull();
  });

  it("closes on ✕, on Escape, and on a tap outside the card, but not on a tap inside it", () => {
    render(<StrandCard now={NOW} />);
    const open = () => act(() => openStrandCard({ relationship: "contradicts", a: { id: 1, label: "A" }, b: { id: 2, label: "B" } }));
    open();
    fireEvent.click(screen.getByLabelText("Close"));
    expect(getOpenStrand()).toBeNull();
    open();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(getOpenStrand()).toBeNull();
    open();
    fireEvent.click(screen.getByRole("dialog"));
    expect(getOpenStrand()).not.toBeNull();
    fireEvent.click(document.querySelector(".strand-sheet-backdrop")!);
    expect(getOpenStrand()).toBeNull();
  });
});

describe("strandEndOf", () => {
  it("reads a laid-out node object, falls back to a lookup for a bare id, and refuses junk", () => {
    expect(strandEndOf({ id: 3, label: "X", degree: 2, lastTendedAt: "2026-12-01" })).toEqual({ id: 3, label: "X", degree: 2, lastTendedAt: "2026-12-01" });
    expect(strandEndOf(4, (id) => ({ id, label: "Y" }))).toEqual({ id: 4, label: "Y" });
    expect(strandEndOf(5)).toBeNull();
    expect(strandEndOf({ label: "no id" })).toBeNull();
    expect(strandEndOf(null)).toBeNull();
  });
});

describe("a memory's Connected list carries each link's strand", () => {
  it("shows the strand chip beside the fly-to row and opens that strand's card", () => {
    const me = node({ id: 1, label: "Moving to the coast", lastTendedAt: daysAgo(3), degree: 1 });
    const other = node({ id: 2, label: "The job offer", lastTendedAt: daysAgo(5), degree: 1 });
    const g = { nodes: [me, other], links: [{ source: 1, target: 2, relationship: "caused_by", weight: 0.6 }] } as unknown as GraphData;
    render(<NodeInspector node={me} graph={g} onFocus={() => {}} />);
    const chip = screen.getByText("a Provenance");
    expect(chip.closest("button")!.parentElement!.closest("button")).toBeNull(); // never nested in the fly-to button
    fireEvent.click(chip);
    const open = getOpenStrand();
    expect(open?.relationship).toBe("caused_by");
    expect(open?.a.id).toBe(1);
    expect(open?.b).toMatchObject({ id: 2, label: "The job offer" });
  });
});

describe("Fly the line (A2) on the strand card", () => {
  afterEach(() => {
    act(() => closeStrandCard());
    cleanup();
  });

  it("is offered on a resting strand; tapping it closes the card and asks her to fly that strand", () => {
    const fly = vi.fn();
    render(<StrandCard now={NOW} onFlyLine={fly} />);
    act(() =>
      openStrandCard({
        relationship: "builds_on",
        a: { id: 7, label: "A", lastTendedAt: daysAgo(40) },
        b: { id: 9, label: "B", lastTendedAt: daysAgo(0) },
      }),
    );
    fireEvent.click(screen.getByText("Fly the line"));
    expect(fly).toHaveBeenCalledWith(7, 9);
    expect(getOpenStrand()).toBeNull();
  });

  it("is not offered on a strand that is not resting, nor without the galaxy to fly in", () => {
    const fly = vi.fn();
    const { unmount } = render(<StrandCard now={NOW} onFlyLine={fly} />);
    act(() =>
      openStrandCard({
        relationship: "builds_on",
        a: { id: 1, label: "A", lastTendedAt: daysAgo(1) },
        b: { id: 2, label: "B", lastTendedAt: daysAgo(0) },
      }),
    );
    expect(screen.queryByText("Fly the line")).toBeNull();
    unmount();
    render(<StrandCard now={NOW} />);
    act(() =>
      openStrandCard({
        relationship: "builds_on",
        a: { id: 1, label: "A", lastTendedAt: daysAgo(40) },
        b: { id: 2, label: "B", lastTendedAt: daysAgo(0) },
      }),
    );
    expect(screen.queryByText("Fly the line")).toBeNull();
  });
});
