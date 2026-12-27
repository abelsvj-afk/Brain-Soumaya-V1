import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import * as React from "react";
import { Legend } from "./Legend.js";

afterEach(() => cleanup());

// Deep-dive job 9a: the legend ignored the keyboard entirely — nine Esc
// presses did not close it. It now uses the shared useDialogA11y hook like
// the app's other dialogs: Escape closes it and focus returns to the opener.
describe("Legend", () => {
  it("closes on Escape", () => {
    const onClose = vi.fn();
    render(<Legend onClose={onClose} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("still closes from its × button", () => {
    const onClose = vi.fn();
    render(<Legend onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("returns focus to the element that had it before opening, after Escape", () => {
    const opener = document.createElement("button");
    opener.textContent = "Legend";
    document.body.appendChild(opener);
    opener.focus();
    const onClose = vi.fn();
    const { unmount } = render(<Legend onClose={onClose} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });
});
