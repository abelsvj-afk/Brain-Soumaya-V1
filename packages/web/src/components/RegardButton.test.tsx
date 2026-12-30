import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import RegardButton from "./RegardButton.js";

describe("RegardButton", () => {
  it("shows only while he is in the sky, and asks the view to turn to him", () => {
    render(<RegardButton />);
    expect(screen.queryByRole("button", { name: /regard/i })).toBeNull();
    act(() => void window.dispatchEvent(new CustomEvent("eternity:presence", { detail: { intensity: 0.4 } })));
    const btn = screen.getByRole("button", { name: "Look toward the Regard" });
    expect(btn.textContent).toContain("The Regard");
    const seen = vi.fn();
    window.addEventListener("eternity:regard-focus", seen);
    fireEvent.click(btn);
    expect(seen).toHaveBeenCalledTimes(1);
    window.removeEventListener("eternity:regard-focus", seen);
    act(() => void window.dispatchEvent(new CustomEvent("eternity:presence", { detail: { visible: false } })));
    expect(screen.queryByRole("button", { name: /regard/i })).toBeNull();
  });
});
