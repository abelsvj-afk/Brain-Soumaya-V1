import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { afterWarmUp, setModelWarmUp } from "./gltf.js";

describe("model warm-up (startup speed 2026-12-30)", () => {
  afterEach(() => {
    setModelWarmUp(null);
    vi.useRealTimers();
  });

  it("with no warm-up set, a model is delivered at once (worlds, tests)", () => {
    const deliver = vi.fn();
    afterWarmUp(new THREE.Group(), deliver);
    expect(deliver).toHaveBeenCalledTimes(1);
  });

  it("waits for the warm-up, then delivers exactly once", async () => {
    let finish!: () => void;
    setModelWarmUp(() => new Promise<void>((r) => (finish = r)));
    const deliver = vi.fn();
    afterWarmUp(new THREE.Group(), deliver);
    expect(deliver).not.toHaveBeenCalled();
    finish();
    await Promise.resolve();
    await Promise.resolve();
    expect(deliver).toHaveBeenCalledTimes(1);
  });

  it("a warm-up that fails or never ends never holds a model back", async () => {
    vi.useFakeTimers();
    setModelWarmUp(() => new Promise(() => {}));
    const slow = vi.fn();
    afterWarmUp(new THREE.Group(), slow);
    vi.advanceTimersByTime(3000);
    expect(slow).toHaveBeenCalledTimes(1);
    setModelWarmUp(() => Promise.reject(new Error("no context")));
    const failed = vi.fn();
    afterWarmUp(new THREE.Group(), failed);
    await vi.runAllTimersAsync();
    expect(failed).toHaveBeenCalledTimes(1);
  });
});
