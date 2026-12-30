import { existsSync } from "node:fs";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { lookFor, nextTake, READY_MS, READY_TAKES, SoumayaEye } from "./SoumayaEye.js";

afterEach(() => (cleanup(), vi.useRealTimers()));
const look = (c: HTMLElement) => c.querySelector(".soumaya-face")?.getAttribute("data-look");

describe("Soumaya's face", () => {
  it("follows what she is doing", () => {
    expect(lookFor("thinking", "happy")).toBe("thinking");
    expect(lookFor("idle", "warm")).toBe("happy");
    expect(lookFor("idle", "sad")).toBe("concerned");
    expect(lookFor("idle", "neutral")).toBe("calm");
  });

  it("is about to answer for a moment after thinking, then takes the reply's mood", () => {
    vi.useFakeTimers();
    const r = render(<SoumayaEye live state="thinking" mood="happy" />);
    r.rerender(<SoumayaEye live state="idle" mood="happy" />);
    expect(look(r.container)).toBe("ready");
    act(() => void vi.advanceTimersByTime(READY_MS));
    expect(look(r.container)).toBe("happy");
  });

  it("never uses the same answering take twice running", () => {
    const seen = Array.from({ length: 30 }, () => nextTake());
    seen.forEach((take, i) => expect(take).not.toBe(seen[i - 1]));
    expect(new Set(seen).size).toBeGreaterThan(1);
  });

  it("moves only where it is live, and every picture it asks for exists", () => {
    expect(render(<SoumayaEye />).container.querySelector("video")).toBeNull();
    for (const f of ["still.webp", "calm.mp4", "thinking.mp4", ...READY_TAKES.map((n) => `${n}.mp4`), "happy.mp4", "concerned.mp4"])
      expect(existsSync(`${__dirname}/../../public/soumaya/${f}`), f).toBe(true);
  });
});
