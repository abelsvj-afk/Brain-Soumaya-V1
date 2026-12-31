/** The evening mood tap on screen — docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §3, §7. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { CheckinKept, CheckinToday } from "@brain/shared";

const getCheckinToday = vi.fn<() => Promise<CheckinToday | null>>();
const putCheckin = vi.fn<(m: string, l?: string) => Promise<CheckinKept | null>>();
vi.mock("../api/checkin.js", () => ({
  getCheckinToday: () => getCheckinToday(),
  putCheckin: (m: string, l?: string) => putCheckin(m, l),
}));

import { EveningCheckin } from "./EveningCheckin.js";

const today = (over: Partial<CheckinToday> = {}): CheckinToday => ({ day: "2027-01-12", open: true, mood: null, line: null, ...over });
const kept = (mood: CheckinKept["mood"], over: Partial<CheckinKept> = {}): CheckinKept => ({
  ...today({ mood }),
  created: true,
  nodeIds: [7],
  fuelEarned: 15,
  ...over,
});

beforeEach(() => vi.resetAllMocks());
afterEach(() => cleanup());

describe("EveningCheckin", () => {
  it("offers five feelings, each named in words, in the evening", async () => {
    getCheckinToday.mockResolvedValue(today());
    render(<EveningCheckin />);
    for (const w of ["Heavy", "Low", "Steady", "Good", "Bright"]) expect(await screen.findByRole("button", { name: new RegExp(w) })).toBeTruthy();
  });

  it("shows nothing in the Observatory outside the evening, or when already answered", async () => {
    getCheckinToday.mockResolvedValue(today({ open: false }));
    const { container, unmount } = render(<EveningCheckin />);
    await waitFor(() => expect(getCheckinToday).toHaveBeenCalled());
    expect(container.textContent).toBe("");
    unmount();
    getCheckinToday.mockResolvedValue(today({ mood: "good" }));
    const second = render(<EveningCheckin />);
    await waitFor(() => expect(getCheckinToday).toHaveBeenCalledTimes(2));
    expect(second.container.textContent).toBe("");
  });

  it("is there all day in the Add panel", async () => {
    getCheckinToday.mockResolvedValue(today({ open: false }));
    render(<EveningCheckin always />);
    expect(await screen.findByText(/How today feels/)).toBeTruthy();
  });

  it("keeps a tap at once, then the optional line, and reports the new memory", async () => {
    getCheckinToday.mockResolvedValue(today());
    putCheckin.mockResolvedValueOnce(kept("low")).mockResolvedValueOnce(kept("low", { created: false, line: "Long day" }));
    const onKept = vi.fn();
    render(<EveningCheckin onKept={onKept} />);
    fireEvent.click(await screen.findByRole("button", { name: /Low/ }));
    await waitFor(() => expect(putCheckin).toHaveBeenCalledWith("low", undefined));
    expect(onKept).toHaveBeenCalledWith(expect.objectContaining({ created: true, nodeIds: [7] }));
    expect(screen.getByRole("button", { name: /Low/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.change(screen.getByLabelText(/Anything about today/), { target: { value: "Long day" } });
    fireEvent.click(screen.getByRole("button", { name: "Keep" }));
    await waitFor(() => expect(putCheckin).toHaveBeenLastCalledWith("low", "Long day"));
    expect(await screen.findByText(/Kept: Low/)).toBeTruthy();
  });

  it("says so in words when it could not be kept", async () => {
    getCheckinToday.mockResolvedValue(today());
    putCheckin.mockResolvedValue(null);
    render(<EveningCheckin />);
    fireEvent.click(await screen.findByRole("button", { name: /Bright/ }));
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});
