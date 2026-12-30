/**
 * Startup signals shared by the galaxy and the app shell (docs/specs/startup-speed-2026-12-30.md).
 *
 * - "cinematic ended": the opening fly-in has finished (or will never play), so the Observatory can open on a still view.
 * - "startup settled": the cinematic has ended AND the deferred startup work (shader compiles, the station model, the first
 *   texture uploads) has had its time — 25 s after the first frame. Before it, frame-rate stalls are load-in, not lag: the
 *   lag prompt does not measure and the automatic quality controller does not step down on them.
 * - "quality floor": the automatic quality controller is already on its cheapest step. The lag prompt is only worth
 *   showing when this is true (or when the person picked a fixed quality, which the controller does not change).
 *
 * Window events so the galaxy (lazy-loaded) and App need no import cycle; each also keeps a latch so a late listener
 * still learns that it already happened.
 */
const CINEMATIC_END = "galaxy:cinematic-end";
const STARTUP_SETTLED = "galaxy:startup-settled";
const HUD_REVEAL = "galaxy:hud-reveal";

let cinematicEnded = false;
let startupSettled = false;
let qualityFloor = false;
let hudRevealed = false;

function on(name: string, done: () => boolean, cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  if (done()) {
    cb();
    return () => {};
  }
  const h = () => cb();
  window.addEventListener(name, h, { once: true });
  return () => window.removeEventListener(name, h);
}

export function markCinematicEnded(): void {
  if (cinematicEnded) return;
  cinematicEnded = true;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CINEMATIC_END));
}
export function onCinematicEnded(cb: () => void): () => void {
  return on(CINEMATIC_END, () => cinematicEnded, cb);
}

export function markStartupSettled(): void {
  if (startupSettled) return;
  startupSettled = true;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(STARTUP_SETTLED));
}
export function isStartupSettled(): boolean {
  return startupSettled;
}
export function onStartupSettled(cb: () => void): () => void {
  return on(STARTUP_SETTLED, () => startupSettled, cb);
}

/** Opening sequence (docs/specs/opening-sequence-2026-12-30.md): the HUD fades in over the fly-in's last moments, not
 *  over a galaxy that is still arriving. Fired by the galaxy; the app shell also reveals on its own cap. */
export function markHudReveal(): void {
  if (hudRevealed) return;
  hudRevealed = true;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(HUD_REVEAL));
}
export function onHudReveal(cb: () => void): () => void {
  return on(HUD_REVEAL, () => hudRevealed, cb);
}

export function setQualityFloor(atFloor: boolean): void {
  qualityFloor = atFloor;
}
export function atQualityFloor(): boolean {
  return qualityFloor;
}

/** The galaxy's deferred startup work gets this long after the first frame before frames count as "lag". */
export const STARTUP_SETTLE_MS = 25_000;

/** Tests only. */
export function resetStartupSignals(): void {
  cinematicEnded = false;
  startupSettled = false;
  qualityFloor = false;
  hudRevealed = false;
}
