/**
 * How far the app has really got with loading, 0..1 (docs/specs/opening-sequence-2026-12-30.md §3; owner: "it'll do
 * that at whatever speed it has to do to get it to the point where it's fading into the galaxy … if it's a slow
 * loading, it's going to be slow; if it's a fast loading, it's going to be fast").
 *
 * Each stage reports a floor it has reached; the value only ever goes up. The loading screen paces its video by it.
 * Window event + latch, like startupSignals, so the lazily loaded galaxy needs no import of the shell.
 */
export const LOAD_STAGE = {
  boot: 0.05, // the app's code is running
  auth: 0.15, // the brain is open
  graph: 0.35, // the memories have arrived
  firstFrame: 0.55, // the galaxy drew its first frame
  ready: 1, // steady: the loading screen hands over
} as const;

const EVENT = "brain:load-progress";
let progress = 0;

export function reportLoadProgress(p: number): void {
  const next = Math.max(0, Math.min(1, p));
  if (next <= progress) return;
  progress = next;
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENT, { detail: progress }));
}
export function loadProgress(): number {
  return progress;
}
export function onLoadProgress(cb: (p: number) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const h = (e: Event) => cb((e as CustomEvent<number>).detail);
  window.addEventListener(EVENT, h);
  return () => window.removeEventListener(EVENT, h);
}
/** Tests only. */
export function resetLoadProgress(): void {
  progress = 0;
}
