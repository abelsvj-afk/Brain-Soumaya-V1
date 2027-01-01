import { act, cleanup, render } from "@testing-library/react";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const motion = vi.hoisted(() => ({ calm: false }));
vi.mock("../graph/motion.js", async (orig) => ({ ...(await orig<object>()), shouldCalmMotion: () => motion.calm }));
import PanelScene, { ACT_LIMIT_MS } from "./PanelScene.js";

const BASE = "/panels/set-down/alcove";
afterEach(() => {
  cleanup();
  motion.calm = false;
  Object.defineProperty(navigator, "connection", { value: undefined, configurable: true });
});

describe("a painted scene behind a panel", () => {
  it("plays silently, inline and looping over its still, and is hidden from screen readers", () => {
    const { container } = render(<PanelScene base={BASE} />);
    const v = container.querySelector("video")!;
    expect([v.muted, v.loop, v.autoplay, v.hasAttribute("playsinline")]).toEqual([true, true, true, true]);
    expect(container.querySelector("img")!.getAttribute("src")).toBe(`${BASE}-still.webp`);
    expect(container.firstElementChild!.getAttribute("aria-hidden")).toBe("true");
  });

  it("is only the still under reduced motion, and follows the setting while open", () => {
    const { container } = render(<PanelScene base={BASE} />);
    motion.calm = true;
    act(() => void window.dispatchEvent(new Event("brain-motion-change")));
    expect(container.querySelector("video")).toBeNull();
    expect(container.querySelector("img")).not.toBeNull();
  });

  it("is only the still under Data Saver", () => {
    Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true });
    const { container } = render(<PanelScene base={BASE} />);
    expect(container.querySelector("video")).toBeNull();
  });

  it("starts moving once a slow line turns out to be a fast one", () => {
    const line = Object.assign(new EventTarget(), { effectiveType: "2g" });
    Object.defineProperty(navigator, "connection", { value: line, configurable: true });
    const { container } = render(<PanelScene base={BASE} />);
    expect(container.querySelector("video")).toBeNull();
    line.effectiveType = "4g";
    act(() => void line.dispatchEvent(new Event("change")));
    expect(container.querySelector("video")).not.toBeNull();
  });

  it("plays its action once, then says so; a stalled clip never keeps anyone waiting", () => {
    vi.useFakeTimers();
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    const onActed = vi.fn();
    const { container, rerender } = render(<PanelScene base={BASE} onActed={onActed} />);
    rerender(<PanelScene base={BASE} acting onActed={onActed} />);
    expect(play).toHaveBeenCalledTimes(1);
    expect(onActed).not.toHaveBeenCalled();
    act(() => void container.querySelector(".panel-scene-act")!.dispatchEvent(new Event("ended")));
    act(() => void vi.advanceTimersByTime(ACT_LIMIT_MS));
    expect(onActed).toHaveBeenCalledTimes(1);
    rerender(<PanelScene base={BASE} onActed={onActed} />);
    rerender(<PanelScene base={BASE} acting onActed={onActed} />);
    act(() => void vi.advanceTimersByTime(ACT_LIMIT_MS));
    expect(onActed).toHaveBeenCalledTimes(2);
    play.mockRestore();
    vi.useRealTimers();
  });

  it("fetches the action only where there is something to act on", () => {
    const { container, rerender } = render(<PanelScene base={BASE} />);
    expect(container.querySelectorAll("video")).toHaveLength(1);
    rerender(<PanelScene base={BASE} canAct />);
    expect(container.querySelector(".panel-scene-act")!.getAttribute("preload")).toBe("auto");
  });

  it("does not make anyone wait when nothing may move", () => {
    motion.calm = true;
    const onActed = vi.fn();
    render(<PanelScene base={BASE} acting onActed={onActed} />);
    expect(onActed).toHaveBeenCalledTimes(1);
  });

  it("has every file shipped", () => {
    for (const f of ["still.webp", "loop.webm", "loop.mp4", "act.webm", "act.mp4"])
      expect(existsSync(resolve(__dirname, `../../public${BASE}-${f}`))).toBe(true);
  });
});
