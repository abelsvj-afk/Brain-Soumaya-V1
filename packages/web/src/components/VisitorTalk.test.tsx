import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { StationVisitorView } from "@brain/shared";

const meet = vi.fn();
const answer = vi.fn();
vi.mock("../api/stationVisitors.js", () => ({
  meetStationVisitor: (...a: unknown[]) => meet(...a),
  answerStationVisitor: (...a: unknown[]) => answer(...a),
  farewellStationVisitor: vi.fn(async () => true),
  visitorsChanged: vi.fn(),
}));
vi.mock("../api/garden.js", () => ({ tendGardenPlot: vi.fn(async () => ({})) }));
import VisitorTalk from "./VisitorTalk.js";

const base: StationVisitorView = {
  id: 7, visitor: "brisa", name: "Brisa", title: "the ferrywoman", faction: "ledger", factionName: "The Ledger",
  state: "waiting", clearedAt: new Date().toISOString(), memory: { id: 3, label: "The launch" }, gentle: false,
  metBefore: false, cool: false, favour: "warm", words: null,
};
const met: StationVisitorView = {
  ...base, state: "met",
  words: { line: "Brisa. I run the tender.", drawn: "“The launch” has weight to it.", favour: "“The launch” has gone cold.", how: "Done when you warm it.", thanks: null },
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("VisitorTalk", () => {
  it("opening it meets a cleared visitor, then their words and choices are shown", async () => {
    meet.mockResolvedValue(met);
    render(<VisitorTalk visitor={base} onClose={() => {}} />);
    expect(meet).toHaveBeenCalledWith(7);
    await screen.findByText(/I run the tender/);
    expect(screen.getByText("Done when you warm it.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Take it up" })).toBeTruthy();
    expect(screen.getByRole("dialog", { name: "Brisa, the ferrywoman" })).toBeTruthy();
  });

  it("sending them home asks first and says they'll remember", async () => {
    answer.mockResolvedValue({ ...met, state: "home" });
    const onClose = vi.fn();
    render(<VisitorTalk visitor={met} onClose={onClose} />);
    expect(meet).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Send them home" }));
    expect(screen.getByText(/They'll remember it/)).toBeTruthy();
    expect(answer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Send them home" }));
    await waitFor(() => expect(answer).toHaveBeenCalledWith(7, "wave"));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("a write favour is done right in the sheet", async () => {
    const onWrote = vi.fn();
    render(<VisitorTalk visitor={{ ...met, state: "taken", favour: "write" }} onClose={() => {}} onWrote={onWrote} />);
    fireEvent.change(screen.getByLabelText(/A line about/), { target: { value: "It was the start." } });
    fireEvent.click(screen.getByRole("button", { name: "Tell them" }));
    await waitFor(() => expect(onWrote).toHaveBeenCalled());
    expect(await screen.findByRole("button", { name: "Goodbye" })).toBeTruthy();
  });
});
