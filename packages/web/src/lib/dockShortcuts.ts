/**
 * Computer view (Phase 3) — number-row shortcuts for the dock's tabs.
 *
 * On a computer the dock is a fixed side column (see the docked block in
 * index.css); these keys open it on a tab, switch tabs, or close it when the
 * open tab's key is pressed again. The mapping follows the dock's own tab
 * order (RightDock's TABS) across the number row:
 *
 *   1 Details · 2 Browse · 3 Mind · 4 Your Words · 5 Agenda · 6 Insights ·
 *   7 (the companion's tab) · 8 Inbox · 9 Progress · 0 Journeys · - Money ·
 *   = Hangar
 *
 * 7 and = open her own panel (Ship, Hangar): those two are no longer dock tabs.
 *
 * Pure helpers, unit-tested in dockShortcuts.test.ts — the same pattern as
 * lib/quickCapture.ts (IM-141/142). The caller (App.tsx's global key handler)
 * additionally guards with isTextEntryTarget + DOM checks (worlds surface,
 * other panels, dialogs) and the dock's own visibleTabIds gating, so a tab a
 * brain hasn't discovered yet stays unreachable by key, exactly as by click.
 */
import type { DockTab } from "../components/RightDock.js";
import type { KeyEventLike } from "./quickCapture.js";

/** The dock's tabs in their on-screen order — mirrors RightDock's TABS
 *  (a unit test asserts the two never drift apart). */
export const DOCK_TAB_ORDER: readonly DockTab[] = [
  "details",
  "list",
  "mind",
  "words",
  "actions",
  "insights",
  "soumaya",
  "inbox",
  "awards",
  "journeys",
  "money",
  "hangar",
] as const;

/** key → tab, in DOCK_TAB_ORDER. The keys are the number row left-to-right,
 *  ending with the two keys that follow 0 on a standard keyboard. */
export const DOCK_SHORTCUT_KEYS: readonly { key: string; tab: DockTab }[] = [
  { key: "1", tab: "details" },
  { key: "2", tab: "list" },
  { key: "3", tab: "mind" },
  { key: "4", tab: "words" },
  { key: "5", tab: "actions" },
  { key: "6", tab: "insights" },
  { key: "7", tab: "soumaya" },
  { key: "8", tab: "inbox" },
  { key: "9", tab: "awards" },
  { key: "0", tab: "journeys" },
  { key: "-", tab: "money" },
  { key: "=", tab: "hangar" },
] as const;

/**
 * Which dock tab a key press asks for, or null. Any modifier disqualifies
 * the press (Ctrl+1 is a browser tab switch, Shift+1 types "!", ⌘-shortcuts
 * belong to the OS/browser) — the same discipline as isCaptureShortcut.
 */
export function dockTabForKey(e: KeyEventLike): DockTab | null {
  if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return null;
  const hit = DOCK_SHORTCUT_KEYS.find((m) => m.key === e.key);
  return hit ? hit.tab : null;
}

/** The shortcut key for a tab (for the tab button's tooltip), or null. */
export function dockShortcutKey(tab: DockTab): string | null {
  const hit = DOCK_SHORTCUT_KEYS.find((m) => m.tab === tab);
  return hit ? hit.key : null;
}
