import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { DailyQuest } from "@brain/shared";

const getQuests = vi.fn();
const answerScoutFind = vi.fn();
vi.mock("../api/quests.js", async (real) => ({
  ...(await real<typeof import("../api/quests.js")>()),
  getQuests: () => getQuests(),
  answerScoutFind: (...a: unknown[]) => answerScoutFind(...a),
}));
vi.mock("./Toasts.js", () => ({ pushToast: vi.fn() }));

import { DailyQuests } from "./DailyQuests.js";

const q = (over: Partial<DailyQuest>): DailyQuest => ({ kind: "memory", done: false, paid: false, fuel: 5, ...over });
const day = (...quests: DailyQuest[]) => ({ day: "2026-12-30", quests });
const find = { tripId: "t1", kind: "memory" as const, line: "The harbour walk", why: "You had let it rest.", foundAt: "" };

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe("DailyQuests", () => {
  it("sends each card to the place its work is done", async () => {
    getQuests.mockResolvedValue(day(q({ kind: "recall" }), q({ kind: "connect", nodeId: 7, name: "Loose note" }), q({})));
    const on = { onFocus: vi.fn(), onCapture: vi.fn(), onReview: vi.fn() };
    render(<DailyQuests {...on} />);
    fireEvent.click(await screen.findByText("Recall a memory that's due"));
    fireEvent.click(screen.getByText("Link “Loose note” to another memory"));
    fireEvent.click(screen.getByText("Add one quick memory"));
    expect(on.onReview).toHaveBeenCalledTimes(1);
    expect(on.onFocus).toHaveBeenCalledWith(7);
    expect(on.onCapture).toHaveBeenCalledTimes(1);
  });

  it("keeps a find and shows the complete day", async () => {
    getQuests.mockResolvedValue(day(q({ kind: "scout", find })));
    answerScoutFind.mockResolvedValue(day(q({ kind: "scout", done: true, paid: true })));
    render(<DailyQuests onFocus={vi.fn()} />);
    fireEvent.click(await screen.findByText("Keep it"));
    expect(await screen.findByText("That's a complete day ✓")).toBeTruthy();
    expect(answerScoutFind).toHaveBeenCalledWith("t1", true);
  });

  it("doesn't claim fuel for a card the app finished", async () => {
    getQuests.mockResolvedValue(day(q({ kind: "warm", done: true, nodeId: 1, name: "Old" }), q({})));
    render(<DailyQuests onFocus={vi.fn()} />);
    await screen.findByText("“Old” is warm again");
    expect(screen.getAllByText("+5 ⛽")).toHaveLength(1);
  });

  it("says when the cards couldn't load, and tries again", async () => {
    getQuests.mockResolvedValueOnce(null).mockResolvedValue(day(q({})));
    render(<DailyQuests onFocus={vi.fn()} />);
    fireEvent.click(await screen.findByText("Try again"));
    expect(await screen.findByText("Add one quick memory")).toBeTruthy();
  });

  it.each(["brain-memory-added", "brain-quests-changed"])("reads them again on %s", async (event) => {
    getQuests.mockResolvedValueOnce(day(q({}))).mockResolvedValue(day(q({ done: true, paid: true })));
    render(<DailyQuests onFocus={vi.fn()} />);
    await screen.findByText("Add one quick memory");
    window.dispatchEvent(new Event(event));
    await waitFor(() => expect(screen.getByText("Added a memory today")).toBeTruthy());
  });
});
