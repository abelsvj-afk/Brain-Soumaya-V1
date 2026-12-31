/**
 * The five factions' crests, drawn in code (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §2e).
 * Each is the answer its faction inherited from the old wish (docs/lore/DRAFT_4_THE_DEEP_READING.md):
 *   Choir — a lamp in the ring of seven Hours (Oru: keep her in the light)
 *   Open Hand — a cupped hand holding a light (Nuaré: hold)
 *   Ledger — a balance that tips and settles (Sethane: measure and settle)
 *   Undertow — a door ajar with a current through it (Calend: the open door)
 *   Wardens — a shield, a turning ward ring and a seal (Vesh: seal and keep safe)
 * Motion lives in index.css (`.crest-*`) and stops under prefers-reduced-motion. Shape always carries the meaning;
 * the faction's colour only washes it.
 */
import type { ReactElement } from "react";
import type { FactionId } from "@brain/shared";

const HOURS = Array.from({ length: 7 }, (_, i) => {
  const a = (-90 + i * (360 / 7)) * (Math.PI / 180);
  return { x: 32 + 27 * Math.cos(a), y: 32 + 27 * Math.sin(a), i };
});

function Choir() {
  return (
    <>
      <circle cx="32" cy="32" r="27" className="crest-line crest-faint" />
      {HOURS.map((h) => (
        <circle key={h.i} cx={h.x} cy={h.y} r="2.4" className="crest-fill crest-hour" style={{ animationDelay: `${h.i * 0.6}s` }} />
      ))}
      <path d="M24 46 h16 M27 46 l2 -9 h6 l2 9" className="crest-line" />
      <path d="M32 36 c-5 -4 -4 -10 0 -16 c4 6 5 12 0 16 z" className="crest-fill crest-flame" />
    </>
  );
}

function OpenHand() {
  return (
    <>
      <path d="M14 34 c0 10 8 16 18 16 s18 -6 18 -16 l-4 0 c-1 6 -6 10 -14 10 s-13 -4 -14 -10 z" className="crest-line" />
      <path d="M18 34 v-8 M23 34 v-11 M28 34 v-12 M50 34 c0 -4 -2 -7 -5 -8" className="crest-line crest-faint" />
      <circle cx="32" cy="30" r="5.5" className="crest-fill crest-breathe" />
      <circle cx="32" cy="30" r="10" className="crest-line crest-faint crest-breathe-halo" />
    </>
  );
}

function Ledger() {
  return (
    <>
      <path d="M32 14 v34 M22 50 h20" className="crest-line" />
      <circle cx="32" cy="13" r="2.5" className="crest-fill" />
      <g className="crest-beam">
        <path d="M14 18 h36" className="crest-line" />
        <path d="M14 18 l-5 14 h10 z M50 18 l-5 14 h10 z" className="crest-line crest-faint" />
        <path d="M9 32 q5 5 10 0 M45 32 q5 5 10 0" className="crest-line" />
      </g>
    </>
  );
}

function Undertow() {
  return (
    <>
      <path d="M18 52 v-38 h22 v38" className="crest-line" />
      <path d="M18 14 l14 4 v34 l-14 0 z" className="crest-line crest-door" />
      <path d="M8 30 q6 -4 12 0 t12 0 t12 0 t12 0" className="crest-line crest-wave" />
      <path d="M8 38 q6 -4 12 0 t12 0 t12 0 t12 0" className="crest-line crest-wave crest-faint" style={{ animationDelay: "-1.2s" }} />
    </>
  );
}

function Wardens() {
  return (
    <>
      <path d="M32 10 l18 6 v14 c0 12 -8 20 -18 24 c-10 -4 -18 -12 -18 -24 v-14 z" className="crest-line" />
      <circle cx="32" cy="31" r="11" className="crest-line crest-faint crest-ward" strokeDasharray="3 4" />
      <circle cx="32" cy="31" r="4.5" className="crest-fill crest-seal" />
    </>
  );
}

const DRAW: Record<FactionId, () => ReactElement> = { choir: Choir, "open-hand": OpenHand, ledger: Ledger, undertow: Undertow, wardens: Wardens };

/** One crest. `size` in px; `drawIn` plays the taking-a-place drawing once (skipped under reduced motion by CSS). */
export function FactionCrest({ faction, size = 64, drawIn = false }: { faction: FactionId; size?: number; drawIn?: boolean }) {
  const Draw = DRAW[faction];
  return (
    <svg
      className={`faction-crest crest-${faction}${drawIn ? " crest-draw-in" : ""}`}
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <Draw />
    </svg>
  );
}

/** Unaligned: an empty ring with the five marks circling it slowly ("the five are listening"). */
export function FiveListening({ size = 64 }: { size?: number }) {
  const ids: FactionId[] = ["choir", "open-hand", "ledger", "undertow", "wardens"];
  return (
    <svg className="faction-crest crest-five" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
      <circle cx="32" cy="32" r="12" className="crest-line crest-faint" />
      <g className="crest-five-orbit">
        {ids.map((id, i) => {
          const a = (-90 + i * 72) * (Math.PI / 180);
          return (
            <g key={id} transform={`translate(${32 + 22 * Math.cos(a) - 8} ${32 + 22 * Math.sin(a) - 8}) scale(0.25)`} className={`crest-${id}`}>
              {DRAW[id]()}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
