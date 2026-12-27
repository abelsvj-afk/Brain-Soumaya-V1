import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useWindowSize } from "./useWindowSize.js";

function resizeTo(width: number, height: number) {
  vi.stubGlobal("innerWidth", width);
  vi.stubGlobal("innerHeight", height);
  window.dispatchEvent(new Event("resize"));
}

describe("useWindowSize", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resizeTo(1100, 650);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("follows the window into full screen and back", () => {
    const { result } = renderHook(() => useWindowSize());
    expect(result.current).toEqual({ width: 1100, height: 650 });
    act(() => { resizeTo(1920, 1080); vi.advanceTimersByTime(150); });
    expect(result.current).toEqual({ width: 1920, height: 1080 });
    act(() => { resizeTo(1100, 650); vi.advanceTimersByTime(150); });
    expect(result.current).toEqual({ width: 1100, height: 650 });
  });

  it("applies a drag once, at its final size", () => {
    let renders = 0;
    const { result } = renderHook(() => { renders++; return useWindowSize(); });
    const before = renders;
    act(() => {
      for (let w = 1101; w <= 1150; w++) { resizeTo(w, 650); vi.advanceTimersByTime(10); }
      vi.advanceTimersByTime(150);
    });
    expect(result.current.width).toBe(1150);
    expect(renders - before).toBe(1);
  });

  it("keeps the last real size when a minimized window reports zero", () => {
    const { result } = renderHook(() => useWindowSize());
    act(() => { resizeTo(0, 0); vi.advanceTimersByTime(150); });
    expect(result.current).toEqual({ width: 1100, height: 650 });
  });

  // The library reads the window size once at import, so the galaxy only ever follows a
  // resize if both props are passed. Graph3D itself needs WebGL and can't mount here.
  it("is what sizes the galaxy canvas", () => {
    const src = readFileSync(resolve(process.cwd(), "src/graph/Graph3D.tsx"), "utf8");
    const jsx = src.slice(src.lastIndexOf("<ForceGraph3D\n"));
    expect(jsx).toContain("width={viewport.width}");
    expect(jsx).toContain("height={viewport.height}");
  });
});
