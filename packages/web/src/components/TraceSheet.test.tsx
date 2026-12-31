import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ collectTrace: vi.fn(), dismissTrace: vi.fn(), keepTraceLine: vi.fn() }));
vi.mock("../api/traces.js", () => api);
const calm = vi.hoisted(() => ({ on: false }));
vi.mock("../graph/motion.js", async (orig) => ({ ...(await orig<object>()), shouldCalmMotion: () => calm.on }));
import TraceSheet from "./TraceSheet.js";

const trace = { id: 7, nodeId: 42, label: "First glaze", content: "word ".repeat(300), createdAt: "2026-03-02T12:00:00.000Z" };
const props = () => ({ trace, onClose: vi.fn(), onHome: vi.fn(), onGone: vi.fn(), onLineKept: vi.fn() });

/** jsdom has no layout, so the text's size is given: 1,000 px of memory in a 400 px window. */
function scrollable() {
  const el = screen.getByRole("region", { name: "The memory" });
  Object.defineProperties(el, { scrollHeight: { value: 1000 }, clientHeight: { value: 400 } });
  return (top: number) => {
    el.scrollTop = top;
    fireEvent.scroll(el);
  };
}
const at = () => Number(document.querySelector(".trace-stage")!.getAttribute("data-progress"));
const stroke = () => (document.querySelector(".trace-stroke") as SVGElement).style;

beforeEach(() => {
  calm.on = false;
  api.collectTrace.mockReset().mockResolvedValue({ ok: true, nodeId: 42, fuelEarned: 0, streakAdvanced: false });
  api.keepTraceLine.mockReset().mockResolvedValue({ ok: true, newNodeId: 9, fuelEarned: 12 });
  api.dismissTrace.mockReset().mockResolvedValue(true);
});
afterEach(cleanup);

describe("reading a trace home", () => {
  it("moves only with the page, holds when you stop or go back, and is recorded only at the end", async () => {
    const p = props();
    render(<TraceSheet {...p} />);
    const scroll = scrollable();
    scroll(300);
    expect(at()).toBeCloseTo(0.5, 2);
    const held = stroke().transform;
    await new Promise((r) => setTimeout(r, 150));
    expect(at()).toBeCloseTo(0.5, 2);
    scroll(100);
    expect(stroke().transform).toBe(held);
    expect(api.collectTrace).not.toHaveBeenCalled();
    scroll(600);
    await waitFor(() => expect(p.onHome).toHaveBeenCalledWith(42));
    expect(api.collectTrace).toHaveBeenCalledTimes(1);
  });

  it("settles back when it can't get home, and a second try works without reading again", async () => {
    api.collectTrace.mockResolvedValueOnce(null);
    const p = props();
    render(<TraceSheet {...p} />);
    scrollable()(600);
    fireEvent.click(await screen.findByText("Try again"));
    await waitFor(() => expect(p.onHome).toHaveBeenCalledTimes(1));
  });

  it("keeps a line and says what it paid", async () => {
    const p = props();
    render(<TraceSheet {...p} />);
    fireEvent.click(screen.getByText("I've read it"));
    fireEvent.change(await screen.findByLabelText(/How do you see it now/), { target: { value: "Kinder now" } });
    fireEvent.click(screen.getByText(/Keep this line/));
    expect(await screen.findByText(/\+12 fuel\./)).toBeTruthy();
    expect(api.keepTraceLine).toHaveBeenCalledWith(7, "Kinder now");
    expect(p.onLineKept).toHaveBeenCalledTimes(1);
  });

  it("goes away when waved off", async () => {
    const p = props();
    render(<TraceSheet {...p} />);
    fireEvent.click(screen.getByText("Not this one"));
    await waitFor(() => expect(p.onGone).toHaveBeenCalled());
    expect(api.collectTrace).not.toHaveBeenCalled();
  });

  it("fades instead of travelling under reduced motion", () => {
    calm.on = true;
    render(<TraceSheet {...props()} />);
    scrollable()(300);
    expect(stroke().transform).toBe("none");
    expect(Number(stroke().opacity)).toBeLessThan(0.75);
  });

  it("never says her name", () => {
    render(<TraceSheet {...props()} />);
    expect(document.body.textContent).not.toMatch(/soumaya/i);
  });
});
