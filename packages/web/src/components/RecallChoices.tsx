import { useEffect, useRef, useState } from "react";
import type { RecallPick } from "../api/features.js";

/**
 * Pick the right memory from three (docs/specs/recall-pick-three-2026-12-31.md), shared by the Recall panel and the
 * garden's seed pods. Once an answer is sent it can only be sent again, never changed: a request that failed on the way
 * back may already be saved.
 */
export function RecallChoices({ pick, busy, onPick }: { pick: RecallPick; busy: boolean; onPick: (pickedId: number | null) => void }) {
  const [chosen, setChosen] = useState<number | null | undefined>(undefined);
  const clueRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => clueRef.current?.focus({ preventScroll: true }), []);
  const choose = (id: number | null) => {
    setChosen(id);
    onPick(id);
  };
  const off = (id: number | null) => busy || (chosen !== undefined && chosen !== id);
  return (
    <div className="recall-pick">
      <p className="recall-clue" ref={clueRef} tabIndex={-1}>{pick.clue}</p>
      <div className="recall-options" role="group" aria-label="Which memory is this?">
        {pick.options.map((o) => (
          <button key={o.id} type="button" className="recall-option" disabled={off(o.id)} onClick={() => choose(o.id)}>
            {o.label}
          </button>
        ))}
        <button type="button" className="recall-option recall-show" disabled={off(null)} onClick={() => choose(null)}>
          Show me
        </button>
      </div>
    </div>
  );
}

/** What a pick meant, in words. A miss is never called wrong. */
export const pickVerdict = (remembered: boolean): string =>
  remembered ? "✓ That's the one. It held." : "↺ Seen again. It'll come back a little sooner.";
