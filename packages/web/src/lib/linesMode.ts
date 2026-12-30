import { useEffect, useState } from "react";
import type { LinesMode } from "../graph/calmLines.js";

/**
 * The galaxy's Lines choice (docs/specs/calm-lines-2026-12-29.md): Calm (the default, owner F3), All (the earlier
 * look) or Off. Kept on this device, like the other Views choices. Views sets it; the galaxy listens.
 */
const KEY = "soumaya.galaxy.lines";
const EVENT = "galaxy:lines-mode";

export function getLinesMode(): LinesMode {
  try {
    const v = localStorage.getItem(KEY);
    return v === "all" || v === "off" ? v : "calm";
  } catch {
    return "calm";
  }
}

export function setLinesMode(mode: LinesMode): void {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // Storage refused (private mode): the choice still applies until the page reloads.
  }
  window.dispatchEvent(new CustomEvent<LinesMode>(EVENT, { detail: mode }));
}

export function useLinesMode(): LinesMode {
  const [mode, setMode] = useState<LinesMode>(getLinesMode);
  useEffect(() => {
    const on = (e: Event) => setMode((e as CustomEvent<LinesMode>).detail ?? getLinesMode());
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return mode;
}
