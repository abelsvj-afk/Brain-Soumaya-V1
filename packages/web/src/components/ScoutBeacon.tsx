import type { ScoutView } from "@brain/shared";
import { scoutWords } from "../lib/scoutWords.js";

/** The way into her scout screen from the main view. A diamond and words, never colour alone. */
export default function ScoutBeacon({ view, onOpen }: { view: ScoutView | null; onOpen: () => void }) {
  if (!view?.hasSomewhereToGo) return null;
  const words = scoutWords(view, Date.now());
  return (
    <button type="button" className={`scout-beacon${view.out ? " out" : ""}`} onClick={onOpen} aria-label={`Her scout: ${words}`}>
      <span className="scout-beacon-mark" aria-hidden="true">
        ◆
      </span>
      {words}
    </button>
  );
}
