import { useEffect, type ReactNode } from "react";
import { isStrandResting, strandFor, strandRest, type StrandWeave } from "@brain/shared";
import { closeStrandCard, useOpenStrand, type StrandEnd } from "../lib/strandCard.js";

/**
 * The strand card: tap a line between two memories (or its chip in a memory's
 * Connected list) and read what kind of strand it is: its name and its
 * item-style line (docs/specs/lore-strands-plan-2026-12-31.md §2, owner-locked).
 *
 * The lore is never explained here; the card only shows the strand. The plain
 * link meaning stays in a small caption, so the second-brain reading is never
 * lost behind the lore. Words for a long-unwalked strand are neutral: it
 * "rests" (pitfall PURP-11). The glyph is a stand-in for the weave until King's
 * clean weave sheets land; each one differs by SHAPE, never colour alone.
 */

const DAY_MS = 86_400_000;

function daysSince(iso: string | undefined, now: number): number {
  if (!iso) return 0;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.max(0, (now - t) / DAY_MS) : 0;
}

/** A small drawn mark per weave: braid, beads, a four-beat pulse, a twist, a closed knot, a loose loop, plain, dotted. */
export function WeaveGlyph({ weave }: { weave: StrandWeave }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const };
  let body: ReactNode;
  switch (weave) {
    case "braid":
      body = (
        <>
          <path {...common} d="M4 12 C 14 4, 22 20, 32 12 S 50 4, 60 12" />
          <path {...common} d="M4 12 C 14 20, 22 4, 32 12 S 50 20, 60 12" />
        </>
      );
      break;
    case "beads":
      body = (
        <>
          <path {...common} d="M4 12 H60" />
          {[14, 26, 38, 50].map((x) => <circle key={x} cx={x} cy={12} r={2.8} fill="currentColor" />)}
        </>
      );
      break;
    case "four-beat-pulse":
      body = <path {...common} d="M4 12 H12 l3 -6 l3 12 l3 -6 H27 l3 -6 l3 12 l3 -6 H42 l2 -4 l2 8 l2 -4 H52 l2 -4 l2 8 l2 -4 H60" />;
      break;
    case "two-tone-twist":
      body = (
        <>
          <path {...common} d="M4 9 C 18 15, 18 15, 32 9 S 46 3, 60 9" />
          <path {...common} strokeDasharray="3 3" d="M4 15 C 18 9, 18 9, 32 15 S 46 21, 60 15" />
        </>
      );
      break;
    case "closed-knot":
      body = (
        <>
          <path {...common} d="M4 12 H26 M38 12 H60" />
          <circle cx={32} cy={12} r={5} fill="currentColor" />
        </>
      );
      break;
    case "loose-loop":
      body = <path {...common} d="M4 12 H26 C 30 12, 36 2, 32 2 C 26 2, 30 22, 38 12 H60" />;
      break;
    case "dotted":
      body = <path {...common} strokeDasharray="1 5" strokeWidth={2.4} d="M4 12 H60" />;
      break;
    default:
      body = <path {...common} strokeWidth={1} d="M4 12 H60" />;
  }
  return (
    <svg className={`strand-glyph strand-glyph-${weave}`} viewBox="0 0 64 24" width="64" height="24" aria-hidden="true">
      {body}
    </svg>
  );
}

function EndButton({ end, onFocus }: { end: StrandEnd; onFocus?: (id: number) => void }) {
  const label = end.label || "a memory";
  if (!onFocus) return <span className="strand-end">“{label}”</span>;
  return (
    <button
      className="strand-end"
      onClick={() => {
        closeStrandCard();
        onFocus(end.id);
      }}
      title="Fly to this memory"
    >
      “{label}”
    </button>
  );
}

export function StrandCard({
  onFocus,
  onFlyLine,
  now = Date.now(),
}: {
  onFocus?: (id: number) => void;
  /** Fly the line (A2): she flies this strand, and the Hush lifts off it. Offered on a resting strand. */
  onFlyLine?: (a: number, b: number) => void;
  now?: number;
}) {
  const open = useOpenStrand();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeStrandCard();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  const strand = strandFor(open.relationship);
  const rest = strandRest(
    { daysSinceTended: daysSince(open.a.lastTendedAt, now), degree: open.a.degree },
    { daysSinceTended: daysSince(open.b.lastTendedAt, now), degree: open.b.degree },
  );
  const resting = isStrandResting(rest);
  const plain = open.relationship.replace(/_/g, " ");

  return (
    <div className="strand-sheet-backdrop" onClick={closeStrandCard}>
      <div
        className={`strand-card strand-card-enter${resting ? " is-resting" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={`${strand.name}: the strand between two memories`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="strand-card-head">
          <span className="strand-card-weave">
            <WeaveGlyph weave={strand.weave} />
          </span>
          <span className="strand-card-name">{strand.name}</span>
          <button className="strand-card-close" onClick={closeStrandCard} aria-label="Close">
            ✕
          </button>
        </div>
        <p className="strand-card-line">{strand.description}</p>
        <p className="strand-card-ends">
          <EndButton end={open.a} onFocus={onFocus} />
          <span className="strand-card-between" aria-hidden="true">⟷</span>
          <EndButton end={open.b} onFocus={onFocus} />
        </p>
        {resting && <p className="strand-card-rest">Resting. A little mist lies on it.</p>}
        {resting && onFlyLine && (
          <button
            className="strand-fly"
            onClick={() => {
              closeStrandCard();
              onFlyLine(open.a.id, open.b.id);
            }}
          >
            <span className="strand-fly-mist" aria-hidden="true" />
            <span className="strand-fly-label">Fly the line</span>
            <span className="strand-fly-sub">She flies it with you, and the mist lifts.</span>
          </button>
        )}
        <p className="strand-card-plain">
          {plain}
          {typeof open.weight === "number" ? ` · strength ${Math.round(open.weight * 100)}%` : ""}
        </p>
      </div>
    </div>
  );
}
