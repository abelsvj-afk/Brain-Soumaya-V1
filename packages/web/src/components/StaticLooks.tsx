/**
 * The Static's drawn looks (docs/specs/static-swells-and-first-knot-2027-01-01.md), used until King's stills and clips are
 * uploaded to public/panels/static/ (StaticArt swaps to them by file name, with no code change). Every look follows the
 * settled briefs: a fine silver-white crackle in thin branching veins, never a cloud, smoke or anything with a face; each
 * strain a coloured ring around her light; each Knot a tangle of silver strands. Colour never stands alone: the strain is
 * always named in words beside it.
 */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { STRAIN_COLOURS, hash01, strainArtBase, knotArtBase, STATIC_ART_BASE, type StaticStrain } from "@brain/shared";
import { shouldCalmMotion } from "../graph/motion.js";

type Line = EventTarget & { saveData?: boolean; effectiveType?: string };
const line = () => (navigator as Navigator & { connection?: Line }).connection;
const dataIsPrecious = () => {
  const c = line();
  return !!c && (!!c.saveData || /(^|-)2g$/.test(c.effectiveType ?? ""));
};

/** Branching hairline veins, the same for the same seed, in a 0..100 box. */
export function veinPaths(seed: string, count = 5): string[] {
  const out: string[] = [];
  for (let v = 0; v < count; v++) {
    const r = (k: string) => hash01(`${seed}|${v}|${k}`);
    // Each vein creeps in from an edge.
    const edge = Math.floor(r("edge") * 4);
    let x = edge === 0 ? 0 : edge === 1 ? 100 : r("x") * 100;
    let y = edge === 2 ? 0 : edge === 3 ? 100 : r("y") * 100;
    let heading = edge === 0 ? 0 : edge === 1 ? Math.PI : edge === 2 ? Math.PI / 2 : -Math.PI / 2;
    let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    for (let s = 0; s < 7; s++) {
      heading += (r(`turn${s}`) - 0.5) * 1.1;
      const len = 5 + r(`len${s}`) * 7;
      x += Math.cos(heading) * len;
      y += Math.sin(heading) * len;
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
      if (r(`fork${s}`) < 0.35) {
        const fh = heading + (r(`fh${s}`) < 0.5 ? 0.9 : -0.9);
        d += ` M${x.toFixed(1)} ${y.toFixed(1)} l${(Math.cos(fh) * len * 0.6).toFixed(1)} ${(Math.sin(fh) * len * 0.6).toFixed(1)} M${x.toFixed(1)} ${y.toFixed(1)}`;
      }
    }
    out.push(d);
  }
  return out;
}

/** The silver crackle, drawn. */
export function CrackleVeins({ seed, count = 5, className = "static-veins" }: { seed: string; count?: number; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {veinPaths(seed, count).map((d, i) => (
        <path key={i} d={d} className="static-vein" />
      ))}
    </svg>
  );
}

/** A strain's ring around her light, drawn in its settled colour and manner. */
export function StrainRing({ strain, size = 56 }: { strain: StaticStrain; size?: number }) {
  const c = STRAIN_COLOURS[strain];
  const broken = strain === "crackle";
  const sag = strain === "drag";
  const blur = strain === "haze";
  return (
    <svg className={`strain-ring strain-${strain}`} width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx={20} cy={20} r={6} className="strain-ring-light" />
      <ellipse
        cx={20}
        cy={sag ? 22 : 20}
        rx={13}
        ry={sag ? 14.5 : 13}
        fill="none"
        stroke={c}
        strokeWidth={strain === "greying" ? 2.5 : 2}
        strokeDasharray={broken ? "5 3.5" : undefined}
        opacity={blur ? 0.7 : 1}
        style={blur ? { filter: "blur(0.8px)" } : undefined}
      />
      {strain === "siphon" && [0, 1, 2].map((i) => <circle key={i} cx={31 + i * 2.5} cy={28 + i * 2.2} r={0.9 - i * 0.2} fill={c} />)}
    </svg>
  );
}

/** A Knot, drawn: tangled silver strands, tight for the Grip, looping for the Unpaid, and so on. */
export function KnotTangle({ knot, size = 88 }: { knot: string; size?: number }) {
  const paths = veinPaths(`knot|${knot}`, 7).map((d) => d);
  return (
    <svg className={`knot-tangle knot-${knot}`} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <g transform={knot === "grip" ? "translate(50 50) scale(0.55) translate(-50 -50)" : "translate(50 50) scale(0.7) translate(-50 -50)"}>
        {paths.map((d, i) => (
          <path key={i} d={d} className="static-vein knot-strand" />
        ))}
      </g>
      <circle cx={50} cy={50} r={knot === "grip" ? 10 : 14} className="knot-core" />
    </svg>
  );
}

/**
 * King's art for a Static look, found by file name under public/panels/static/: `<base>-loop.webm|mp4` (cropped from his
 * clips) over `<base>-still.webp`. Until a file is there, the drawn look shows instead. It plays the game as well as
 * showing it:
 * - a tap or press pushes the Static back where the finger lands: a gold flare opens there and the loop recoils (slows)
 *   for a moment;
 * - `hold` (0 to 1) is how tightly a Knot still holds: as days of recall undo it, it dims, greys, shrinks and loosens;
 * - `arriving` plays the swell rolling in, once;
 * - `passing` brightens it while her light is pushing through.
 * Reduced motion, Data Saver or a slow line keep the still and a plain flare: nothing moves on its own.
 */
export function StaticArt({
  base,
  drawn,
  label,
  hold,
  arriving = false,
  passing = false,
  className = "",
}: {
  base: string;
  drawn: ReactNode;
  label: string;
  hold?: number;
  arriving?: boolean;
  passing?: boolean;
  className?: string;
}) {
  const [still, setStill] = useState<"loading" | "ok" | "missing">("loading");
  const [clip, setClip] = useState(true);
  const [calm, setCalm] = useState(() => shouldCalmMotion() || dataIsPrecious());
  const [flares, setFlares] = useState<{ id: number; x: number; y: number }[]>([]);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const sync = () => setCalm(shouldCalmMotion() || dataIsPrecious());
    window.addEventListener("brain-motion-change", sync);
    return () => window.removeEventListener("brain-motion-change", sync);
  }, []);
  // A Knot loosens as it's undone: its loop slows with its hold.
  const rate = hold === undefined ? 1 : 0.55 + 0.45 * Math.max(0, Math.min(1, hold));
  useEffect(() => {
    if (video.current) video.current.playbackRate = rate;
  }, [rate, still, clip]);

  const push = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const id = Date.now() + Math.random();
    setFlares((f) => [...f.slice(-3), { id, x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 }]);
    window.setTimeout(() => setFlares((f) => f.filter((x) => x.id !== id)), 900);
    const v = video.current;
    if (v && !calm) {
      v.playbackRate = 0.3;
      window.setTimeout(() => {
        if (video.current) video.current.playbackRate = rate;
      }, 700);
    }
  };

  const style = hold === undefined ? undefined : ({ "--hold": String(Math.max(0, Math.min(1, hold))) } as CSSProperties);
  return (
    <div
      className={`static-art${arriving && !calm ? " arriving" : ""}${passing ? " passing" : ""}${hold !== undefined ? " held" : ""}${calm ? " calm" : ""} ${className}`}
      role="img"
      aria-label={label}
      style={style}
      onPointerDown={push}
    >
      {still !== "missing" && (
        <img src={`${base}-still.webp`} alt="" loading="lazy" decoding="async" onLoad={() => setStill("ok")} onError={() => setStill("missing")} />
      )}
      {still !== "missing" && !calm && clip && (
        <video ref={video} autoPlay muted loop playsInline preload="metadata" aria-hidden="true" onError={() => setClip(false)}>
          <source src={`${base}-loop.webm`} type="video/webm" />
          <source src={`${base}-loop.mp4`} type="video/mp4" onError={() => setClip(false)} />
        </video>
      )}
      {still === "missing" && <div className="static-art-drawn">{drawn}</div>}
      {flares.map((f) => (
        <span key={f.id} className="static-flare" style={{ left: `${f.x}%`, top: `${f.y}%` }} aria-hidden="true" />
      ))}
    </div>
  );
}

export const swellArtBase = `${STATIC_ART_BASE}/regard-leak`;
export { strainArtBase, knotArtBase };

const SEEN_KEY = "brain.static.seen";

/** True the first time this swell is shown on this device, so it rolls in once; later looks show it as it lies. */
export function useArriving(id: string | undefined): boolean {
  const [arriving] = useState(() => {
    if (!id) return false;
    try {
      const seen: string[] = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
      if (seen.includes(id)) return false;
      localStorage.setItem(SEEN_KEY, JSON.stringify([...seen.slice(-20), id]));
      return true;
    } catch {
      return false;
    }
  });
  return arriving;
}
