import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { afterWarmUp, compileModelAsync, setModelWarmUp } from "./gltf.js";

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

describe("compileModelAsync (guarded compileAsync replacement)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  /** A renderer stub whose compile() hands back `materials` and whose properties map is `propsFor`. */
  function stubRenderer(materials: THREE.Material[], propsFor: (m: THREE.Material) => unknown) {
    return {
      compile: () => new Set(materials),
      properties: { get: (m: THREE.Material) => propsFor(m) },
    } as any;
  }

  it("a material with NO currentProgram resolves instead of throwing (three 0.182's crash)", async () => {
    vi.useFakeTimers();
    const mat = new THREE.MeshBasicMaterial();
    const renderer = stubRenderer([mat], () => ({}));
    await expect(
      compileModelAsync(renderer, new THREE.Group(), new THREE.PerspectiveCamera(), null),
    ).resolves.toBeUndefined();
  });

  it("waits for a program that is not ready yet, then resolves once it is", async () => {
    vi.useFakeTimers();
    let ready = false;
    const mat = new THREE.MeshBasicMaterial();
    const renderer = stubRenderer([mat], () => ({ currentProgram: { isReady: () => ready } }));
    let settled = false;
    const p = compileModelAsync(renderer, new THREE.Group(), new THREE.PerspectiveCamera(), null).then(
      () => (settled = true),
    );
    await Promise.resolve();
    expect(settled).toBe(false);
    ready = true;
    vi.advanceTimersByTime(10);
    await p;
    expect(settled).toBe(true);
  });

  it("a program that never readies still resolves at the WARM_MAX_MS cap", async () => {
    vi.useFakeTimers();
    const mat = new THREE.MeshBasicMaterial();
    const renderer = stubRenderer([mat], () => ({ currentProgram: { isReady: () => false } }));
    let settled = false;
    const p = compileModelAsync(renderer, new THREE.Group(), new THREE.PerspectiveCamera(), null).then(
      () => (settled = true),
    );
    vi.advanceTimersByTime(2990);
    await Promise.resolve();
    expect(settled).toBe(false);
    vi.advanceTimersByTime(20);
    await p;
    expect(settled).toBe(true);
  });

  it("a renderer.compile that throws resolves instead of rejecting", async () => {
    const renderer = {
      compile: () => {
        throw new Error("no context");
      },
      properties: { get: () => ({}) },
    } as any;
    await expect(
      compileModelAsync(renderer, new THREE.Group(), new THREE.PerspectiveCamera(), null),
    ).resolves.toBeUndefined();
  });
});
