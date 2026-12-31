import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("../api/features.js", async (orig) => ({ ...(await orig<object>()), gradePick: vi.fn(), gradeReviewDetailed: vi.fn(), getDueReviewsResult: vi.fn() }));

import { getDueReviewsResult, gradePick, gradeReviewDetailed } from "../api/features.js";
import { GardenRecallSheet } from "./GardenRecallSheet.js";
import { ReviewPanel } from "./ReviewPanel.js";

const options = [{ id: 3, label: "Car service" }, { id: 7, label: "Harbour walk" }, { id: 9, label: "Studio lease" }];
const memory = { id: 7, label: "Harbour walk", content: "The long path with Nina.", strength: 0.2, reviewCount: 1, pick: { clue: "The long path with ____.", options } };
const btn = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });
afterEach(cleanup);

describe("Recall panel, pick from three", () => {
  const open = async () => {
    vi.mocked(getDueReviewsResult).mockResolvedValue({ ok: true, reviews: [memory] });
    render(<ReviewPanel onClose={() => {}} />);
    await screen.findByText(memory.pick.clue);
  };

  it("hides the memory until answered, then shows it in full before moving on", async () => {
    vi.mocked(gradePick).mockResolvedValue({ ok: true, remembered: true, nextIntervalDays: 6, fuelEarned: 10 });
    await open();
    expect(screen.queryByText(memory.content)).toBeNull();
    expect(screen.queryByRole("button", { name: "I remembered" })).toBeNull();
    fireEvent.click(btn("Harbour walk"));
    expect(await screen.findByText(memory.content)).toBeTruthy();
    expect(gradePick).toHaveBeenCalledWith(7, 7, expect.any(String));
    expect(screen.getByText(/It held/)).toBeTruthy();
    expect(screen.getByText(/~6 days.*\+10/)).toBeTruthy();
    fireEvent.click(btn("Finish"));
    expect(screen.getByText(/Session complete/)).toBeTruthy();
  });

  it("treats a miss and Show me kindly", async () => {
    vi.mocked(gradePick).mockResolvedValue({ ok: true, remembered: false, nextIntervalDays: 1, fuelEarned: 3 });
    await open();
    fireEvent.click(btn("Show me"));
    expect(await screen.findByText(/Seen again/)).toBeTruthy();
    expect(gradePick).toHaveBeenCalledWith(7, null, expect.any(String));
    expect(document.body.textContent).not.toMatch(/wrong|failed/i);
  });

  it("lets a failed answer be sent again but not changed, with the same key", async () => {
    vi.mocked(gradePick).mockResolvedValueOnce({ ok: false }).mockResolvedValue({ ok: true, remembered: false });
    await open();
    fireEvent.click(btn("Car service"));
    await waitFor(() => expect(btn("Car service").disabled).toBe(false));
    expect(btn("Harbour walk").disabled).toBe(true);
    expect(btn("Show me").disabled).toBe(true);
    fireEvent.click(btn("Car service"));
    await screen.findByText(/Seen again/);
    const [a, b] = vi.mocked(gradePick).mock.calls;
    expect(a).toEqual(b);
  });
});

describe("Seed pod, pick from three", () => {
  it("never shows the title in its question, keeps Not today, and shows the memory once it blooms", async () => {
    vi.mocked(gradePick).mockResolvedValue({ ok: true, remembered: false, fuelEarned: 3 });
    const onCaught = vi.fn(), onNotToday = vi.fn();
    render(<GardenRecallSheet memory={memory} groveTitle={null} onCaught={onCaught} onNotToday={onNotToday} onClose={() => {}} />);
    expect(screen.getByRole("heading").textContent).not.toContain("Harbour");
    expect(screen.queryByRole("button", { name: "I remember" })).toBeNull();
    fireEvent.click(btn("Not today"));
    expect(onNotToday).toHaveBeenCalled();
    expect(gradePick).not.toHaveBeenCalled();
    fireEvent.click(btn("Studio lease"));
    expect(await screen.findByText(/It blooms in the meadow/)).toBeTruthy();
    expect(onCaught).toHaveBeenCalledWith(false);
    expect(screen.getByText(/The long path with Nina/)).toBeTruthy();
    expect(gradeReviewDetailed).not.toHaveBeenCalled();
  });
});
