import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { setVisibleInterval } from "./visibleInterval.js";

/**
 * PERF-5 regression tests: pollers must not tick while the tab is hidden,
 * must catch up once when it becomes visible again, and must stop entirely
 * after cleanup. On the pre-fix code these pollers were plain setIntervals
 * that fired forever on backgrounded tabs.
 */
describe("setVisibleInterval", () => {
  let visibility: "visible" | "hidden";

  const setVisibility = (v: "visible" | "hidden") => {
    visibility = v;
    document.dispatchEvent(new Event("visibilitychange"));
  };

  beforeEach(() => {
    vi.useFakeTimers();
    visibility = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibility,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("ticks on cadence while visible, never at setup", () => {
    const cb = vi.fn();
    const clear = setVisibleInterval(cb, 1000);
    expect(cb).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3000);
    expect(cb).toHaveBeenCalledTimes(3);
    clear();
  });

  it("does not tick while hidden, and catches up once on return", () => {
    const cb = vi.fn();
    const clear = setVisibleInterval(cb, 1000);
    vi.advanceTimersByTime(1000);
    expect(cb).toHaveBeenCalledTimes(1);
    setVisibility("hidden");
    vi.advanceTimersByTime(10_000);
    expect(cb).toHaveBeenCalledTimes(1); // paused the whole time
    setVisibility("visible");
    expect(cb).toHaveBeenCalledTimes(2); // one immediate catch-up
    vi.advanceTimersByTime(2000);
    expect(cb).toHaveBeenCalledTimes(4); // cadence resumed
    clear();
  });

  it("starts paused when the tab is already hidden at setup", () => {
    visibility = "hidden";
    const cb = vi.fn();
    const clear = setVisibleInterval(cb, 1000);
    vi.advanceTimersByTime(5000);
    expect(cb).not.toHaveBeenCalled();
    setVisibility("visible");
    expect(cb).toHaveBeenCalledTimes(1);
    clear();
  });

  it("cleanup stops all future ticks and visibility reactions", () => {
    const cb = vi.fn();
    const clear = setVisibleInterval(cb, 1000);
    clear();
    vi.advanceTimersByTime(5000);
    setVisibility("hidden");
    setVisibility("visible");
    vi.advanceTimersByTime(5000);
    expect(cb).not.toHaveBeenCalled();
  });
});
