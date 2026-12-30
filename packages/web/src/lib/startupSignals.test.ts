import { afterEach, describe, expect, it, vi } from "vitest";
import { markCinematicEnded, markStartupSettled, onCinematicEnded, onStartupSettled, isStartupSettled, resetStartupSignals } from "./startupSignals.js";

describe("startup signals (startup speed 2026-12-30)", () => {
  afterEach(() => resetStartupSignals());

  it("a listener hears the cinematic end once, and a late listener still learns it happened", () => {
    const early = vi.fn();
    onCinematicEnded(early);
    markCinematicEnded();
    markCinematicEnded();
    expect(early).toHaveBeenCalledTimes(1);
    const late = vi.fn();
    onCinematicEnded(late);
    expect(late).toHaveBeenCalledTimes(1);
  });

  it("startup settled latches", () => {
    const cb = vi.fn();
    const off = onStartupSettled(cb);
    expect(isStartupSettled()).toBe(false);
    markStartupSettled();
    expect(isStartupSettled()).toBe(true);
    expect(cb).toHaveBeenCalledTimes(1);
    off();
  });
});

describe("HUD reveal (opening sequence 2026-12-30)", () => {
  afterEach(() => resetStartupSignals());
  it("latches, so the shell learns it even when it subscribes late", async () => {
    const { markHudReveal, onHudReveal } = await import("./startupSignals.js");
    const early = vi.fn();
    onHudReveal(early);
    markHudReveal();
    markHudReveal();
    expect(early).toHaveBeenCalledTimes(1);
    const late = vi.fn();
    onHudReveal(late);
    expect(late).toHaveBeenCalledTimes(1);
  });
});
