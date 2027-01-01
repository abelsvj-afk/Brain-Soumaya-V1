/**
 * What the Static is doing in one world, in words and pictures (docs/specs/static-swells-and-first-knot-2027-01-01.md).
 * Shown on the world map and in the world itself. It never says you missed anything, and it never touches a memory.
 */
import { KNOT_OF_STRAIN, STRAIN_LOOKS, STRAIN_NAMES, type StaticSwellView } from "@brain/shared";
import { CrackleVeins, KnotTangle, StaticArt, StrainRing, knotArtBase, strainArtBase, swellArtBase, useArriving } from "./StaticLooks.js";

export function staticLines(s: StaticSwellView): string[] {
  const lines = [`${STRAIN_NAMES[s.strain]} builds here. ${STRAIN_LOOKS[s.strain]}`, "Trips you send her on into it run slower. Your own warps are never slowed."];
  if (s.heldBy) {
    lines.push(`${cap(s.heldBy.name)} holds the Static here. ${s.heldBy.days} of ${s.heldBy.daysToUndo} days of recall in this world undo it.`);
  } else {
    lines.push(`Recall a memory while you're here to push it back: ${s.pushes} of ${s.pushesToClear}. Or leave it; it drifts off on its own.`);
  }
  return lines;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function StaticCard({ swell, worldName }: { swell: StaticSwellView; worldName: string }) {
  const knot = swell.heldBy ? KNOT_OF_STRAIN[swell.heldBy.strain] : null;
  const arriving = useArriving(swell.id);
  // How much of the swell still stands: recall pushes it back, and days of recall loosen a Knot.
  const left = 1 - swell.pushes / swell.pushesToClear;
  const hold = swell.heldBy ? 1 - swell.heldBy.days / swell.heldBy.daysToUndo : undefined;
  return (
    <section className={`static-card strain-${swell.strain}`} aria-label={`Static over ${worldName}`}>
      <StaticArt base={swellArtBase} arriving={arriving} hold={swell.heldBy ? undefined : left} label={`The Static over ${worldName}: silver cracks across the world. Tap to push it back.`} drawn={<CrackleVeins seed={swell.id} count={7} />} />
      <div className="static-card-body">
        <p className="static-card-title">
          <strong>Static over {worldName}</strong>
        </p>
        <div className="static-card-row">
          <StaticArt base={strainArtBase(swell.strain)} label={`${STRAIN_NAMES[swell.strain]}: ${STRAIN_LOOKS[swell.strain]}`} drawn={<StrainRing strain={swell.strain} />} />
          {knot && swell.heldBy && (
            <StaticArt base={knotArtBase(swell.heldBy.knot)} hold={hold} label={`${cap(knot.name)}: ${knot.look} It loosens with each day of recall here.`} drawn={<KnotTangle knot={swell.heldBy.knot} />} />
          )}
        </div>
        {staticLines(swell).map((l) => (
          <p key={l} className="static-card-line">
            {l}
          </p>
        ))}
      </div>
    </section>
  );
}
