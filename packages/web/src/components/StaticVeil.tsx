/**
 * The Static, seen from inside a world (docs/specs/static-swells-and-first-knot-2027-01-01.md): silver crackle creeping in
 * at the edges of the view, the strain named in words, and the Knot where one holds it. Decoration over the scene: it takes
 * no taps, draws no frames of its own (CSS only, and still under reduced motion), and shows nothing outside the Static.
 */
import { useEffect, useState } from "react";
import { KNOT_OF_STRAIN, STRAIN_NAMES, type StaticView } from "@brain/shared";
import StaticCard from "./StaticCard.js";
import { CrackleVeins, StrainRing, swellArtBase, useArriving } from "./StaticLooks.js";
import { shouldCalmMotion } from "../graph/motion.js";

export default function StaticVeil({ state, world, worldName, active }: { state: StaticView | undefined; world: string | undefined; worldName: string; active: boolean }) {
  const [open, setOpen] = useState(false);
  const [calm, setCalm] = useState(() => shouldCalmMotion());
  const [clip, setClip] = useState(true);
  useEffect(() => {
    const sync = () => setCalm(shouldCalmMotion());
    window.addEventListener("brain-motion-change", sync);
    return () => window.removeEventListener("brain-motion-change", sync);
  }, []);
  const swell = active && world ? state?.swells.find((s) => s.world === world) : undefined;
  const arriving = useArriving(swell ? `${swell.id}|veil` : undefined);
  if (!swell) return null;
  const knot = swell.heldBy ? KNOT_OF_STRAIN[swell.heldBy.strain] : null;
  // Recall pushes it back: the veil thins with each push, and with each day against a Knot.
  const left = swell.heldBy ? 1 - swell.heldBy.days / swell.heldBy.daysToUndo : 1 - swell.pushes / swell.pushesToClear;
  return (
    <>
      <div className={`static-veil strain-${swell.strain}${arriving && !calm ? " arriving" : ""}`} aria-hidden="true" style={{ opacity: 0.45 + 0.55 * left }}>
        {/* King's Static loop, cropped, laid over the edges of the view; the drawn crackle stands in for it when still. */}
        {!calm && clip ? (
          <video className="static-veil-clip" autoPlay muted loop playsInline preload="metadata" onError={() => setClip(false)}>
            <source src={`${swellArtBase}-loop.webm`} type="video/webm" />
            <source src={`${swellArtBase}-loop.mp4`} type="video/mp4" onError={() => setClip(false)} />
          </video>
        ) : (
          <CrackleVeins seed={`${swell.id}|edge`} count={9} className="static-veil-veins" />
        )}
      </div>
      <button type="button" className={`static-chip strain-${swell.strain}`} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <StrainRing strain={swell.strain} size={22} />
        <span>
          Static · {STRAIN_NAMES[swell.strain]}
          {knot ? ` · ${knot.name}` : ""}
        </span>
      </button>
      {open && (
        <div className="static-chip-sheet">
          <StaticCard swell={swell} worldName={worldName} />
        </div>
      )}
    </>
  );
}
