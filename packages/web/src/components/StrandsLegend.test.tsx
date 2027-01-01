import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, act } from "@testing-library/react";
import { STRANDS, type StrandKind } from "@brain/shared";

vi.mock("../api/client.js", () => ({ getSpaceId: () => "space1" }));
vi.mock("../graph/sfx.js", () => ({ playSfx: () => {} }));
vi.mock("./Toasts.js", () => ({ pushToast: () => {} }));

import { StrandsLegend } from "./StrandsLegend.js";
import { HelpPanel } from "./HelpPanel.js";

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

describe("StrandsLegend: the Help menu's strands, tied to discovery", () => {
  it("shows every strand as not yet found in a brain with no links", () => {
    render(<StrandsLegend found={new Set()} />);
    expect(screen.getAllByText("A strand not yet found")).toHaveLength(8);
    expect(screen.getByText(/No strands found yet/)).toBeTruthy();
    // Nothing is given away before it is found.
    expect(screen.queryByText(STRANDS.echo.description)).toBeNull();
  });

  it("reveals a found strand's name, pattern, meaning and line, and keeps the rest quiet", () => {
    render(<StrandsLegend found={new Set<StrandKind>(["echo", "latch"])} />);
    expect(screen.getByText("2 of 8 strands found in your galaxy.")).toBeTruthy();
    expect(screen.getByText("Echo")).toBeTruthy();
    expect(screen.getByText(/four soft beats, then rest: two memories are alike/)).toBeTruthy();
    expect(screen.getByText(STRANDS.echo.description)).toBeTruthy();
    expect(screen.getByText("Latch")).toBeTruthy();
    expect(screen.getAllByText("A strand not yet found")).toHaveLength(6);
  });

  it("never uses guilt words for what isn't found yet", () => {
    const { container } = render(<StrandsLegend found={new Set()} />);
    expect(container.textContent).not.toMatch(/missing out|cold|dying|neglect|failed|lost/i);
  });
});

describe("HelpPanel: Strands of the Mirror page", () => {
  it("has a Strands page that shows the brain's found strands", () => {
    render(<HelpPanel onClose={() => {}} strandsFound={new Set<StrandKind>(["line"])} />);
    const tab = screen.getAllByRole("button").find((b) => b.className.includes("help-tab-btn") && /Strands of the Mirror/.test(b.textContent ?? ""));
    expect(tab).toBeTruthy();
    act(() => tab!.click());
    expect(screen.getByText("1 of 8 strands found in your galaxy.")).toBeTruthy();
    expect(screen.getByText(STRANDS.line.description)).toBeTruthy();
  });

  it("is found by searching for a pattern word", () => {
    render(<HelpPanel onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("Search the pilot guide"), { target: { value: "braid" } });
    expect(screen.getByText("Strands (the lines between memories)")).toBeTruthy();
  });
});
