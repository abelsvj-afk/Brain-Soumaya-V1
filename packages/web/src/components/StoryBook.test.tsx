import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent, cleanup } from "@testing-library/react";
import StoryBook from "./StoryBook.js";
import * as api from "../api/story.js";
import { STORY } from "@brain/shared";
import { skyLayout } from "../lib/storyBook.js";

const NOW = new Date().toISOString();
const find = (entryId: string) => ({ entryId, foundAt: NOW, source: "regard", lastRecalledAt: null, recallCount: 0 });

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(api, "getStoryRoads").mockResolvedValue([]);
});
afterEach(cleanup);

describe("The Sixteenth's Book", () => {
  it("is only shapes at first: an invitation, no counts, nothing locked", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [], links: [], notes: [] });
    const { container } = render(<StoryBook onClose={() => {}} />);
    await waitFor(() => expect(screen.getByText(/This book keeps what you notice/)).toBeTruthy());
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/\d/); // no number anywhere in the Book
    expect(text).not.toMatch(/locked|unlocked|complete|%|of \d/i);
    // every entry is a button, all of them silhouettes
    expect(container.querySelectorAll(".book-point").length).toBeGreaterThan(40);
    expect(container.querySelectorAll(".book-point.is-found").length).toBe(0);
  });

  it("the owner can preview everything (a view only); nobody else is offered it", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [], links: [], notes: [], owner: true });
    const put = vi.spyOn(api, "putStoryLink");
    const { container } = render(<StoryBook onClose={() => {}} />);
    const box = await screen.findByLabelText(/Preview everything/);
    expect(container.querySelectorAll(".book-point.is-found").length).toBe(0);
    fireEvent.click(box);
    expect(container.querySelectorAll(".book-point.is-found").length).toBeGreaterThan(40);
    expect(put).not.toHaveBeenCalled();
    fireEvent.click(box);
    expect(container.querySelectorAll(".book-point.is-found").length).toBe(0);
  });

  it("a player who is not the owner is not offered the preview", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [], links: [], notes: [] });
    render(<StoryBook onClose={() => {}} />);
    await screen.findByText(/This book keeps what you notice/);
    expect(screen.queryByLabelText(/Preview everything/)).toBeNull();
  });

  it("lights what is found and shows its words; a partner adds the second reading", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [find("obj.doorkeepers-nail"), find("relic.harbor-nail")], links: [], notes: [] });
    const { container } = render(<StoryBook onClose={() => {}} />);
    await waitFor(() => expect(container.querySelectorAll(".book-point.is-found").length).toBe(2));
    fireEvent.click(screen.getByLabelText(/The Doorkeeper's Nail/));
    const card = container.querySelector(".book-card")!.textContent ?? "";
    expect(card).toMatch(/It is warm\. It is always warm/);
    expect(card).toMatch(/another, given to a man who walked toward a seam/);
  });

  it("a tap near a light picks it: the sky reaches 22 px on screen, however small it is drawn", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [find("obj.doorkeepers-nail")], links: [], notes: [] });
    const { container } = render(<StoryBook onClose={() => {}} />);
    await waitFor(() => expect(container.querySelectorAll(".book-point.is-found").length).toBe(1));
    // The sky drawn at 0.43 of its size (an open entry on a 360x640 phone): a 14-unit hit circle is ~12 px.
    const k = 0.43;
    const svg = container.querySelector("svg.book-sky") as SVGSVGElement;
    svg.getScreenCTM = () => ({ a: k, d: k, e: 0, f: 0, inverse: () => ({ a: 1 / k, d: 1 / k, e: 0, f: 0 }) }) as unknown as DOMMatrix;
    const prev = (globalThis as { DOMPoint?: unknown }).DOMPoint;
    (globalThis as { DOMPoint?: unknown }).DOMPoint = class {
      constructor(public x: number, public y: number) {}
      matrixTransform(m: { a: number; d: number; e: number; f: number }) { return { x: this.x * m.a + m.e, y: this.y * m.d + m.f }; }
    };
    try {
      const all = skyLayout(STORY.entries.filter((e) => !e.retired));
      const p = all.find((q) => q.id === "obj.doorkeepers-nail")!;
      const near = all.filter((q) => q.id !== p.id).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]!;
      const d = Math.hypot(p.x - near.x, p.y - near.y);
      // 8 px off on screen, away from its nearest neighbour: outside the drawn ~6 px hit circle, inside the 22 px reach.
      fireEvent.click(svg, { clientX: (p.x + ((p.x - near.x) / d) * (8 / k)) * k, clientY: (p.y + ((p.y - near.y) / d) * (8 / k)) * k });
      expect(container.querySelector(".book-card")?.textContent ?? "").toMatch(/It is warm/);
      // Far from every light: nothing opens, the open entry stays.
      fireEvent.click(svg, { clientX: 2, clientY: 2 });
      expect(container.querySelector(".book-card")?.textContent ?? "").toMatch(/It is warm/);
    } finally {
      (globalThis as { DOMPoint?: unknown }).DOMPoint = prev;
    }
  });

  it("without the partner there is no second reading", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [find("obj.doorkeepers-nail")], links: [], notes: [] });
    const { container } = render(<StoryBook onClose={() => {}} />);
    await waitFor(() => expect(container.querySelectorAll(".book-point.is-found").length).toBe(1));
    fireEvent.click(screen.getByLabelText(/The Doorkeeper's Nail/));
    expect(container.querySelector(".book-card")!.textContent).not.toMatch(/walked toward a seam/);
  });

  it("lays one light beside another; a lit pair says so, an unlit pair says nothing", async () => {
    const book = { finds: [find("obj.vesh-paper-boat"), find("sight.lullaby-hollow"), find("obj.follower-ribbon")], links: [], notes: [] };
    vi.spyOn(api, "getStoryBook").mockResolvedValue(book);
    const put = vi.spyOn(api, "putStoryLink");
    put.mockResolvedValueOnce({ a: "obj.vesh-paper-boat", b: "sight.lullaby-hollow", linkedAt: NOW, lit: true });
    put.mockResolvedValueOnce({ a: "obj.follower-ribbon", b: "obj.vesh-paper-boat", linkedAt: NOW, lit: false });
    const { container } = render(<StoryBook onClose={() => {}} />);
    await waitFor(() => expect(container.querySelectorAll(".book-point.is-found").length).toBe(3));
    fireEvent.click(screen.getByLabelText(/Vesh's Paper Boat/));
    fireEvent.click(screen.getByText("Lay beside another"));
    fireEvent.click(screen.getByLabelText(/The Lullaby's Hollow/));
    await waitFor(() => expect(screen.getByText("A thread of light joins them.")).toBeTruthy());
    fireEvent.click(screen.getByLabelText(/Vesh's Paper Boat/));
    fireEvent.click(screen.getByText("Lay beside another"));
    fireEvent.click(screen.getByLabelText(/The Follower's Ribbon/));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
    expect(screen.queryByText("A thread of light joins them.")).toBeNull();
  });

  it("a silhouette tells you only what kind of thing it is, never where", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [], links: [], notes: [] });
    const { container } = render(<StoryBook onClose={() => {}} />);
    await waitFor(() => expect(container.querySelectorAll(".book-point").length).toBeGreaterThan(0));
    fireEvent.click(container.querySelector(".book-point")!);
    const card = container.querySelector(".book-card")!;
    expect(card.textContent).toMatch(/A shape waits here/);
    expect(card.textContent).not.toMatch(/Station|Deep Past|Growing|Quiet|Scale|People|Eternity/);
  });
});

describe("The Book's pictures", () => {
  it("shows a painting only once its entry is found, and only for entries that have an approved one", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [find("sight.blank-nameplate"), find("sight.siege-smile")], links: [], notes: [] });
    const { container } = render(<StoryBook onClose={() => {}} />);
    await waitFor(() => expect(container.querySelectorAll(".book-point.is-found").length).toBe(2));
    fireEvent.click(screen.getByLabelText(/The Blank Nameplate/));
    expect(container.querySelector(".book-art")).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/The One That Smiles/));
    expect(container.querySelector(".book-art")).toBeTruthy(); // §116's redo picture is wired now (Lore Art Phase 2): found, it shows like any other
  });
  it("never shows a picture for an entry that has not been found", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [], links: [], notes: [] });
    const { container } = render(<StoryBook onClose={() => {}} />);
    await waitFor(() => expect(container.querySelectorAll(".book-point").length).toBeGreaterThan(40));
    fireEvent.click(container.querySelector(".book-point")!);
    expect(container.querySelector(".book-art")).toBeNull();
  });
});

describe("The Book's pages (docs/specs/book-redesign-2026-12-29.md)", () => {
  it("shows one page at a time from a tab row: Sky, Roads, Lines, Set down, Reading — and Voices only for the owner", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [], links: [], notes: [] });
    const { container } = render(<StoryBook onClose={() => {}} />);
    await waitFor(() => expect(container.querySelectorAll(".book-point").length).toBeGreaterThan(40));
    const tabs = screen.getAllByRole("tab").map((t) => t.textContent);
    expect(tabs).toEqual(["Sky", "Roads", "Lines", "Set down", "Reading"]);
    expect(screen.getByRole("tab", { name: "Sky" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("tab", { name: "Reading" }));
    expect(container.querySelector(".book-sky")).toBeNull(); // the sky's page is not stacked under the others
    expect(screen.getByText("Read the lore to me")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Reading" }).getAttribute("aria-selected")).toBe("true");
  });

  it("gives the owner a Voices page and nobody else", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [], links: [], notes: [], owner: true });
    render(<StoryBook onClose={() => {}} />);
    await screen.findByRole("tab", { name: "Voices" });
    cleanup();
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [], links: [], notes: [] });
    render(<StoryBook onClose={() => {}} />);
    await screen.findByRole("tab", { name: "Reading" });
    expect(screen.queryByRole("tab", { name: "Voices" })).toBeNull();
  });

  it("moves between tabs with the arrow keys", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [], links: [], notes: [] });
    render(<StoryBook onClose={() => {}} />);
    const sky = await screen.findByRole("tab", { name: "Sky" });
    fireEvent.keyDown(sky, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Roads" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(screen.getByRole("tab", { name: "Roads" }), { key: "ArrowLeft" });
    fireEvent.keyDown(screen.getByRole("tab", { name: "Sky" }), { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "Reading" }).getAttribute("aria-selected")).toBe("true"); // wraps round
  });

  it("keeps the foreword behind a 'How this book works' expand — words unchanged, one tap away", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [], links: [], notes: [] });
    const { container } = render(<StoryBook onClose={() => {}} />);
    await waitFor(() => expect(container.querySelectorAll(".book-point").length).toBeGreaterThan(40));
    expect(screen.getByText("How this book works")).toBeTruthy();
    expect(container.textContent).toMatch(/This book keeps what you notice/);
    expect(container.querySelector(".book-how")).toBeTruthy();
  });

  it("opens an entry beside the sky, with the sky still there to tap, and closes it again", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [find("obj.doorkeepers-nail"), find("relic.harbor-nail")], links: [], notes: [] });
    const { container } = render(<StoryBook onClose={() => {}} />);
    await waitFor(() => expect(container.querySelectorAll(".book-point.is-found").length).toBe(2));
    fireEvent.click(screen.getByLabelText(/The Doorkeeper's Nail/));
    expect(container.querySelector(".book-panel.has-entry")).toBeTruthy();
    const page = container.querySelector(".book-page-sky")!;
    expect(page.contains(container.querySelector(".book-sky"))).toBe(true);
    expect(page.contains(container.querySelector(".book-card"))).toBe(true);
    // tap another light without closing anything
    fireEvent.click(screen.getByLabelText(/Teru's Harbor Nail|Harbor Nail/));
    expect(container.querySelector(".book-card h3")?.textContent).not.toBe("The Doorkeeper's Nail");
    fireEvent.click(screen.getByLabelText("Close this entry"));
    expect(container.querySelector(".book-card")).toBeNull();
    expect(container.querySelector(".book-panel.has-entry")).toBeNull();
  });

  it("says what to do while laying one light beside another, and can be cancelled", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [find("obj.vesh-paper-boat"), find("sight.lullaby-hollow")], links: [], notes: [] });
    const put = vi.spyOn(api, "putStoryLink");
    const { container } = render(<StoryBook onClose={() => {}} />);
    await waitFor(() => expect(container.querySelectorAll(".book-point.is-found").length).toBe(2));
    fireEvent.click(screen.getByLabelText(/Vesh's Paper Boat/));
    fireEvent.click(screen.getByText("Lay beside another"));
    expect(screen.getByText("Choose another light to lay beside it.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText("Choose another light to lay beside it.")).toBeNull();
    fireEvent.click(screen.getByLabelText(/The Lullaby's Hollow/));
    expect(put).not.toHaveBeenCalled(); // cancelled: tapping just opens the other entry
  });

  it("draws each world's wedge as an unnamed divider — no world name on the sky", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [], links: [], notes: [], owner: true });
    const { container } = render(<StoryBook onClose={() => {}} />);
    await waitFor(() => expect(container.querySelectorAll(".book-point").length).toBeGreaterThan(40));
    expect(container.querySelectorAll(".book-wedges line").length).toBeGreaterThan(10);
    expect(container.querySelector(".book-sky")!.textContent ?? "").toBe("");
  });
});

describe("Roads in the Book", () => {
  it("shows only roads you took, in words, never a count; rest and resume are plain buttons", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [find("sight.open-alcove")], links: [], notes: [] });
    vi.spyOn(api, "getStoryRoads").mockResolvedValue([
      { roadId: "road.open-alcove", state: "taken", updatedAt: NOW },
      { roadId: "road.door-closed", state: "rested", updatedAt: NOW },
    ]);
    const put = vi.spyOn(api, "putStoryRoad").mockResolvedValue({ road: { roadId: "road.open-alcove", state: "rested", updatedAt: NOW } });
    const { container } = render(<StoryBook onClose={() => {}} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Roads" }));
    await waitFor(() => expect(screen.getByText("The Open Alcove")).toBeTruthy());
    expect(screen.getByText(/Wait until the alcove has someone resting in it/)).toBeTruthy(); // the one line it waits at
    expect(screen.getByText(/It is resting. It will keep./)).toBeTruthy();
    expect(screen.queryByText("The Seventh Berth")).toBeNull(); // a road never taken is simply not there
    expect(container.querySelector(".book-roads")?.textContent ?? "").not.toMatch(/\d|%|locked/i);
    fireEvent.click(screen.getAllByText("Let it rest for now")[0]!);
    await waitFor(() => expect(put).toHaveBeenCalledWith("road.open-alcove", "rested"));
  });
});

describe("Lines in the Book", () => {
  it("names only the lit, joins two lit with a thread in words, and never counts", async () => {
    vi.spyOn(api, "getStoryBook").mockResolvedValue({ finds: [find("relic.harbor-nail"), find("sight.gatepost-lamp"), find("obj.orus-bead")], links: [], notes: [] });
    const { container } = render(<StoryBook onClose={() => {}} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Lines" }));
    await waitFor(() => expect(screen.getByText(/The Line of the Door/)).toBeTruthy());
    expect(screen.getByText("Teru · Mara")).toBeTruthy();
    expect(screen.getByText("The story joins them.")).toBeTruthy();
    expect(screen.getByText("Oru")).toBeTruthy();
    expect(screen.queryByText(/Orsolya/)).toBeNull(); // not yet found: not named
    expect(container.querySelector(".book-lines")?.textContent ?? "").not.toMatch(/\d|%|locked|missing/i);
  });
});
