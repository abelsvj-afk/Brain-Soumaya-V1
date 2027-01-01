import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { capsuleAddDays } from "@brain/shared";

const traces = vi.hoisted(() => ({ collectTrace: vi.fn(), dismissTrace: vi.fn(), keepTraceLine: vi.fn() }));
vi.mock("../api/traces.js", () => traces);
const api = vi.hoisted(() => ({
  CAPSULES_CHANGED: "soumaya:capsules-changed",
  capsulesChanged: vi.fn(),
  listCapsules: vi.fn(),
  moveCapsule: vi.fn(),
  openCapsuleNow: vi.fn(),
  throwCapsuleAway: vi.fn(),
  readCapsule: vi.fn(),
  keepCapsuleLine: vi.fn(),
  sealCapsule: vi.fn(),
}));
vi.mock("../api/capsules.js", () => api);
vi.mock("../api/journeys.js", () => ({ getJourneys: vi.fn().mockResolvedValue([{ id: 3, title: "Move to Lisbon", status: "active" }]) }));
const still = vi.hoisted(() => ({ on: true }));
vi.mock("../graph/motion.js", async (orig) => ({ ...(await orig<object>()), shouldCalmMotion: () => still.on }));
import TraceSheet from "./TraceSheet.js";
import BookSetDown from "./BookSetDown.js";
import { QuietSeal, deviceToday } from "./QuietSeal.js";

beforeEach(() => {
  for (const f of Object.values(api)) if (typeof f === "function") (f as ReturnType<typeof vi.fn>).mockReset();
  api.readCapsule.mockResolvedValue({ ok: true, nodeId: 55 });
  api.keepCapsuleLine.mockResolvedValue({ ok: true, newNodeId: 9, fuelEarned: 12 });
  api.openCapsuleNow.mockResolvedValue({ ok: true, value: { ok: true } });
  api.throwCapsuleAway.mockResolvedValue({ ok: true, value: { ok: true } });
});
afterEach(cleanup);

describe("reading what comes back from the Quiet", () => {
  const letter = { id: 4, nodeId: 0, label: "What you set down on 10 March 2027", content: "Dear me.", createdAt: "2027-03-10T17:00:00.000Z" };

  it("speaks in the Archivist's words, wears her seal, offers no 'Not this one', and reads it into a memory", async () => {
    const onHome = vi.fn();
    render(<TraceSheet kind="capsule" trace={letter} onClose={vi.fn()} onHome={onHome} onGone={vi.fn()} onLineKept={vi.fn()} />);
    expect(screen.getByRole("status").textContent).toMatch(/The Archivist kept this for you, unread/);
    expect(document.querySelector(".trace-seal")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Not this one" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "I've read it" }));
    await waitFor(() => expect(onHome).toHaveBeenCalledWith(55));
    expect(api.readCapsule).toHaveBeenCalledWith(4);
    expect(traces.collectTrace).not.toHaveBeenCalled();
    expect(screen.getByText("It was kept. Now it's a memory again.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/How do you see it now/), { target: { value: "I did it." } });
    fireEvent.click(screen.getByRole("button", { name: /Keep this line/ }));
    await waitFor(() => expect(api.keepCapsuleLine).toHaveBeenCalledWith(4, "I did it."));
  });
});

describe("choosing when it comes back", () => {
  it("counts from the brain's own today, not the device's (register CONT-4)", async () => {
    api.listCapsules.mockResolvedValue({ capsules: [], today: "2030-06-01" });
    render(<QuietSeal value={null} onChange={vi.fn()} />);
    fireEvent.click(screen.getByLabelText("On a date I choose"));
    await waitFor(() => expect((screen.getByLabelText("The day it comes back") as HTMLInputElement).min).toBe("2030-06-08"));
  });

  it("offers a month, six months, a year, a date and a Journey, and never allows a day under a week out", async () => {
    api.listCapsules.mockResolvedValue({ capsules: [], today: null });
    const onChange = vi.fn();
    render(<QuietSeal value={null} onChange={onChange} />);
    expect(screen.getByText(/she never reads it/)).toBeTruthy();
    await screen.findByLabelText(/When I finish a Journey/);
    fireEvent.click(screen.getByLabelText("On a date I choose"));
    const input = screen.getByLabelText("The day it comes back") as HTMLInputElement;
    expect(input.min).toBe(capsuleAddDays(deviceToday(), 7));
    fireEvent.change(input, { target: { value: capsuleAddDays(deviceToday(), 2) } });
    expect(onChange).toHaveBeenLastCalledWith(null);
    fireEvent.click(screen.getByLabelText(/When I finish a Journey/));
    fireEvent.change(screen.getByLabelText("Which Journey"), { target: { value: "3" } });
    expect(onChange).toHaveBeenLastCalledWith({ journeyId: 3 }, "Move to Lisbon");
  });
});

describe("the Book's Set down page", () => {
  it("shows dates only, and asks twice before taking a letter back unread", async () => {
    api.listCapsules.mockResolvedValue({
      today: null,
      capsules: [
        { id: 1, kind: "letter", state: "sealed", sealedDay: "2027-03-10", opensDay: "2028-03-10", journey: null },
        { id: 2, kind: "letter", state: "waiting", sealedDay: "2027-01-02", opensDay: "2027-02-02", journey: null },
      ],
    });
    const onRead = vi.fn();
    render(<BookSetDown onRead={onRead} />);
    await screen.findByText(/Comes back on 10 March 2028/);
    expect(screen.getByText(/It has come back/)).toBeTruthy();
    // Told apart by shape, not only colour: a shut door with a tag, or an open one with a letter inside.
    const marks = [...document.querySelectorAll(".book-alcove-mark")].map((m) => [!!m.querySelector(".alcove-tag"), !!m.querySelector(".alcove-letter")]);
    expect(marks).toEqual([[true, false], [false, true]]);
    fireEvent.click(screen.getByRole("button", { name: "Read it" }));
    expect(onRead).toHaveBeenCalledWith(2); // at once: nothing may move here, so there is nothing to wait for
    expect(onRead).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getAllByRole("button", { name: "Take it back unread" })[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(api.throwCapsuleAway).not.toHaveBeenCalled();
    expect(screen.getByText(/Nobody, not you, will ever read it/)).toBeTruthy();
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Take it back unread" }));
    await waitFor(() => expect(api.throwCapsuleAway).toHaveBeenCalledWith(1));
  });

  it("lets him go to the alcove before the letter opens, and never makes you wait for him", async () => {
    still.on = false;
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    api.listCapsules.mockResolvedValue({ today: null, capsules: [{ id: 2, kind: "letter", state: "waiting", sealedDay: "2027-01-02", opensDay: "2027-02-02", journey: null }] });
    const onRead = vi.fn();
    render(<BookSetDown onRead={onRead} />);
    fireEvent.click(await screen.findByRole("button", { name: "Read it" }));
    expect(play).toHaveBeenCalled();
    expect(onRead).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Open it now" }));
    expect(onRead).toHaveBeenCalledTimes(1);
    expect(onRead).toHaveBeenCalledWith(2);
    expect(screen.queryByRole("button", { name: "Open it now" })).toBeNull();
    play.mockRestore();
    still.on = true;
  });

  it("says where to begin when nothing is set down, with no count anywhere", async () => {
    api.listCapsules.mockResolvedValue({ capsules: [], today: null });
    const { container } = render(<BookSetDown />);
    await screen.findByText(/Nothing is set down yet/);
    expect(container.textContent).not.toMatch(/\d+ (letters|capsules)/);
  });
});
