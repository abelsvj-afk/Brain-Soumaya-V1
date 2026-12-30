import { ActionRail } from "./ActionRail.js";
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

describe("she is the chat button", () => {
  const rail = { onIngest() {}, onObservatory() {}, onChat() {}, chatActive: false, chatPulse: false, spaceName: "", onSettings() {} };
  it("shows her in place of the chat icon, and never while the chat already shows her", () => {
    const { container, rerender } = render(<ActionRail {...rail} face />);
    expect(container.querySelector(".fab-chat .soumaya-face")).not.toBeNull();
    for (const props of [{ face: false }, { face: true, chatActive: true }]) {
      rerender(<ActionRail {...rail} {...props} />);
      expect(container.querySelector(".fab-chat .soumaya-face")).toBeNull();
    }
  });

  it("keeps her face while her scout is out, and writes what she is doing", () => {
    const { container } = render(<ActionRail {...rail} face activity="Returning" />);
    expect(container.querySelector(".fab-chat .soumaya-face")).not.toBeNull();
    expect(container.querySelector(".fab-chat")!.textContent).toContain("Returning");
  });
});
