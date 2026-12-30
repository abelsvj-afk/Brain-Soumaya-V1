import { describe, expect, it } from "vitest";
import { DOCK_SHORTCUT_KEYS, DOCK_TAB_ORDER, dockShortcutKey, dockTabForKey } from "./dockShortcuts.js";
import { TABS } from "../components/RightDock.js";
import type { KeyEventLike } from "./quickCapture.js";

const bare = (key: string): KeyEventLike => ({ key, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false });

describe("dockShortcuts — the number-row map", () => {
  it("covers all twelve dock tabs exactly once, in the dock's own tab order", () => {
    expect(DOCK_SHORTCUT_KEYS.map((m) => m.tab)).toEqual([...DOCK_TAB_ORDER]);
    expect(new Set(DOCK_TAB_ORDER).size).toBe(12);
  });

  it("never drifts from RightDock's TABS order", () => {
    // Her ship and the Hangar moved into her panel; their keys still work and open it there.
    expect(TABS.map((t) => t.id)).toEqual(DOCK_TAB_ORDER.filter((t) => t !== "soumaya" && t !== "hangar"));
  });

  it("maps the number row left-to-right, ending - (Money) and = (Hangar)", () => {
    expect(dockTabForKey(bare("1"))).toBe("details");
    expect(dockTabForKey(bare("2"))).toBe("list");
    expect(dockTabForKey(bare("3"))).toBe("mind");
    expect(dockTabForKey(bare("4"))).toBe("words");
    expect(dockTabForKey(bare("5"))).toBe("actions");
    expect(dockTabForKey(bare("6"))).toBe("insights");
    expect(dockTabForKey(bare("7"))).toBe("soumaya");
    expect(dockTabForKey(bare("8"))).toBe("inbox");
    expect(dockTabForKey(bare("9"))).toBe("awards");
    expect(dockTabForKey(bare("0"))).toBe("journeys");
    expect(dockTabForKey(bare("-"))).toBe("money");
    expect(dockTabForKey(bare("="))).toBe("hangar");
  });

  it("ignores unmapped keys", () => {
    expect(dockTabForKey(bare("q"))).toBeNull();
    expect(dockTabForKey(bare("Enter"))).toBeNull();
    expect(dockTabForKey(bare(" "))).toBeNull();
  });

  it("any modifier disqualifies the press (browser/OS shortcuts win)", () => {
    expect(dockTabForKey({ ...bare("1"), ctrlKey: true })).toBeNull();
    expect(dockTabForKey({ ...bare("1"), metaKey: true })).toBeNull();
    expect(dockTabForKey({ ...bare("1"), altKey: true })).toBeNull();
    expect(dockTabForKey({ ...bare("1"), shiftKey: true })).toBeNull();
  });

  it("dockShortcutKey is the inverse of dockTabForKey (tooltip text)", () => {
    for (const { key, tab } of DOCK_SHORTCUT_KEYS) {
      expect(dockShortcutKey(tab)).toBe(key);
    }
  });
});
