// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { HerTabs, herStatus, type HerTab } from "./HerHeader.js";
import { TABS } from "./RightDock.js";

afterEach(cleanup);

describe("her one panel", () => {
  it("has four named tabs and reports the chosen one", () => {
    const onTab = vi.fn();
    function Host() {
      const [tab, set] = useState<HerTab>("talk");
      return <HerTabs tab={tab} onTab={(t) => { set(t); onTab(t); }} />;
    }
    render(<Host />);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Talk", "Ship", "Scout", "Hangar"]);
    fireEvent.click(screen.getByRole("tab", { name: "Scout" }));
    expect(onTab).toHaveBeenCalledWith("scout");
    expect(screen.getByRole("tab", { name: "Scout" }).getAttribute("aria-selected")).toBe("true");
  });

  it("says she is with you when the scout is aboard", () => {
    expect(herStatus(null, Date.now())).toEqual({ text: "With you", progress: null });
  });

  it("her old dock tabs are gone", () => {
    expect(TABS.map((t) => t.id)).not.toContain("soumaya");
    expect(TABS.map((t) => t.id)).not.toContain("hangar");
  });
});
