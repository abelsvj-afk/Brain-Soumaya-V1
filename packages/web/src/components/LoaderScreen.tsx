import { useEffect, useRef, useState, type ReactNode } from "react";
import { PACE_TICK_MS, paceRate, pickClip, slewRate } from "../lib/loaderPace.js";
import { loadProgress } from "../lib/loadProgress.js";

/**
 * The loading screen (docs/specs/opening-sequence-2026-12-30.md §3): a sun-core inside a turning ring of gold sigils,
 * made with Kling and graded to the app's dark. Two takes; each load shows one at random, never the one shown last
 * time. The clip plays once, never loops: its pace follows how far loading has really got (lib/loaderPace.ts), so a
 * fast load plays it fast and a slow one slowly, and once the galaxy is ready (`lifting`) the push into the core plays
 * out while the screen dissolves into the galaxy, whose fly-in is already moving underneath.
 *
 * index.html's first paint shows the same take's first frame (it makes the pick and leaves it on window), so React
 * taking over shows no jump. Reduced motion and Data Saver: the still only.
 *
 * Each take comes in two shapes: tall (9:16) for portrait screens, where it fills the screen, and wide (16:9) for
 * landscape ones (laptops, desktops), where it fills the screen too. A portrait tablet wider than 3:4 shows the tall take
 * whole at full height, its sides feathered into a blurred copy of itself.
 */

export const LOADER_CLIPS = ["a", "b"] as const;
const LAST_KEY = "brain.loaderLast";

declare global {
  interface Window {
    __loaderPick?: number;
  }
}

/** The take for this load: index.html's pick when it made one, else a fresh pick (and it is remembered either way). */
function clipForThisLoad(): number {
  if (typeof window === "undefined") return 0;
  if (typeof window.__loaderPick === "number" && window.__loaderPick >= 0 && window.__loaderPick < LOADER_CLIPS.length) {
    return window.__loaderPick;
  }
  let last: number | null = null;
  try {
    const v = localStorage.getItem(LAST_KEY);
    last = v === null ? null : Number(v);
  } catch {
    /* ignore */
  }
  const pick = pickClip(LOADER_CLIPS.length, Number.isInteger(last) ? last : null);
  window.__loaderPick = pick;
  try {
    localStorage.setItem(LAST_KEY, String(pick));
  } catch {
    /* ignore */
  }
  return pick;
}

/** Landscape screens get the wide (16:9) take, portrait the tall (9:16) one; the CSS switches layout by the same test. */
function isWide(): boolean {
  try {
    return typeof window !== "undefined" && window.matchMedia("(min-aspect-ratio: 1/1)").matches;
  } catch {
    return false;
  }
}
const src = (i: number, wide: boolean, ext: "webm" | "mp4" | "webp") =>
  `/loader/${wide ? "wide" : "core"}-${LOADER_CLIPS[i]}.${ext}`;

// The clip's position survives the hand-over from one loading moment to the next (they are different mounts).
let clipTime = 0;

function stillOnly(): boolean {
  if (typeof window === "undefined") return true;
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return true;
  } catch {
    /* ignore */
  }
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c?.saveData || c?.effectiveType === "2g" || c?.effectiveType === "slow-2g";
}

export function LoaderScreen({
  text,
  lifting = false,
  children,
}: {
  text: string;
  lifting?: boolean;
  children?: ReactNode;
}) {
  const [clip] = useState(clipForThisLoad);
  const [still] = useState(stillOnly);
  const [wide] = useState(isWide);
  // True while the picture is not moving by itself (the video is not playing yet, or holds near its end through a long
  // stall): the art then breathes (CSS), so the screen never looks frozen however long loading takes.
  const [waiting, setWaiting] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const liftedAtRef = useRef<number | null>(null);
  if (lifting && liftedAtRef.current === null) liftedAtRef.current = performance.now();

  useEffect(() => {
    const v = videoRef.current;
    if (!v || still) return;
    try {
      if (clipTime > 0) v.currentTime = clipTime;
    } catch {
      /* ignore */
    }
    // Steer the playback rate toward the real progress (seeking would stutter). 0 = hold.
    const steer = () => {
      const d = v.duration;
      if (!(d > 0) || v.readyState < 3) {
        setWaiting(true);
        return;
      }
      const readyFor = liftedAtRef.current === null ? null : (performance.now() - liftedAtRef.current) / 1000;
      const elapsed = performance.now() / 1000; // since the page began loading
      const target = paceRate(v.currentTime, d, loadProgress(), readyFor, elapsed, v.paused ? 0 : v.playbackRate);
      // Never jump: ease toward the target (a hold eases down too, then pauses).
      const rate = slewRate(v.paused ? 0 : v.playbackRate, target, PACE_TICK_MS / 1000);
      if (rate <= 0.07) {
        if (!v.paused) v.pause();
        setWaiting(true);
        return;
      }
      setWaiting(false);
      try {
        v.playbackRate = rate;
      } catch {
        /* a rate the browser refuses: keep the last one */
      }
      if (v.paused && !v.ended) void v.play().catch(() => {});
    };
    steer();
    const t = window.setInterval(steer, PACE_TICK_MS);
    v.addEventListener("loadedmetadata", steer);
    return () => {
      window.clearInterval(t);
      v.removeEventListener("loadedmetadata", steer);
      clipTime = v.currentTime || 0;
    };
  }, [still]);

  return (
    <div className={`loading loader-art${lifting ? " loading-lifted" : ""}`}>
      <div className={`loader-stage${waiting && !lifting ? " loader-waiting" : ""}`} aria-hidden="true">
        <img className="loader-fill" src={src(clip, wide, "webp")} alt="" />
        <div className="loader-frame">
          <img className="loader-media" src={src(clip, wide, "webp")} alt="" />
          {!still && (
            <video ref={videoRef} className="loader-media" autoPlay muted playsInline preload="auto" poster={src(clip, wide, "webp")}>
              <source src={src(clip, wide, "webm")} type="video/webm" />
              <source src={src(clip, wide, "mp4")} type="video/mp4" />
            </video>
          )}
        </div>
      </div>
      <div className="loader-caption">
        <p>{text}</p>
        {children}
      </div>
    </div>
  );
}
