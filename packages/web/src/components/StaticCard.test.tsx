/** The Static, seen — docs/specs/static-swells-and-first-knot-2027-01-01.md. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { StaticSwellView, StaticView } from "@brain/shared";
import StaticCard from "./StaticCard.js";
import StaticVeil from "./StaticVeil.js";
import { StaticArt, veinPaths } from "./StaticLooks.js";

afterEach(() => cleanup());

const swell = (over: Partial<StaticSwellView> = {}): StaticSwellView => ({
  id: "a:great-station:1",
  world: "great-station",
  strain: "drag",
  startedAt: "2027-01-01T10:00:00.000Z",
  endsAt: "2027-01-02T10:00:00.000Z",
  pushes: 1,
  pushesToClear: 3,
  heldBy: null,
  ...over,
});

describe("StaticCard", () => {
  it("names the strain in words, says only her trips slow, and how recall pushes it back", () => {
    render(<StaticCard swell={swell()} worldName="the Great Station" />);
    expect(screen.getByText("Static over the Great Station")).toBeTruthy();
    expect(screen.getByText(/Drag builds here/)).toBeTruthy();
    expect(screen.getByText(/Your own warps are never slowed/)).toBeTruthy();
    expect(screen.getByText(/push it back: 1 of 3/)).toBeTruthy();
  });

  it("names the Knot that holds it and the days of recall left", () => {
    const heldBy = { id: "k", knot: "grip", name: "the Grip", world: "great-station", strain: "drag" as const, wokeAt: "", days: 2, daysToUndo: 7 };
    render(<StaticCard swell={swell({ heldBy })} worldName="the Great Station" />);
    expect(screen.getByText(/The Grip holds the Static here\. 2 of 7 days of recall/)).toBeTruthy();
  });

  it("never blames a missed day", () => {
    const { container } = render(<StaticCard swell={swell()} worldName="the Great Station" />);
    expect(container.textContent).not.toMatch(/missed|neglect|failed|lost|your fault/i);
  });
});

describe("StaticVeil", () => {
  const state: StaticView = { swells: [swell()], knot: null };

  it("shows in a world under Static, with the strain named on its chip", () => {
    render(<StaticVeil state={state} world="great-station" worldName="the Great Station" active />);
    const chip = screen.getByRole("button", { name: /Static · Drag/ });
    fireEvent.click(chip);
    expect(screen.getByText("Static over the Great Station")).toBeTruthy();
  });

  it("shows nothing anywhere else", () => {
    const { container } = render(<StaticVeil state={state} world="scale" worldName="the Scale" active />);
    expect(container.innerHTML).toBe("");
    const off = render(<StaticVeil state={state} world="great-station" worldName="the Great Station" active={false} />);
    expect(off.container.innerHTML).toBe("");
  });
});

describe("the drawn crackle", () => {
  it("is the same for the same seed", () => {
    expect(veinPaths("x")).toEqual(veinPaths("x"));
    expect(veinPaths("x")).not.toEqual(veinPaths("y"));
  });
});

describe("the Static's art plays", () => {
  it("opens a gold flare where you press", () => {
    const { container } = render(<StaticArt base="/panels/static/regard-leak" label="The Static" drawn={<span />} />);
    fireEvent.pointerDown(container.querySelector(".static-art")!, { clientX: 10, clientY: 10 });
    expect(container.querySelectorAll(".static-flare")).toHaveLength(1);
  });

  it("loosens a Knot as days of recall undo it", () => {
    const heldBy = { id: "k", knot: "grip", name: "the Grip", world: "great-station", strain: "drag" as const, wokeAt: "", days: 5, daysToUndo: 7 };
    const { container } = render(<StaticCard swell={swell({ heldBy })} worldName="the Great Station" />);
    const knot = [...container.querySelectorAll<HTMLElement>(".static-art.held")].find((e) => e.getAttribute("aria-label")?.startsWith("The Grip"))!;
    expect(Number(knot.style.getPropertyValue("--hold"))).toBeCloseTo(2 / 7);
  });
});
