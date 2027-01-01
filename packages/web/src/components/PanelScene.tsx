/**
 * A painted scene that moves quietly behind a panel page (docs/specs/time-capsules-2026-12-31.md §11). Decoration only.
 * The still picture is always underneath, so reduced motion, Data Saver, a slow line or a failed clip simply leave the painting.
 * `acting` plays the scene's one short action (`<base>-act`) over the loop; `onActed` follows when it ends, and at once when
 * nothing may move, so whatever waits on it is never held up.
 */
import { useEffect, useRef, useState } from "react";
import { shouldCalmMotion } from "../graph/motion.js";

/** An action runs 3 to 5 s; a clip that stalls must not keep anyone waiting past this. */
export const ACT_LIMIT_MS = 6000;

type Line = EventTarget & { saveData?: boolean; effectiveType?: string };
const line = () => (navigator as Navigator & { connection?: Line }).connection;

function dataIsPrecious(): boolean {
  const c = line();
  return !!c && (!!c.saveData || /(^|-)2g$/.test(c.effectiveType ?? ""));
}

/** `base` is the shared path of the files: `<base>-still.webp`, `<base>-loop.webm|mp4`, `<base>-act.webm|mp4`. */
export default function PanelScene({
  base,
  canAct = false,
  acting = false,
  onActed,
}: {
  base: string;
  /** Fetch the action clip ahead of time: only where there is something to act on. */
  canAct?: boolean;
  acting?: boolean;
  onActed?: () => void;
}) {
  // Read again on every change: a browser often guesses "2g" while the app is still loading, then corrects itself.
  const [still, setStill] = useState(() => shouldCalmMotion() || dataIsPrecious());
  useEffect(() => {
    const sync = () => setStill(shouldCalmMotion() || dataIsPrecious());
    const net = line();
    const os = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    window.addEventListener("brain-motion-change", sync);
    os?.addEventListener?.("change", sync);
    net?.addEventListener?.("change", sync);
    return () => {
      window.removeEventListener("brain-motion-change", sync);
      os?.removeEventListener?.("change", sync);
      net?.removeEventListener?.("change", sync);
    };
  }, []);

  const act = useRef<HTMLVideoElement>(null);
  const done = useRef(onActed);
  done.current = onActed;
  useEffect(() => {
    if (!acting) return;
    const v = act.current;
    let over = false;
    const finish = () => {
      if (over) return;
      over = true;
      done.current?.();
    };
    if (still || !v) return finish();
    const limit = window.setTimeout(finish, ACT_LIMIT_MS);
    v.addEventListener("ended", finish);
    v.currentTime = 0;
    v.play()?.catch(finish);
    return () => {
      over = true;
      window.clearTimeout(limit);
      v.removeEventListener("ended", finish);
    };
  }, [acting, still]);

  const clip = (name: "loop" | "act") => (
    <>
      <source src={`${base}-${name}.webm`} type="video/webm" />
      <source src={`${base}-${name}.mp4`} type="video/mp4" />
    </>
  );
  return (
    <div className="panel-scene" aria-hidden="true">
      <img src={`${base}-still.webp`} alt="" decoding="async" />
      {!still && (
        <>
          <video autoPlay muted loop playsInline disablePictureInPicture tabIndex={-1}>
            {clip("loop")}
          </video>
          {(canAct || acting) && (
            <video ref={act} className={`panel-scene-act${acting ? " is-acting" : ""}`} muted playsInline preload="auto" disablePictureInPicture tabIndex={-1}>
              {clip("act")}
            </video>
          )}
        </>
      )}
    </div>
  );
}
