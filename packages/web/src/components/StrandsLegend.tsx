import { STRANDS, type StrandKind } from "@brain/shared";
import { WeaveGlyph } from "./StrandCard.js";

/**
 * The Help menu's Strands page (docs/specs/lore-strands-plan-2026-12-31.md): what each line pattern means, tied to
 * discovery. A strand's pattern, name and line show once this brain has a link of that kind (`strandsFound`, derived
 * from its own links: per-brain, nothing stored). An unfound strand keeps its place as a quiet "not yet found", so
 * the page reads as a collection to complete, never a list of shortfalls (neutral words, pitfall PURP-11).
 */

const ORDER: StrandKind[] = ["line", "provenance", "echo", "account", "latch", "untied-knot", "thread", "ink-line"];

/** The plain link meaning under each strand: the edge type in everyday words. */
const MEANING: Record<StrandKind, string> = {
  line: "one memory builds on another",
  provenance: "one memory was caused by another",
  echo: "two memories are alike",
  account: "two memories disagree",
  latch: "one memory resolves another",
  "untied-knot": "one memory complicates another",
  thread: "two memories are related",
  "ink-line": "one memory documents another",
};

/** How each pattern looks, in words (meaning never rides on colour alone). */
const LOOK: Record<StrandKind, string> = {
  line: "braided, flowing toward the heir",
  provenance: "beaded, one bead always missing",
  echo: "four soft beats, then rest",
  account: "two tones twisting round each other",
  latch: "one knot, pulled closed",
  "untied-knot": "one open loop, the end frayed",
  thread: "plain and fine",
  "ink-line": "dashes and dots, like writing",
};

export function StrandsLegend({ found }: { found: ReadonlySet<StrandKind> }) {
  const count = ORDER.filter((k) => found.has(k)).length;
  return (
    <section className="strands-legend" aria-label="Strands of the Mirror">
      <p className="strands-legend-count">
        {count === 0
          ? "No strands found yet. Link two memories and the first one appears."
          : `${count} of 8 strands found in your galaxy.`}
      </p>
      <ul>
        {ORDER.map((kind) => {
          const s = STRANDS[kind];
          if (!found.has(kind)) {
            return (
              <li key={kind} className="strands-legend-row is-unfound">
                <span className="strands-legend-glyph" aria-hidden="true">?</span>
                <div>
                  <strong>A strand not yet found</strong>
                  <span className="strands-legend-look">It appears when two of your memories are joined this way.</span>
                </div>
              </li>
            );
          }
          return (
            <li key={kind} className="strands-legend-row">
              <span className="strands-legend-glyph" aria-hidden="true">
                <WeaveGlyph weave={s.weave} />
              </span>
              <div>
                <strong>{s.name.replace(/^an? /, "")}</strong>
                <span className="strands-legend-look">{LOOK[kind]}: {MEANING[kind]}.</span>
                <em>{s.description}</em>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="strands-legend-foot">Tap a line in the galaxy, or the strand beside a link in a memory's details, to read it.</p>
    </section>
  );
}
